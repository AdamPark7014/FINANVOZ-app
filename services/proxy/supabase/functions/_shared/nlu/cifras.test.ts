import { describe, expect, it } from 'vitest';
import { CONTEXTO, fetchFalso, json, respuestaAnthropic } from './__pruebas__/dobles.ts';
import { cifrasDichas, ERROR_MONTO_INVENTADO, montoInventado } from './cifras.ts';
import { interpretar } from './interpretar.ts';
import { crearAnthropic } from './proveedores.ts';
import { validarInterpretacion } from './validar.ts';

const mov = (monto: number, descripcion: string) => ({
  tipo: 'gasto',
  monto,
  fecha: '2026-10-11',
  descripcion,
});
const registrar = (...movimientos: unknown[]) => ({ intencion: 'registrar', movimientos });
const INVENTADO = registrar(mov(8000, 'tacos'), mov(2500, 'coca'));
const FRASE = 'unos tacos de 80 y una coca';

describe('candado contra precios inventados', () => {
  it('cuenta las cifras dichas, con números o con palabras', () => {
    expect(cifrasDichas(FRASE)).toBe(1);
    expect(cifrasDichas('me compré una coca')).toBe(0);
    expect(cifrasDichas('$1,250.50 en el súper y ochenta de taxi')).toBe(2);
    expect(cifrasDichas('me costó un kilo la chamarra')).toBe(1);
    expect(cifrasDichas('veinticinco de pan')).toBe(1);
  });

  it('más montos que cifras es un invento; igual o menos, no', () => {
    expect(montoInventado(FRASE, INVENTADO, false)).toBe(ERROR_MONTO_INVENTADO);
    expect(montoInventado('me compré una coca', registrar(mov(2500, 'coca')), false)).not.toBeNull();
    expect(montoInventado('tacos de 80 y una coca de 25', INVENTADO, false)).toBeNull();
    expect(montoInventado('gasté 90 en pan y leche', registrar(mov(9000, 'pan y leche')), false)).toBeNull();
    // «Otra igual» toma la cifra del turno anterior.
    expect(montoInventado('otra igual', registrar(mov(2500, 'coca')), true)).toBeNull();
    expect(
      montoInventado('borra lo del uber', { intencion: 'anular', objetivo: { texto: 'uber' } }, false),
    ).toBeNull();
  });

  const correr = (...salidas: unknown[]) => {
    const f = fetchFalso(salidas.map((i) => json(respuestaAnthropic(JSON.stringify({ interpretacion: i })))));
    return interpretar(FRASE, CONTEXTO, {
      adaptadores: [crearAnthropic({ llave: 'k', fetch: f.fetch })],
      validar: validarInterpretacion,
      ahora: () => 1000,
    });
  };

  it('pide de nuevo y toma la pregunta; si insiste, no registra nada', async () => {
    const pregunta = { intencion: 'aclarar', motivo: 'monto_faltante', pregunta: '¿Cuánto costó la coca?' };
    expect(await correr(INVENTADO, pregunta)).toMatchObject({ interpretacion: pregunta, llamadas: 2 });
    expect(await correr(INVENTADO, INVENTADO)).toMatchObject({
      interpretacion: { intencion: 'aclarar', motivo: 'no_entendi' },
      llamadas: 2,
    });
  });
});
