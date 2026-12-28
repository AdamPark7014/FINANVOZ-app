import { sumarDias, type PlainDate } from '@cartera/core';
import {
  DIAS_PLANEACION,
  fueraDeSilencio,
  HORA_AVISOS_POR_OMISION,
  HORARIO_SILENCIOSO_POR_OMISION,
  type HoraDelDia,
  type HorarioSilencioso,
} from './planificar';
import type { NotificacionLocal } from './puerto';
import { ordenDeSalida, yaPaso } from './tandas';

/**
 * Avisos locales de los recordatorios que pidió la persona (`02 §13`): el día que toca, a la hora de sus avisos y
 * fuera del horario silencioso. El texto es el suyo, porque sin él no sirve; si trae números puede ser un monto o una
 * cuenta y no se enseña con el teléfono bloqueado. Planeación pura.
 */

/** Prefijo propio: las otras sincronizaciones no lo tocan. */
export const PREFIJO_AVISO_RECORDATORIO = 'recordatorio:';
export const TITULO_AVISO_RECORDATORIO = 'Me pediste recordarte';
export const CUERPO_AVISO_RECORDATORIO = 'Tienes un recordatorio para hoy. Pregúntame «mis recordatorios».';

export interface RecordatorioParaAviso {
  readonly id: string;
  readonly texto: string;
  /** Los próximos días que toca, de hoy en adelante. */
  readonly fechas: readonly PlainDate[];
}

export interface EntradaAvisosRecordatorios {
  readonly hoy: PlainDate;
  readonly horaActual: HoraDelDia;
  readonly recordatorios: readonly RecordatorioParaAviso[];
  readonly silencio?: HorarioSilencioso;
  readonly horaPreferida?: HoraDelDia;
}

export function planificarAvisosRecordatorios(e: EntradaAvisosRecordatorios): NotificacionLocal[] {
  const silencio = e.silencio ?? HORARIO_SILENCIOSO_POR_OMISION;
  const hora = e.horaPreferida ?? HORA_AVISOS_POR_OMISION;
  const hasta = sumarDias(e.hoy, DIAS_PLANEACION);
  return e.recordatorios
    .flatMap((r) =>
      r.fechas.flatMap((fecha) => {
        const m = fueraDeSilencio(fecha, hora, silencio);
        if (m.fecha > hasta || yaPaso(m.fecha, m.hora, e.hoy, e.horaActual)) return [];
        return [
          {
            id: `${PREFIJO_AVISO_RECORDATORIO}${r.id}:${fecha}`,
            ...m,
            titulo: TITULO_AVISO_RECORDATORIO,
            cuerpo: /\d/.test(r.texto) ? CUERPO_AVISO_RECORDATORIO : r.texto,
          },
        ];
      }),
    )
    .sort(ordenDeSalida);
}
