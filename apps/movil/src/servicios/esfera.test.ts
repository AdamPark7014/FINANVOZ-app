import type { Centavos, PlainDate } from '@cartera/core';
import { describe, expect, it } from 'vitest';
import { escalaEsfera, MAX_DIAS_ESFERA, MIN_DIAS_ESFERA, rangoEsfera } from './esfera';

const f = (t: string) => t as PlainDate;

describe('días de la Esfera', () => {
  it('va del último pago a la víspera del siguiente', () => {
    expect(rangoEsfera(f('2026-12-26'), f('2026-12-15'), 5)).toEqual({
      desde: '2026-12-15',
      total: 16,
      indiceHoy: 11,
    });
  });

  it('recién pagado se completa hacia atrás hasta el mínimo', () => {
    const r = rangoEsfera(f('2026-12-15'), f('2026-12-15'), 3);
    expect(r.total).toBe(MIN_DIAS_ESFERA);
    expect(r.indiceHoy).toBe(MIN_DIAS_ESFERA - 3);
  });

  it('un periodo largo nunca pasa del máximo ni deja fuera a hoy', () => {
    const r = rangoEsfera(f('2026-12-20'), f('2026-11-20'), 45);
    expect(r.total).toBeLessThanOrEqual(MAX_DIAS_ESFERA);
    expect(r.indiceHoy).toBeGreaterThanOrEqual(0);
    expect(r.indiceHoy).toBeLessThan(r.total);
  });

  it('sin pago conocido empieza cerca de hoy', () => {
    expect(rangoEsfera(f('2026-12-20'), null, 10).indiceHoy).toBe(0);
  });
});

describe('escala de la Esfera', () => {
  it('un solo pago grande no aplasta a los demás', () => {
    const gastos = [10_000, 20_000, 30_000, 40_000, 50_000, 900_000].map((n) => n as Centavos);
    expect(escalaEsfera(gastos, 25_000 as Centavos)).toBeLessThan(900_000);
  });

  it('nunca es cero, aunque no haya gastos ni dinero libre', () => {
    expect(escalaEsfera([], 0 as Centavos)).toBe(1);
  });
});
