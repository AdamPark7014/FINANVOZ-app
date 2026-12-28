import { beforeEach, describe, expect, it } from 'vitest';
import { esquema } from '@cartera/datos';
import { puertoEnMemoria } from '../avisos/puerto';
import { CUERPO_AVISO_RECORDATORIO } from '../avisos/recordatorios';
import { aceptarConsentimiento } from '../privacidad/consentimiento';
import { crearApartado, crearReglaIngreso } from './apartados';
import { sincronizarAvisosOcurrencias } from './avisos-ocurrencias';
import { deshacer } from './deshacer';
import { agregarEfectivo } from './onboarding';
import {
  cambiarEstadoAutomatizacion,
  crearRecordatorio,
  listarAutomatizaciones,
  listarRecordatorios,
  MAX_RECORDATORIOS,
} from './recordatorios';
import { recordarPorVoz } from './recordatorios-voz';
import { registrarTextoLocal } from './registrar';
import { abrirPrueba, type Prueba } from './__pruebas__/base';

let p: Prueba;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  agregarEfectivo(p.ctx, 100_000);
});
const voz = (t: string) => recordarPorVoz(p.ctx, t, 'voz');
const avisos = async (hora = '10:00') => {
  const puerto = puertoEnMemoria();
  await sincronizarAvisosOcurrencias(p.ctx, puerto, hora);
  return puerto.lista().filter((a) => a.id.startsWith('recordatorio:'));
};

describe('recordatorios', () => {
  it('por voz: crea, deja el aviso programado y se deshace', async () => {
    const frase = 'recuérdame el 15 pagar el seguro';
    expect(registrarTextoLocal(p.ctx, frase, 'voz')).toBeNull();
    const r = voz(frase);
    expect(r?.texto).toBe(
      'Te recuerdo el jue 15 de octubre: pagar el seguro. Necesito que tengas encendidas las notificaciones.',
    );
    expect(await avisos()).toMatchObject([{ fecha: '2026-10-15', cuerpo: 'pagar el seguro' }]);
    deshacer(p.ctx, r?.deshacer as string);
    expect(listarRecordatorios(p.ctx)).toEqual([]);
    expect(await avisos()).toEqual([]);
  });

  it('el que se repite dice cada cuándo y programa las dos próximas veces', async () => {
    expect(voz('recuérdame cada mes el 5 revisar mis tarjetas')?.texto).toContain(
      'Te recuerdo cada mes, el día 5, desde el jue 5 de noviembre: revisar mis tarjetas.',
    );
    expect((await avisos()).map((a) => a.fecha)).toEqual(['2026-11-05', '2026-12-05']);
  });

  it('un texto con números no se enseña en el aviso, y la bitácora no guarda el texto', async () => {
    voz('recuérdame mañana pagarle 500 a Juan');
    expect(await avisos()).toMatchObject([{ cuerpo: CUERPO_AVISO_RECORDATORIO }]);
    expect(JSON.stringify(p.ctx.db.select().from(esquema.auditoria).all())).not.toMatch(/Juan|500/);
  });

  it('una sola vez deja de salir cuando pasa; uno lejano no se pierde', async () => {
    voz('recuérdame mañana llamar al banco');
    voz('recuérdame el 1 de septiembre renovar el seguro');
    p.reloj.fijar('2026-10-13');
    expect(listarRecordatorios(p.ctx).map((r) => r.proxima)).toEqual(['2027-09-01']);
    expect(await avisos()).toEqual([]);
    p.reloj.fijar('2027-08-20');
    expect(await avisos()).toHaveLength(1);
  });

  it('pide el día, no acepta hoy, repetidos ni más de 20', () => {
    expect(voz('recuérdame pagar el seguro')?.texto).toContain('¿Qué día te lo recuerdo?');
    expect(voz('recuérdame hoy pagar el seguro')?.texto).toBe(
      'Puedo recordártelo desde mañana. Dime otro día.',
    );
    voz('recuérdame mañana pagar el seguro');
    expect(voz('recuérdame mañana Pagar el seguro')?.texto).toBe('Ya tienes ese recordatorio.');
    for (let i = 1; i < MAX_RECORDATORIOS; i++) voz(`recuérdame mañana cosa ${'x'.repeat(i)}`);
    expect(voz('recuérdame mañana otra')?.texto).toContain('Ya tienes 20 recordatorios.');
    expect(listarRecordatorios(p.ctx)).toHaveLength(MAX_RECORDATORIOS);
  });

  it('lista y borra por voz; si hay dos parecidos pregunta cuál', () => {
    expect(voz('mis recordatorios')?.texto).toBe('No tienes recordatorios.');
    voz('recuérdame cada lunes pagar la tenencia');
    voz('recuérdame mañana pagar la luz');
    expect(voz('mis recordatorios')?.texto).toBe(
      'Cada lunes: pagar la tenencia. El lun 12 de octubre: pagar la luz.',
    );
    expect(voz('borra el recordatorio de pagar')).toMatchObject({ deshacer: null });
    expect(voz('borra el recordatorio de la Tenencia')?.texto).toBe(
      'Borré el recordatorio: pagar la tenencia.',
    );
    expect(listarRecordatorios(p.ctx)).toHaveLength(1);
  });
});

describe('lista de automatizaciones', () => {
  it('junta reglas de ingreso y recordatorios; pausar apaga el aviso y se deshace', async () => {
    const { apartadoId } = crearApartado(p.ctx, { nombre: 'Viaje', tipo: 'meta', meta: 500_000 });
    crearReglaIngreso(p.ctx, { apartadoId, accion: { tipo: 'porcentaje', bp: 2_000 } });
    crearRecordatorio(p.ctx, { texto: 'revisar gastos', regla: { tipo: 'semanal', dia_semana: 5 } });
    const lista = listarAutomatizaciones(p.ctx);
    expect(lista.map((a) => [a.tipo, a.frase, a.proxima])).toEqual([
      ['regla_ingreso', 'Cada que te paguen, aparto el 20 % para Viaje.', null],
      ['recordatorio', 'Cada viernes, te recuerdo: revisar gastos.', '2026-10-16'],
    ]);
    for (const a of lista) {
      const r = cambiarEstadoAutomatizacion(p.ctx, a, 'pausada');
      expect(listarAutomatizaciones(p.ctx).find((x) => x.id === a.id)?.estado).toBe('pausada');
      if (a.tipo === 'recordatorio') expect(await avisos()).toEqual([]);
      deshacer(p.ctx, r.deshacer);
      expect(listarAutomatizaciones(p.ctx).find((x) => x.id === a.id)?.estado).toBe('activa');
    }
  });
});
