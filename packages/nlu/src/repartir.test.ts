import { describe, expect, it } from 'vitest';
import { leerReparto } from './repartir';

const leer = (t: string) => {
  const l = leerReparto(t);
  return l && [l.total, ...l.partes.map((p) => [p.monto, p.categoria])];
};

describe('repartir un gasto por voz', () => {
  it.each([
    ['De los 500 del súper, 200 fueron de limpieza', [50_000, [20_000, 'hogar']]],
    ['de los 1,500 de Soriana 300 eran de mascotas', [150_000, [30_000, 'mascotas']]],
    [
      'de los 500 del súper, 200 fueron de limpieza y 100 de farmacia',
      [50_000, [20_000, 'hogar'], [10_000, 'salud']],
    ],
    ['divide ese gasto en 300 de súper y 200 de ropa', [null, [30_000, 'super'], [20_000, 'ropa']]],
    [
      'Separa el último gasto: 300 de súper, 100 de ropa y 100 de transporte.',
      [null, [30_000, 'super'], [10_000, 'ropa'], [10_000, 'transporte']],
    ],
    ['divide ese gasto en 300 de comida y 200 de ropa', [null, [30_000, null], [20_000, 'ropa']]],
  ])('%s', (t, esperado) => expect(leer(t)).toEqual(esperado));

  it.each([
    'divide la cuenta entre 3',
    'gasté 500 en el súper',
    'de los 500 ya no me queda nada',
    'divide ese gasto con Ana',
    'divide ese gasto entre Ana y Luis',
  ])('no es un reparto: %s', (t) => expect(leerReparto(t)).toBeNull());
});
