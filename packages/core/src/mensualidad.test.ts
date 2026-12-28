import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { interesDelMes, mensualidadCredito } from './plan-deudas';

/** Lo que queda por pagar tras `meses` de pagar `pago`. */
function resto(monto: number, tasa: number, iva: number, meses: number, pago: number): number {
  let saldo = monto;
  for (let i = 0; i < meses; i++) saldo = Math.max(0, saldo + interesDelMes(saldo, tasa, iva) - pago);
  return saldo;
}

describe('mensualidad de un crédito (E22)', () => {
  it('sin intereses se reparte parejo, hacia arriba', () => {
    expect(mensualidadCredito({ monto: 100_000, tasa_anual_bp: 0, meses: 3, iva_interes_bp: 1600 })).toEqual({
      mensualidad: 33_334,
      intereses: 0,
      total: 100_000,
    });
  });

  it('coincide con la fórmula de anualidad salvo redondeo', () => {
    const r = mensualidadCredito({ monto: 5_000_000, tasa_anual_bp: 3000, meses: 12, iva_interes_bp: 1600 });
    const i = (0.3 / 12) * 1.16;
    expect(Math.abs(r.mensualidad - (5_000_000 * i) / (1 - (1 + i) ** -12))).toBeLessThan(2);
  });

  it('liquida a tiempo y un centavo menos ya no', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 500_000_000 }),
        fc.integer({ min: 0, max: 15_000 }),
        fc.integer({ min: 1, max: 120 }),
        (monto, tasa, meses) => {
          const r = mensualidadCredito({ monto, tasa_anual_bp: tasa, meses, iva_interes_bp: 1600 });
          expect(resto(monto, tasa, 1600, meses, r.mensualidad)).toBe(0);
          expect(resto(monto, tasa, 1600, meses, r.mensualidad - 1)).toBeGreaterThan(0);
          expect(r.total).toBe(monto + r.intereses);
        },
      ),
    );
  });
});
