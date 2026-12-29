import { describe, expect, it } from 'vitest';
import { queAparto } from './que-aparto';

const NADA = {
  compromisos: 0,
  tarjetas_saldo_completo: 0,
  tarjetas_pagos_planeados: 0,
  cuotas_msi: 0,
  deudas_personas: 0,
  impuestos: 0,
  apartados: 0,
};

describe('queAparto', () => {
  it('la fecha solo acompaña a lo que vence antes; la deuda de la tarjeta se dice completa', () => {
    expect(
      queAparto(
        { desglose: { ...NADA, compromisos: 1 }, colchon: 0, mesesAparte: false },
        'antes del jue 31',
      ),
    ).toBe('lo que viene antes del jue 31');
    expect(
      queAparto(
        { desglose: { ...NADA, tarjetas_saldo_completo: 800_000 }, colchon: 0, mesesAparte: false },
        'antes del jue 31',
      ),
    ).toBe('toda la deuda de tus tarjetas');
    expect(
      queAparto(
        { desglose: { ...NADA, compromisos: 1, tarjetas_saldo_completo: 1 }, colchon: 1, mesesAparte: false },
        'antes del jue 31',
      ),
    ).toBe('lo que viene antes del jue 31, toda la deuda de tus tarjetas y tu colchón');
  });

  it('nombra lo demás que se aparta y no inventa nada si no hay nada apartado', () => {
    expect(
      queAparto(
        {
          desglose: { ...NADA, deudas_personas: 1, impuestos: 1, apartados: 1 },
          colchon: 0,
          mesesAparte: false,
        },
        '',
      ),
    ).toBe('lo que le debes a otras personas, tus impuestos y lo que apartaste');
    expect(queAparto({ desglose: NADA, colchon: 0, mesesAparte: false }, 'antes del jue 31')).toBe(
      'lo que ya gastaste',
    );
    expect(
      queAparto({ desglose: NADA, colchon: 0, mesesAparte: false }, 'antes del jue 31', 'la compra'),
    ).toBe('la compra');
  });

  it('con meses que vencen después no dice «toda la deuda»', () => {
    const v = { desglose: { ...NADA, tarjetas_saldo_completo: 1 }, colchon: 0, mesesAparte: true };
    expect(queAparto(v, '')).toBe('lo que debes en tus tarjetas sin contar meses');
  });
});
