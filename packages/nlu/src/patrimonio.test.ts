import { describe, expect, it } from 'vitest';
import type { ContextoInterprete } from './contexto';
import { leerPatrimonio } from './patrimonio';
import { interpretarReglas } from './reglas';

const contexto: ContextoInterprete = {
  fecha_referencia: '2026-10-11',
  espacios: ['personal'],
  cuentas: [
    { tipo: 'efectivo', alias: ['efectivo'] },
    { tipo: 'debito', alias: ['BBVA'] },
    { tipo: 'credito', alias: ['Nu'] },
  ],
};
const mil = (n: number) => n * 100_000;

describe('lo que tienes y debes por voz (06 §9.14)', () => {
  it.each([
    ['mi coche vale 180 mil', 'vehiculo', 'Coche', mil(180)],
    ['Mi carro ahora vale 170,000 pesos', 'vehiculo', 'Coche', mil(170)],
    ['mi casa vale 2 millones', 'inmueble', 'Casa', mil(2_000)],
    ['mi casa vale como 2 millones', 'inmueble', 'Casa', mil(2_000)],
    ['tengo un terreno que vale 300 mil', 'inmueble', 'Terreno', mil(300)],
    ['tengo una moto de 40 mil', 'vehiculo', 'Moto', mil(40)],
    ['tengo 50 mil en cetes', 'inversion', 'Cetes', mil(50)],
    ['tengo 80 mil invertidos', 'inversion', 'Inversiones', mil(80)],
    ['tengo 80 mil invertidos en fondos de inversión', 'inversion', 'Fondos de inversión', mil(80)],
    ['mis inversiones van en 95 mil', 'inversion', 'Inversiones', mil(95)],
  ])('%s', (frase, tipo, nombre, monto) => {
    expect(leerPatrimonio(frase)).toEqual({
      accion: 'guardar',
      cosa: { clase: 'activo', tipo, nombre },
      monto,
    });
  });

  it.each([
    ['debo 120 mil del coche', 'credito_auto', 'Crédito del coche', mil(120), {}],
    ['debo 900 mil de la hipoteca al 11%', 'hipoteca', 'Hipoteca', mil(900), { tasaAnualBp: 1_100 }],
    [
      'mi hipoteca es de 900 mil al 10.5 por ciento anual',
      'hipoteca',
      'Hipoteca',
      mil(900),
      { tasaAnualBp: 1_050 },
    ],
    [
      'tengo un préstamo de 50 mil al 30% y pago 3 mil al mes',
      'prestamo',
      'Préstamo',
      mil(50),
      { tasaAnualBp: 3_000, pagoMensual: mil(3) },
    ],
    [
      'debo 120 mil del crédito del carro, pago 4 mil al mes con una tasa del 14%',
      'credito_auto',
      'Crédito del coche',
      mil(120),
      { tasaAnualBp: 1_400, pagoMensual: mil(4) },
    ],
    ['todavía debo 400 mil del infonavit', 'hipoteca', 'Infonavit', mil(400), {}],
    ['debo 30 mil de un préstamo del banco', 'prestamo', 'Préstamo', mil(30), {}],
  ])('%s', (frase, tipo, nombre, monto, condiciones) => {
    expect(leerPatrimonio(frase)).toEqual({
      accion: 'guardar',
      cosa: { clase: 'deuda', tipo, nombre },
      monto,
      ...condiciones,
    });
  });

  it('completa la tasa o el pago de un crédito y quita lo que ya no está', () => {
    const hipoteca = { clase: 'deuda', tipo: 'hipoteca', nombre: 'Hipoteca' };
    for (const f of [
      'mi hipoteca es al 11%',
      'la tasa de mi hipoteca es de 11 por ciento',
      'mi hipoteca es de 11%',
    ]) {
      expect(leerPatrimonio(f), f).toEqual({ accion: 'condiciones', cosa: hipoteca, tasaAnualBp: 1_100 });
    }
    expect(leerPatrimonio('ya no tengo la moto')).toMatchObject({
      accion: 'quitar',
      cosa: { nombre: 'Moto' },
    });
    expect(leerPatrimonio('terminé de pagar el coche')).toMatchObject({
      accion: 'quitar',
      cosa: { clase: 'deuda', nombre: 'Crédito del coche' },
    });
  });

  it.each([
    'debo 500 de la tarjeta',
    'le debo 500 a Juan',
    'debo 500',
    'tengo 50 mil en BBVA',
    'tengo 50 mil',
    'mi café vale 40',
    'mi hipoteca es de 900 mil al 1% mensual',
    'debo 50 mil del préstamo al 14',
    'ya pagué la hipoteca',
    'mi coche vale mucho',
    '¿cuánto vale mi coche?',
    'mi coche vale 180 mil y mi casa 2 millones',
    'debo 0 de la hipoteca',
  ])('no adivina: %s', (frase) => {
    expect(leerPatrimonio(frase)).toBeNull();
  });

  it('el nivel 0 no se queda con ninguna de estas frases', () => {
    for (const f of [
      'mi coche vale 180 mil',
      'tengo 50 mil en cetes',
      'debo 120 mil del coche',
      'ya no tengo la moto',
    ])
      expect(interpretarReglas(f, contexto), f).toBeNull();
  });
});
