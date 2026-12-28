import { beforeEach, describe, expect, it } from 'vitest';
import { esquema } from '@cartera/datos';
import { datosExportacion } from '../privacidad/exportar';
import { listarAccionesAsistente } from './acciones';
import { anularPorVoz } from './correcciones';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { anotacionesDe, anotarMovimiento, listarEtiquetas, movimientosConEtiqueta } from './notas';
import { anotarPorVoz } from './notas-voz';
import { repartirGasto } from './repartir';
import { cargarEscenario } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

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

describe('notas y etiquetas', () => {
  it('se guardan limpias, sin repetir, y se deshacen', () => {
    const r = anotarMovimiento(p.ctx, id, {
      nota: ' lo pagó Ana: 50%, ok ',
      etiquetas: ['#Viaje', 'viaje', 'Niños'],
    });
    expect(r.anotaciones).toEqual({ nota: 'lo pagó Ana: 50%, ok', etiquetas: ['niños', 'viaje'] });
    const quitar = anotarMovimiento(p.ctx, id, { nota: '', etiquetas: [] });
    expect(quitar.anotaciones).toEqual({ nota: null, etiquetas: [] });
    deshacer(p.ctx, quitar.deshacer);
    expect(anotacionesDe(p.ctx, id)).toEqual(r.anotaciones);
    deshacer(p.ctx, r.deshacer);
    expect(anotacionesDe(p.ctx, id)).toEqual({ nota: null, etiquetas: [] });
  });

  it('siguen puestas si el gasto se corrige, y si se borra y se deshace', () => {
    anotarMovimiento(p.ctx, id, { nota: 'oficina', etiquetas: ['trabajo'] });
    const nuevo = repartirGasto(p.ctx, id, [
      { categoria: 'super', monto: 30_000 },
      { categoria: 'hogar', monto: 20_000 },
    ]).transaccionId;
    expect(anotacionesDe(p.ctx, nuevo)).toEqual({ nota: 'oficina', etiquetas: ['trabajo'] });
    const borrado = anularPorVoz(p.ctx, nuevo);
    expect(movimientosConEtiqueta(p.ctx, 'trabajo')).toEqual([]);
    expect(listarEtiquetas(p.ctx)).toEqual([]);
    deshacer(p.ctx, borrado.deshacer);
    expect(movimientosConEtiqueta(p.ctx, 'Trabajo').map((m) => m.monto)).toEqual([50_000]);
    expect(listarEtiquetas(p.ctx)).toEqual([{ etiqueta: 'trabajo', movimientos: 1 }]);
  });

  it('no tocan el libro y van en la exportación', () => {
    const asientos = p.ctx.db.select().from(esquema.asiento).all();
    anotarMovimiento(p.ctx, id, { nota: 'oficina', etiquetas: ['trabajo'] });
    expect(p.ctx.db.select().from(esquema.asiento).all()).toEqual(asientos);
    const { tablas } = datosExportacion(p.ctx);
    expect(tablas.nota_movimiento).toHaveLength(1);
    expect(tablas.etiqueta_movimiento).toHaveLength(1);
  });

  it('por voz, sobre lo último registrado; la bitácora no guarda ni la nota ni la etiqueta', () => {
    const r = anotarPorVoz(p.ctx, 'ponle la etiqueta viaje', 'voz');
    expect(r?.texto).toMatch(/^Le puse la etiqueta «viaje»/);
    anotarPorVoz(p.ctx, 'agrégale una nota: secreto de Ana', 'voz');
    expect(anotacionesDe(p.ctx, id)).toEqual({ nota: 'secreto de Ana', etiquetas: ['viaje'] });
    expect(anotarPorVoz(p.ctx, '¿cuánto llevo en la etiqueta viaje?', 'voz')?.texto).toBe(
      'Llevas $500 con la etiqueta «viaje», en un movimiento.',
    );
    expect(listarAccionesAsistente(p.ctx).map((a) => a.accion)).toEqual(['anotar', 'anotar']);
    expect(JSON.stringify(p.ctx.db.select().from(esquema.auditoria).all())).not.toMatch(/viaje|secreto/);
  });

  it('una etiqueta larga se explica y no se guarda', () => {
    expect(anotarPorVoz(p.ctx, `ponle la etiqueta ${'x'.repeat(31)}`, 'voz')).toEqual({
      resultado: 'plan',
      texto: 'Usa una etiqueta corta, de hasta 30 letras.',
      deshacer: null,
    });
  });
});
