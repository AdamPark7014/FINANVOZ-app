import { formatearCentavos } from '../../ui';
import type { Centavos } from '@cartera/core';

/** Redacción de Automatizaciones (`02 §14`): tuteo, sin tecnicismos. */
export const TITULO = 'Automatizaciones';
export const BAJADA = 'Lo que hago por ti sin que lo pidas cada vez. Nunca muevo dinero de tu banco.';
export const TITULO_RECORDATORIOS = 'Recordatorios';
export const TITULO_REGLAS = 'Cuando te llega dinero';
export const VACIO_RECORDATORIOS =
  'No tienes recordatorios. Agrega uno aquí o dime: «recuérdame el 5 de cada mes pagar la luz».';
export const VACIO_REGLAS =
  'Puedo apartar dinero para una meta cada vez que te paguen. Dime, por ejemplo: «cada vez que cobre aparta 500 para el viaje».';
export const BTN_NUEVO = 'Nuevo recordatorio';
export const TITULO_NUEVO = 'Nuevo recordatorio';
export const ETIQUETA_TEXTO = '¿Qué te recuerdo?';
export const EJEMPLO_TEXTO = 'Pagar la luz';
export const ETIQUETA_CADA = '¿Cada cuándo?';
export const ETIQUETA_DIA_SEMANA = '¿Qué día?';
export const ETIQUETA_DIA_MES = '¿Qué día del mes?';
export const ETIQUETA_CUANDO = '¿Cuándo?';
export const AYUDA_DIA_MES = 'Del 1 al 31. Si el mes no tiene ese día, te aviso el último.';
export const BTN_GUARDAR = 'Guardar recordatorio';
export const BTN_CANCELAR = 'Cancelar';
export const BTN_PAUSAR = 'Pausar';
export const BTN_REANUDAR = 'Reanudar';
export const BTN_BORRAR = 'Borrar';
export const EN_PAUSA = 'En pausa';
export const ERROR_TEXTO = 'Escribe qué te recuerdo.';
export const ERROR_DIA = 'Escribe un día del 1 al 31.';
export const SIN_PERMISO =
  'Lo guardé, pero este teléfono no me deja avisarte. Lo verás en Inicio ese día. Para que suene, activa los avisos.';
export const BTN_ABRIR_AJUSTES = 'Abrir los ajustes del teléfono';
export const TITULO_HOY = 'Hoy te recuerdo';
export const PISTA_HOY = 'Abre tus automatizaciones';
export const APOYO_PLAN = 'Recordatorios y lo que aparto cuando te pagan';

export const OPCIONES_CADA = [
  { valor: 'una', etiqueta: 'Una vez' },
  { valor: 'semana', etiqueta: 'Cada semana' },
  { valor: 'mes', etiqueta: 'Cada mes' },
] as const;
export type Cada = (typeof OPCIONES_CADA)[number]['valor'];

export const OPCIONES_DIA_SEMANA = [
  { valor: '1', etiqueta: 'Lun', etiquetaAccesible: 'Lunes' },
  { valor: '2', etiqueta: 'Mar', etiquetaAccesible: 'Martes' },
  { valor: '3', etiqueta: 'Mié', etiquetaAccesible: 'Miércoles' },
  { valor: '4', etiqueta: 'Jue', etiquetaAccesible: 'Jueves' },
  { valor: '5', etiqueta: 'Vie', etiquetaAccesible: 'Viernes' },
  { valor: '6', etiqueta: 'Sáb', etiquetaAccesible: 'Sábado' },
  { valor: '7', etiqueta: 'Dom', etiquetaAccesible: 'Domingo' },
] as const;

export const OPCIONES_UNA_VEZ = [
  { valor: '1', etiqueta: 'Mañana' },
  { valor: '3', etiqueta: 'En 3 días' },
  { valor: '7', etiqueta: 'En una semana' },
  { valor: 'dia', etiqueta: 'Otro día' },
] as const;
export type UnaVez = (typeof OPCIONES_UNA_VEZ)[number]['valor'];

export const mensajeGuardado = (frase: string) => `Listo. ${frase}`;
export const mensajePausada = 'Quedó en pausa.';
export const mensajeReanudada = 'Ya está activa otra vez.';
export const mensajeBorrada = 'Lo borré.';

/** «La última vez aparté $500.» */
export function textoUltima(monto: Centavos, revertida: boolean): string {
  if (revertida) return 'Lo último que aparté regresó porque ese ingreso se corrigió.';
  return monto > 0
    ? `La última vez aparté ${formatearCentavos(monto)}.`
    : 'La última vez no alcanzó para apartar.';
}
