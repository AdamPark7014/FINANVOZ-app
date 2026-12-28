import { describe, expect, it } from 'vitest';
import { leerCambio } from './simular-cambios';

describe('«¿qué pasa si…?»', () => {
  it.each([
    ['¿Qué pasa si me suben el sueldo a 15,000?', { tipo: 'ingreso', nuevo: { monto: 1_500_000 } }],
    ['¿y si me bajan el sueldo 10 %?', { tipo: 'ingreso', nuevo: { bp: -1_000 } }],
    ['qué pasaría si mi sueldo aumenta un 5%', { tipo: 'ingreso', nuevo: { bp: 500 } }],
    ['¿qué pasa si gano 20 mil?', { tipo: 'ingreso', nuevo: { monto: 2_000_000 } }],
    ['¿Qué pasa si la renta sube a 9,000?', { tipo: 'pago', concepto: 'renta', nuevo: { monto: 900_000 } }],
    ['¿y si me suben la renta 8 por ciento?', { tipo: 'pago', concepto: 'renta', nuevo: { bp: 800 } }],
    ['¿qué pasa si cancelo Netflix?', { tipo: 'pago', concepto: 'netflix', nuevo: { monto: 0 } }],
    ['¿qué pasa si dejo de pagar el gimnasio?', { tipo: 'pago', concepto: 'gimnasio', nuevo: { monto: 0 } }],
    ['¿Qué pasa si gasto 10 % menos?', { tipo: 'gasto_diario', bp: -1_000 }],
    [
      '¿Qué pasa si pido un préstamo de 50,000 a 12 meses al 30 %?',
      { tipo: 'credito', monto: 5_000_000, meses: 12, tasaAnualBp: 3_000 },
    ],
    [
      '¿qué pasa si saco un crédito de 50 mil a 2 años al 3% mensual?',
      { tipo: 'credito', monto: 5_000_000, meses: 24, tasaAnualBp: 3_600 },
    ],
    [
      '¿qué pasa si pido un préstamo de 50,000?',
      { tipo: 'credito', monto: 5_000_000, meses: null, tasaAnualBp: null },
    ],
  ])('%s', (t, esperado) => expect(leerCambio(t)).toEqual(esperado));

  it.each([
    'me subieron el sueldo a 15,000',
    'pagué la renta 9,000',
    '¿qué pasa si la renta sube 500?',
    '¿qué pasa si llueve?',
    'cancelo Netflix',
    'gasto 100 en tacos',
  ])('no es una simulación clara: %s', (t) => expect(leerCambio(t)).toBeNull());
});
