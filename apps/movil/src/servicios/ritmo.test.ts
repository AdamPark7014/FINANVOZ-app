import type { Centavos } from '@cartera/core';
import { describe, expect, it } from 'vitest';
import { acumular } from './ritmo';

describe('ritmo del mes', () => {
  it('acumula lo que salió y repite el total en los días sin gasto', () => {
    const porDia = new Map([
      [1, 10_000 as Centavos],
      [3, 2_550 as Centavos],
    ]);
    expect(acumular(porDia, 4)).toEqual([10_000, 10_000, 12_550, 12_550]);
  });

  it('un mes sin movimientos es una línea en cero', () => {
    expect(acumular(new Map(), 3)).toEqual([0, 0, 0]);
  });
});
