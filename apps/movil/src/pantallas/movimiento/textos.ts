import type { Centavos } from '@cartera/core';
import { formatearCentavos } from '../../ui';

/** Redacción de lo que la persona le agrega a un movimiento (`02 §14`). */
export const BTN_NOTA = 'Nota y etiquetas';
export const BTN_REPARTIR = 'Repartir en categorías';
export const BTN_FOTO = 'Foto del ticket';
export const ETIQUETA_NOTA = 'Nota';
export const EJEMPLO_NOTA = 'Para la comida del sábado';
export const ETIQUETA_ETIQUETAS = 'Etiquetas';
export const ETIQUETA_NUEVA = 'Nueva etiqueta';
export const EJEMPLO_ETIQUETA = 'viaje a oaxaca';
export const AYUDA_ETIQUETA = 'Sirven para juntar gastos de distintas categorías.';
export const ETIQUETA_USADAS = 'Las que ya usas';
export const BTN_AGREGAR = 'Agregar';
export const BTN_GUARDAR = 'Guardar';
export const BTN_CANCELAR = 'Cancelar';
export const MENSAJE_ANOTADO = 'Listo, lo guardé.';

export const TITULO_REPARTIR = '¿En qué más se fue?';
export const textoRepartir = (total: Centavos, principal: string) =>
  `Fueron ${formatearCentavos(total)}. Saca la parte de otra categoría y lo demás se queda en ${principal}.`;
export const ETIQUETA_OTRA_CATEGORIA = 'Otra categoría';
export const etiquetaMontoParte = (nombre: string) => `¿Cuánto fue de ${nombre}?`;
export const errorParte = (maximo: Centavos) =>
  `Escribe un monto mayor que cero y menor que ${formatearCentavos(maximo)}.`;
export const BTN_GUARDAR_REPARTO = 'Guardar reparto';
export const mensajeRepartido = (n: number) =>
  n > 1 ? `Listo, lo repartí en ${n} categorías.` : 'Listo, volvió a una sola categoría.';

export const TITULO_CAMARA = 'Foto del ticket';
export const PERMISO_CAMARA =
  'Necesito la cámara para tomarle foto a tu ticket. La foto se guarda cifrada en este teléfono.';
export const BTN_PERMITIR_CAMARA = 'Permitir cámara';
export const CAMARA_BLOQUEADA =
  'La cámara está apagada para Finanvoz. Actívala en los ajustes de tu teléfono y vuelve.';
export const BTN_ABRIR_AJUSTES = 'Abrir Ajustes';
export const INSTRUCCION_CAMARA = 'Pon el ticket completo dentro del cuadro.';
export const BTN_TOMAR = 'Tomar foto';
export const TOMANDO = 'Guardando la foto…';
export const ERROR_CAMARA = 'No pude tomar la foto. Inténtalo otra vez.';
export const MENSAJE_FOTO = 'Guardé la foto del ticket.';
export const MENSAJE_FOTO_QUITADA = 'Quité la foto.';
export const BTN_QUITAR_FOTO = 'Quitar foto';
export const BTN_CERRAR = 'Cerrar';
export const etiquetaFoto = (n: number, de: number) =>
  de === 1 ? 'Foto del ticket' : `Foto ${n} de ${de} del ticket`;
export const PISTA_FOTO = 'La abre en grande';
