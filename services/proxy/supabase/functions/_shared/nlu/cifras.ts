// Candado contra precios inventados (docs/06-NLU.md §3.1, «Nunca inventes un monto»): el modelo no puede registrar más
// montos que cifras dichas. No depende del prompt: si no cuadra, se pide de nuevo y, si insiste, no se registra nada.

const NUMERALES = new Set(
  (
    'dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho ' +
    'diecinueve veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa cien ciento doscientos trescientos ' +
    'cuatrocientos quinientos seiscientos setecientos ochocientos novecientos mil millon millones luca lucas kilo ' +
    'kilos peso varo baro medio doscientas trescientas cuatrocientas quinientas seiscientas setecientas ochocientas ' +
    'novecientas'
  ).split(' '),
);

/** Cota superior de las cifras que trae la frase: cada palabra numérica cuenta («mil quinientos» son dos). */
export function cifrasDichas(texto: string): number {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .split(/[^a-z0-9.,]+/)
    .filter((p) => /\d/.test(p) || NUMERALES.has(p) || /^veinti/.test(p)).length;
}

export const ERROR_MONTO_INVENTADO =
  'movimientos: hay un monto que el usuario no dijo; si a algo le falta su cifra, responde aclarar con motivo monto_faltante y no registres nada';

/**
 * `null` si cada monto registrado pudo salir de la frase. Con turno anterior no aplica: «otra igual» o «ya lo compré»
 * toman la cifra de lo que se dijo antes.
 */
export function montoInventado(texto: string, interpretacion: unknown, conAnterior: boolean): string | null {
  if (conAnterior || typeof interpretacion !== 'object' || interpretacion === null) return null;
  const { intencion, movimientos } = interpretacion as { intencion?: unknown; movimientos?: unknown };
  if (intencion !== 'registrar' || !Array.isArray(movimientos)) return null;
  return movimientos.length > cifrasDichas(texto) ? ERROR_MONTO_INVENTADO : null;
}
