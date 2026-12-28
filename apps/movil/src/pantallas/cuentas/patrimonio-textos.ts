import type { VistaPatrimonio } from '../../servicios';

export const BTN_DESGLOSE_PATRIMONIO = 'Ver de qué se compone';
export const PISTA_DESGLOSE_PATRIMONIO = 'Muestra cada cosa que tienes y que debes';
export const PISTA_OCULTAR_DESGLOSE_PATRIMONIO = 'Oculta el detalle';
export const AVISO_VALOR_VIEJO = 'Dijiste cuánto vale hace tiempo; conviene actualizarlo.';

/** Lo que queda juntando todo; la cifra va aparte. */
export function textoNeto(neto: number): { texto: string; falta: boolean } {
  return neto >= 0
    ? { texto: 'Juntando todo y pagando lo que debes, te quedan', falta: false }
    : { texto: 'Juntando todo, para pagar lo que debes te faltarían', falta: true };
}

/** «Sin ingresos te alcanza para unos 43 días.»; `null` mientras no se conoce el gasto. */
export function textoAutonomia(a: VistaPatrimonio['autonomia']): string | null {
  if (a.dias === null) return null;
  if (a.dias <= 0) return 'Hoy no tendrías con qué pasar un día sin ingresos.';
  const dias = a.dias === 1 ? '1 día' : `${a.dias} días`;
  return `Sin ingresos, lo que tienes te alcanza para ${a.suficiente ? 'unos ' : 'más o menos '}${dias}.`;
}

export function etiquetaBalanza(tienes: string, debes: string): string {
  return `De ${tienes} que tienes, debes ${debes}`;
}
