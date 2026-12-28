import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  PanResponder: { create: () => ({}) },
  View: 'View',
  Platform: { OS: 'ios' },
}));
vi.mock('react-native-svg', () => ({ default: 'Svg' }));
vi.mock('../haptica', () => ({ golpe: () => undefined }));
vi.mock('../tema', () => ({ useTema: () => ({ esquema: 'claro' }) }));

const { camino, dominio } = await import('./GraficaPlaca');

describe('gráfica de las placas', () => {
  it('siempre incluye el cero, para no exagerar un cambio chico', () => {
    const d = dominio([10_000, 10_100]);
    expect(d.min).toBe(0);
    expect(d.max).toBeGreaterThan(10_100);
  });

  it('con saldos negativos deja aire abajo', () => {
    expect(dominio([-500, 1_000]).min).toBeLessThan(-500);
  });

  it('sin datos no divide entre cero', () => {
    const d = dominio([]);
    expect(d.max).toBeGreaterThan(d.min);
  });

  it('une los puntos en orden', () => {
    expect(
      camino([
        [0, 1],
        [2, 3],
      ]),
    ).toBe('M0.0 1.0 L2.0 3.0');
  });
});
