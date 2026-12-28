import { beforeEach, describe, expect, it } from 'vitest';
import { esquema } from '@cartera/datos';
import { deBase64 } from '@cartera/respaldo';
import { datosExportacion } from '../privacidad/exportar';
import { anularPorVoz } from './correcciones';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { agregarFoto, fotosDe, MAX_FOTOS, quitarFoto } from './fotos';
import { limpiarJpeg } from './jpeg';
import { cargarEscenario } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

const seg = (marca: number, ...d: number[]) => [0xff, marca, (d.length + 2) >> 8, (d.length + 2) & 255, ...d];
const letras = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const JFIF = seg(0xe0, 1, 2);
const TABLA = seg(0xdb, 0xff, 0xd9, 7);
/** La imagen trae un 0xFF escapado y una marca de reinicio; luego otra tabla y otra pasada. */
const IMAGEN = [...seg(0xda, 1), 5, 0xff, 0, 6, 0xff, 0xd0, 7, ...TABLA, ...seg(0xda, 2), 8];
const EXIF_GIRADA = seg(
  0xe1,
  ...letras('Exif'),
  ...[0, 0, 0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0],
  ...letras('GPS 19.04,-98.20'),
);
const foto = (n = 0) => new Uint8Array([0xff, 0xd8, ...JFIF, ...TABLA, ...IMAGEN, n, 0xff, 0xd9]);

const codigo = (f: () => unknown) => {
  try {
    f();
    return null;
  } catch (e) {
    return (e as { codigo?: string }).codigo;
  }
};

describe('limpiarJpeg', () => {
  it('quita lugar, comentarios y lo que va después de la foto, y conserva el giro', () => {
    const sucia = new Uint8Array([
      ...[
        0xff,
        0xd8,
        ...JFIF,
        ...EXIF_GIRADA,
        ...seg(0xfe, ...letras('nota')),
        ...TABLA,
        ...IMAGEN,
        0xff,
        0xd9,
      ],
      ...letras('video oculto'),
    ]);
    const limpia = limpiarJpeg(sucia);
    const texto = String.fromCharCode(...limpia);
    expect(texto).not.toMatch(/GPS|nota|video/);
    expect(Array.from(limpia.slice(-(IMAGEN.length + 2)))).toEqual([...IMAGEN, 0xff, 0xd9]);
    // El giro (6) sigue, y limpiar dos veces no cambia nada.
    expect(texto).toContain('Exif');
    expect(limpiarJpeg(limpia)).toEqual(limpia);
    expect(limpiarJpeg(foto())).toEqual(foto());
  });

  it('rechaza lo que no es JPEG o viene cortado', () => {
    expect(codigo(() => limpiarJpeg(new Uint8Array(letras('<svg>'))))).toBe('foto_invalida');
    for (let n = 0; n < foto().length; n++) {
      expect(codigo(() => limpiarJpeg(foto().slice(0, n)))).toBe('foto_invalida');
    }
  });
});

describe('fotos de un movimiento', () => {
  let p: Prueba;
  let id: string;
  beforeEach(() => {
    p = abrirPrueba('2026-10-11');
    const e = cargarEscenario(p.ctx, escenario('e4-01'));
    id = registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 50_000,
      categoria: 'super',
      origenId: e.cuentas.efectivo as string,
    }).transaccionId;
  });
  const bytes = () => fotosDe(p.ctx, id).map((f) => deBase64(f.uri.split(',')[1] as string));

  it('se agrega, se quita y se deshace sin tocar el libro', () => {
    const asientos = p.ctx.db.select().from(esquema.asiento).all();
    const r = agregarFoto(p.ctx, id, foto());
    expect(bytes()).toEqual([foto()]);
    const q = quitarFoto(p.ctx, fotosDe(p.ctx, id)[0]?.id as string);
    expect(p.ctx.db.select().from(esquema.fotoMovimiento).all()).toEqual([]);
    deshacer(p.ctx, q.deshacer);
    expect(bytes()).toEqual([foto()]);
    expect(p.ctx.db.select().from(esquema.asiento).all()).toEqual(asientos);
    deshacer(p.ctx, agregarFoto(p.ctx, id, foto(1)).deshacer);
    expect(bytes()).toEqual([foto()]);
    expect(r.deshacer).toMatch(/^f:/);
  });

  it('sigue puesta si el gasto se borra y se deshace', () => {
    agregarFoto(p.ctx, id, foto());
    deshacer(p.ctx, anularPorVoz(p.ctx, id).deshacer);
    expect(bytes()).toEqual([foto()]);
  });

  it('topes por foto y por movimiento', () => {
    const pesada = new Uint8Array([...foto().slice(0, -2), ...new Uint8Array(300_000), 0xff, 0xd9]);
    expect(codigo(() => agregarFoto(p.ctx, id, pesada))).toBe('foto_pesada');
    for (let i = 0; i < MAX_FOTOS; i++) agregarFoto(p.ctx, id, foto(i));
    expect(codigo(() => agregarFoto(p.ctx, id, foto(9)))).toBe('demasiadas_fotos');
  });

  it('va en la exportación de la persona y no en el respaldo de la nube', () => {
    agregarFoto(p.ctx, id, foto());
    expect(datosExportacion(p.ctx).tablas.foto_movimiento).toHaveLength(1);
    expect(datosExportacion(p.ctx, { sinFotos: true }).tablas.foto_movimiento).toEqual([]);
  });
});
