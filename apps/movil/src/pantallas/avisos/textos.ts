/** Copy de la invitación a avisos: de tarjetas en Hoy (`02 §1`, `02 §14`) y en Gastos compartidos (tuteo). */

import { etiquetaHablada } from '../../ui/formato';

export const TITULO_INVITACION_AVISOS = '¿Te aviso antes de que venzan tus tarjetas?';
export const CUERPO_INVITACION_AVISOS =
  'Te aviso el día de corte y 3 días antes del límite de pago, con lo que tienes que pagar para no generar intereses. Los avisos se quedan en tu teléfono.';
export const TITULO_INVITACION_COMPARTIDO = '¿Te aviso cuando haya algo nuevo?';
export const CUERPO_INVITACION_COMPARTIDO =
  'Te aviso si la otra persona agrega o cambia un gasto. El aviso no dice montos ni nombres.';
export const BTN_INVITACION_AVISOS_SI = 'Sí, avísame';
export const BTN_INVITACION_AVISOS_NO = 'Ahora no';

/** TalkBack: invitación en Hoy antes del diálogo del sistema (`02 §1`, `02 §15`). */
export const PISTA_INVITACION_AVISOS_SI = 'Pide permiso para mandarte avisos en este teléfono';
export const PISTA_INVITACION_AVISOS_NO =
  'Cierra la invitación; puedes activar avisos después en Ajustes › Avisos';

export function etiquetaAccesibleInvitacionAvisos(
  titulo = TITULO_INVITACION_AVISOS,
  cuerpo = CUERPO_INVITACION_AVISOS,
): string {
  const texto = `${titulo} ${cuerpo}`.replace('3 días', 'tres días');
  return etiquetaHablada(texto);
}
