/** Redacción del buscador (`02 §14`): tuteo, sin tecnicismos. */
export const ETIQUETA_BUSCAR = 'Buscar';
export const PISTA_BUSCAR = 'Busca en tus movimientos, cuentas, personas, metas y ajustes';
export const FRASE_BUSCAR = ['Encuentra ', 'lo que sea', '.'] as const;
export const ETIQUETA_CAMPO = 'Buscar en Finanvoz';
export const EJEMPLO_CAMPO = 'tacos, Nu, Ana o respaldo';
export const ETIQUETA_BORRAR = 'Borrar lo escrito';
export const TITULO_IR = 'Ir a';
export const TITULO_DINERO = 'Tu dinero';
export const TITULO_PERSONAS = 'Personas';
export const TITULO_PLAN = 'Tu plan';
export const TITULO_MOVIMIENTOS = 'Movimientos';
export const NOTA_LIMITE = 'Estos son los más recientes. Escribe algo más para afinar.';
export const AYUDA_VACIO =
  'Prueba con otra palabra: el nombre del lugar, de la cuenta o el monto sin centavos.';

export function textoSinResultados(buscado: string): string {
  return `No encontré «${buscado}».`;
}

/** Lo que anuncia el lector al terminar de buscar. */
export function textoCuantos(n: number, buscado: string): string {
  if (n === 0) return `${textoSinResultados(buscado)} ${AYUDA_VACIO}`;
  return n === 1 ? '1 resultado.' : `${n} resultados.`;
}
