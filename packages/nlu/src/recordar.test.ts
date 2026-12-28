import { describe, expect, it } from 'vitest';
import { leerRecordar } from './recordar';

// Domingo.
const HOY = '2026-10-11';
const leer = (t: string) => leerRecordar(t, HOY);
const una = (fecha: string) => ({ tipo: 'unica', fecha });

describe('recordatorios por voz (06 §9.11)', () => {
  it.each([
    ['Recuérdame el 15 pagar el seguro', 'pagar el seguro', una('2026-10-15')],
    ['recuérdame pagar el seguro el 15', 'pagar el seguro', una('2026-10-15')],
    ['recuérdame el 5 pagar la tenencia', 'pagar la tenencia', una('2026-11-05')],
    ['recuérdame mañana llamar a Óscar', 'llamar a Óscar', una('2026-10-12')],
    ['Recuérdame pasado mañana que tengo cita', 'tengo cita', una('2026-10-13')],
    ['recuérdame el lunes de revisar mis gastos', 'revisar mis gastos', una('2026-10-12')],
    ['recuérdame renovar el pasaporte el 3 de febrero', 'renovar el pasaporte', una('2027-02-03')],
    ['recuérdame en 2 semanas cancelar la prueba', 'cancelar la prueba', una('2026-10-25')],
    ['ponme un recordatorio para el viernes: sacar efectivo', 'sacar efectivo', una('2026-10-16')],
    ['recuérdame cada lunes revisar mis gastos', 'revisar mis gastos', { tipo: 'semanal', dia_semana: 1 }],
    ['recuérdame todos los sábados anotar', 'anotar', { tipo: 'semanal', dia_semana: 6 }],
    ['recuérdame el 10 de cada mes pagar la luz', 'pagar la luz', { tipo: 'mensual', dia: 10 }],
    ['recuérdame pagar la luz cada mes el 10', 'pagar la luz', { tipo: 'mensual', dia: 10 }],
    ['recuérdame cada quincena apartar', 'apartar', { tipo: 'quincenal_15_ultimo' }],
    ['recuérdame cada año el 2 de marzo el predial', 'el predial', { tipo: 'anual', dia: 2, mes: 3 }],
  ])('%s', (frase, texto, regla) => {
    expect(leer(frase)).toEqual({ accion: 'crear', texto, regla });
  });

  it('sin día lo pide; un día que no existe no se inventa', () => {
    expect(leer('recuérdame pagar el seguro')).toEqual({ accion: 'sin_fecha', texto: 'pagar el seguro' });
    expect(leer('recuérdame pagar el 40')).toEqual({ accion: 'sin_fecha', texto: 'pagar el 40' });
    expect(leer('recuérdame pagar el 31 de febrero')).toEqual({
      accion: 'sin_fecha',
      texto: 'pagar el 31 de febrero',
    });
  });

  it('listar y borrar', () => {
    expect(leer('¿Qué recordatorios tengo?')).toEqual({ accion: 'listar' });
    expect(leer('mis recordatorios')).toEqual({ accion: 'listar' });
    expect(leer('Borra el recordatorio de pagar la Tenencia')).toEqual({
      accion: 'borrar',
      texto: 'pagar la Tenencia',
    });
  });

  it('lo que no es un recordatorio se queda fuera', () => {
    for (const t of [
      'recuérdame cuánto gasté ayer',
      'gasté 50 en tacos',
      'recuérdame',
      'recuérdame mañana',
    ]) {
      expect(leer(t)).toBeNull();
    }
  });
});
