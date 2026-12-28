import { describe, expect, it } from 'vitest';
import { leerAbrir } from './abrir';

describe('abrir pantallas por voz (06 §9.7)', () => {
  it.each([
    ['Abre mis tarjetas', 'cuentas'],
    ['llévame a ajustes, por favor', 'ajustes'],
    ['¿me puedes abrir la pantalla de pagos fijos?', 'pagos_fijos'],
    ['quiero ver mis suscripciones', 'suscripciones'],
    ['muéstrame la ayuda', 'ayuda'],
    ['ve a movimientos', 'movimientos'],
  ])('%s', (t, pantalla) => expect(leerAbrir(t)).toEqual({ clase: 'pantalla', pantalla }));

  it('gastos e ingresos con filtro; metas y presupuestos se contestan en la plática', () => {
    expect(leerAbrir('muéstrame mis gastos')).toEqual({ clase: 'movimientos', que: 'gastos', preguntas: [] });
    expect(leerAbrir('enséñame los movimientos de ayer')).toEqual({
      clase: 'movimientos',
      que: 'todo',
      preguntas: ['cuanto gaste de ayer', 'cuanto gaste ayer', 'cuanto gaste en ayer'],
    });
    expect(leerAbrir('muéstrame mis metas')).toEqual({ clase: 'pregunta', frase: '¿cómo van mis metas?' });
  });

  it.each([
    [
      'genera un reporte de mis gastos de octubre',
      ['cuanto gaste de octubre', 'cuanto gaste octubre', 'cuanto gaste en octubre'],
    ],
    ['hazme un reporte financiero', []],
    [
      'dame el informe del mes pasado',
      ['cuanto gaste del mes pasado', 'cuanto gaste mes pasado', 'cuanto gaste en mes pasado'],
    ],
  ])('%s', (t, preguntas) => expect(leerAbrir(t)).toEqual({ clase: 'reporte', preguntas }));

  it('lo que no es una pantalla, o trae algo más, da null', () => {
    for (const t of [
      'abre',
      'ver una peli 90',
      'abre mis tarjetas y paga la Nu',
      'tarjetas',
      'abrí una cuenta en Nu',
      'abre constructor',
      'fui a ver a mi mamá',
    ])
      expect(leerAbrir(t), t).toBeNull();
  });
});
