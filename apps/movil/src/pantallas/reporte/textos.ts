import { conDia, partes, sumarMeses, type PlainDate } from '@cartera/core';
import { rangoPeriodo, type RenglonReporte, type Reporte } from '../../reportes/datos';
import { formatearCentavos } from '../../ui';

/** Redacción del reporte de un periodo (`02 §14`). */
export const TITULO = 'Reporte';
export const APOYO_ANALISIS = 'Un periodo completo, para guardar o compartir';
export const TITULO_FILA = 'Hacer un reporte';
export const ETIQUETA_PERIODO = 'Periodo';
export const SECCION_CATEGORIAS = 'En qué se te fue';
export const VACIO = 'No hay movimientos en este periodo.';
export const SIN_GASTOS = 'No hubo gastos en este periodo.';
export const BTN_PDF = 'Compartir en PDF';
export const BTN_EXCEL = 'Compartir en Excel';
export const NOTA_COMPARTIR = 'El archivo se arma en tu teléfono y tú eliges a dónde va.';
export const ERROR_COMPARTIR = 'No pude armar el archivo. Inténtalo otra vez.';

export const PERIODOS = [
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: 'pasado', etiqueta: 'Mes pasado' },
  { valor: 'tres', etiqueta: '3 meses' },
  { valor: 'anio', etiqueta: 'Este año' },
] as const;
export type Periodo = (typeof PERIODOS)[number]['valor'];

/** Del periodo elegido a sus fechas; los que siguen abiertos llegan hasta hoy. */
export function fechasDe(p: Periodo, hoy: PlainDate): { desde: PlainDate; hasta: PlainDate } {
  const primero = (f: PlainDate) => conDia(partes(f).anio, partes(f).mes, 1);
  switch (p) {
    case 'mes':
      return { desde: primero(hoy), hasta: hoy };
    case 'pasado': {
      const antes = partes(sumarMeses(primero(hoy), -1));
      return { desde: conDia(antes.anio, antes.mes, 1), hasta: conDia(antes.anio, antes.mes, 31) };
    }
    case 'tres':
      return { desde: sumarMeses(primero(hoy), -2), hasta: hoy };
    case 'anio':
      return { desde: conDia(partes(hoy).anio, 1, 1), hasta: hoy };
  }
}

/** La frase de la placa; las partes impares son cifras. */
export function partesReporte(r: Reporte): string[] {
  if (r.movimientos.length === 0) return [VACIO];
  const gastos = formatearCentavos(r.gastos, 'pesos');
  if (r.ingresos === 0) return ['Gastaste ', gastos, '. No hay ingresos registrados.'];
  const cifras = ['Te entraron ', formatearCentavos(r.ingresos, 'pesos'), ' y gastaste ', gastos];
  if (r.resultado === 0) return [...cifras, '.'];
  const diferencia = formatearCentavos(Math.abs(r.resultado), 'pesos');
  return r.resultado > 0
    ? [...cifras, '. Te quedaron ', diferencia, '.']
    : [...cifras, ': ', diferencia, ' más de lo que entró.'];
}

/** Contra qué se compara cada categoría; si antes no hubo gastos, no hay comparación. */
export function notaAntes(r: Reporte): string {
  const rango = rangoPeriodo(r.anterior);
  return r.anterior.gastos === 0
    ? 'No hay gastos de los días anteriores para comparar.'
    : `«Antes» son los mismos días hacia atrás: ${rango.charAt(0).toLowerCase()}${rango.slice(1)}.`;
}

/** Contra el periodo anterior del mismo largo. */
export function textoCambio(c: RenglonReporte): string {
  if (c.cambio === 0) return 'Igual que antes';
  if (c.cambio === c.monto) return 'Antes no gastaste en esto';
  return `${formatearCentavos(Math.abs(c.cambio), 'pesos')} ${c.cambio > 0 ? 'más' : 'menos'} que antes`;
}
