import { describe, expect, it } from 'vitest';
import { Interpretacion } from '../esquema';
import { interpretarReglas } from './index';
import type { ContextoInterprete } from '../contexto';

const contexto: ContextoInterprete = {
  fecha_referencia: '2026-10-11',
  proximo_ingreso: '2026-10-15',
  ultimo_ingreso: '2026-09-30',
  espacios: ['personal'],
  cuentas: [
    { tipo: 'debito', alias: ['bbva'] },
    { tipo: 'credito', alias: ['nu'] },
  ],
};
const leer = (texto: string) => {
  const r = interpretarReglas(texto, contexto);
  if (r) expect(Interpretacion.safeParse(r).success, texto).toBe(true);
  return r;
};
const ajuste = (texto: string) => {
  const r = leer(texto);
  return r?.intencion === 'configurar' ? r.ajuste : r;
};
const consulta = (texto: string) => {
  const r = leer(texto);
  return r?.intencion === 'consultar' ? r.consulta : r;
};

describe('planear (06 §9.6)', () => {
  it.each([
    ['aparta 5 mil para ahorrar', { tipo: 'apartar', monto: 500_000, nombre: 'ahorro' }],
    ['apártame 500 para mi viaje', { tipo: 'apartar', monto: 50_000, nombre: 'viaje' }],
    ['guarda 200', { tipo: 'apartar', monto: 20_000 }],
    ['aparta 500, viaje a la playa', null],
    ['aparta 500, viaje', { tipo: 'apartar', monto: 50_000, nombre: 'viaje' }],
    ['aparta 500 para viaje, fondo de viaje', { tipo: 'apartar', monto: 50_000, nombre: 'fondo de viaje' }],
    ['saca 300 de mi meta de viaje', { tipo: 'sacar_apartado', monto: 30_000, nombre: 'viaje' }],
    ['aparta 500 de colchón', { tipo: 'colchon', monto: 50_000 }],
    [
      'cada que me paguen, aparta el 20% para mi fondo de emergencia',
      { tipo: 'regla_apartado', porcentaje: 20, nombre: 'fondo de emergencia' },
    ],
    [
      'cada vez que cobre aparta 500 para el viaje',
      { tipo: 'regla_apartado', monto: 50_000, nombre: 'viaje' },
    ],
    [
      'cada que reciba dinero guarda el diez por ciento para ahorrar',
      { tipo: 'regla_apartado', porcentaje: 10, nombre: 'ahorro', alcance: 'todo' },
    ],
    [
      'aparta el 15 % de cada quincena para mi coche',
      { tipo: 'regla_apartado', porcentaje: 15, nombre: 'coche' },
    ],
    [
      'quiero juntar 20 mil para un viaje en diciembre',
      { tipo: 'meta', monto: 2_000_000, nombre: 'viaje', fecha: '2026-12-01' },
    ],
    [
      'quiero ahorrar 60 mil para el enganche en 6 meses',
      { tipo: 'meta', monto: 6_000_000, nombre: 'enganche', fecha: '2027-04-11' },
    ],
    ['quiero juntar 20 mil para diciembre', { tipo: 'meta', monto: 2_000_000, fecha: '2026-12-01' }],
    [
      'no quiero gastar más de 3 mil en comida al mes',
      { tipo: 'presupuesto', categoria: 'comida', monto: 300_000, periodo: 'mensual' },
    ],
    [
      'ponme un presupuesto de 800 a la semana para antojos',
      { tipo: 'presupuesto', categoria: 'antojos', monto: 80_000, periodo: 'semanal' },
    ],
    [
      'mi presupuesto de entretenimiento es de 2 mil',
      { tipo: 'presupuesto', categoria: 'entretenimiento', monto: 200_000 },
    ],
    [
      'transfiere virtualmente 2 mil de mi presupuesto de entretenimiento a mi objetivo de ahorro',
      { tipo: 'mover_presupuesto', categoria: 'entretenimiento', monto: 200_000, nombre: 'ahorro' },
    ],
    [
      'avísame cuando mi presupuesto de comida esté por agotarse',
      { tipo: 'aviso_presupuesto', categoria: 'comida' },
    ],
  ])('%s', (texto, esperado) => {
    if (esperado === null) expect(leer(texto)).toBeNull();
    else expect(ajuste(texto)).toEqual(esperado);
  });

  it.each([
    ['¿cuánto puedo gastar hasta mi próxima quincena?', { tipo: 'libre_hasta_ingreso' }],
    ['¿cuánto tiempo podría vivir si dejara de recibir ingresos?', { tipo: 'autonomia' }],
    ['¿cómo van mis metas?', { tipo: 'apartados' }],
    ['¿cómo va mi meta de viaje?', { tipo: 'apartados', apartado: 'viaje' }],
    ['¿cuánto me queda de mi presupuesto de comida?', { tipo: 'presupuestos', categoria: 'comida' }],
    ['¿cómo voy a cerrar el mes?', { tipo: 'pronostico' }],
    ['¿cuál es mi patrimonio?', { tipo: 'patrimonio' }],
    ['¿qué deuda pago primero?', { tipo: 'plan_deudas' }],
    ['¿cuánto puedo gastar hoy?', { tipo: 'hoy_puedes' }],
  ])('%s', (texto, esperado) => expect(consulta(texto)).toEqual(esperado));

  it('ante la duda no aparta: una sola vez, cuentas reales o frases a medias van al siguiente nivel', () => {
    for (const texto of [
      'cuando me paguen aparta 500 para el viaje',
      'guarda 500 en bbva',
      'pasa 500 de bbva a nu',
      'aparta para el viaje',
      'quiero ahorrar 500 al mes',
      'cada que me paguen aparta el 120 % para ahorrar',
      'saca 500 del cajero',
    ]) {
      const r = ajuste(texto);
      const tipo = r && 'tipo' in r ? r.tipo : null;
      expect(
        ['apartar', 'meta', 'regla_apartado', 'mover_presupuesto', 'sacar_apartado'].includes(tipo ?? ''),
        texto,
      ).toBe(false);
    }
  });
});
