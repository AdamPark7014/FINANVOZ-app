import { describe, expect, it } from 'vitest';
import { MAX_INDICES } from './esfera-sksl';
import { alturasDeVoz, empujarNivel, SIN_VOZ } from './esfera-voz';

describe('la Esfera que escucha', () => {
  it('sin volumen todos los índices se quedan en cero', () => {
    expect(alturasDeVoz(SIN_VOZ)).toEqual(Array.from({ length: MAX_INDICES }, () => 0));
  });

  it('lo último va arriba y lo anterior baja igual por los dos lados', () => {
    const v = alturasDeVoz(empujarNivel(empujarNivel(SIN_VOZ, 0.4), 1));
    const m = (MAX_INDICES - 1) / 2;
    expect(v[m]).toBeCloseTo(1.12);
    expect(v[m - 1]).toBe(v[m + 1]);
    expect(v[m + 1]).toBeGreaterThan(0.3);
    expect(v[m + 2]).toBe(0);
  });

  it('no crece sin fin ni acepta niveles fuera de rango', () => {
    let h: readonly number[] = SIN_VOZ;
    for (const n of [5, -3, Number.NaN, ...Array.from({ length: 60 }, () => 0.5)]) h = empujarNivel(h, n);
    expect(h).toHaveLength(SIN_VOZ.length);
    expect(empujarNivel(SIN_VOZ, 5)[0]).toBe(1);
    expect(empujarNivel(SIN_VOZ, Number.NaN)[0]).toBe(0);
  });
});
