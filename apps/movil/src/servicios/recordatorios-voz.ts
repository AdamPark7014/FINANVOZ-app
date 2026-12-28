import { ErrorDominio } from '@cartera/core';
import { leerRecordar } from '@cartera/nlu';
import { vigilar } from './acciones';
import { enTransaccion, type Contexto } from './contexto';
import { etiquetaFecha, mesLargo } from './formato';
import { mensajeError } from './mensajes-error';
import type { ResultadoPlan } from './planear-voz';
import { cambiarEstadoRecordatorio, crearRecordatorio, listarRecordatorios } from './recordatorios';
import type { OrigenDictado } from './registrar';

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string, deshacer: string | null = null): Respuesta => ({
  resultado: 'plan',
  texto,
  deshacer,
});
const plano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();

/** Recordatorios por voz (`06 §9.11`). `null` si la frase no es de esto. */
export function recordarPorVoz(ctx: Contexto, texto: string, origen: OrigenDictado): Respuesta | null {
  const l = leerRecordar(texto, ctx.reloj.hoy());
  if (!l) return null;
  try {
    if (l.accion === 'sin_fecha') {
      return decir(`¿Qué día te lo recuerdo? Dime, por ejemplo: «recuérdame el 15 ${l.texto}».`);
    }
    const vivos = listarRecordatorios(ctx);
    if (l.accion === 'listar') {
      if (vivos.length === 0) return decir('No tienes recordatorios.');
      const lista = vivos.map(
        (r) => `${r.cuando}: ${r.texto}${r.estado === 'pausada' ? ' (en pausa)' : ''}.`,
      );
      return decir(lista.join(' '));
    }
    if (l.accion === 'borrar') {
      const coinciden = vivos.filter((r) => plano(r.texto).includes(plano(l.texto)));
      const [uno] = coinciden;
      if (!uno) return decir(`No encontré un recordatorio de «${l.texto}».`);
      if (coinciden.length > 1) {
        return decir(
          `Tienes ${coinciden.length} parecidos: ${coinciden.map((r) => r.texto).join('; ')}. ¿Cuál borro?`,
        );
      }
      return enTransaccion(ctx, () =>
        vigilar(
          ctx,
          'recordar',
          decir(
            `Borré el recordatorio: ${uno.texto}.`,
            cambiarEstadoRecordatorio(ctx, uno.id, 'borrada').deshacer,
          ),
          origen,
        ),
      );
    }
    return enTransaccion(ctx, () => {
      const { recordatorio: r, deshacer } = crearRecordatorio(ctx, l);
      const primera = `${etiquetaFecha(r.proxima)} de ${mesLargo(r.proxima)}`;
      const cuando =
        r.regla.tipo === 'unica' ? `el ${primera}` : `${r.cuando.toLowerCase()}, desde el ${primera}`;
      return vigilar(
        ctx,
        'recordar',
        decir(
          `Te recuerdo ${cuando}: ${r.texto}. Necesito que tengas encendidas las notificaciones.`,
          deshacer,
        ),
        origen,
      );
    });
  } catch (e) {
    if (e instanceof ErrorDominio) return decir(mensajeError(e));
    throw e;
  }
}
