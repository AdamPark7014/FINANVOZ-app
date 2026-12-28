import type { PlainDate } from '@cartera/core';
import { mesLargo, type RitmoMes } from '../../servicios';
import { partes } from '@cartera/core';
import { cifraEnPalabras, formatearCentavos } from '../../ui';

export const ETIQUETA_RITMO = 'Lo que llevas gastado, día por día';
export const PISTA_RITMO = 'Desliza hacia arriba o abajo para cambiar de día';

/** «7 de diciembre». */
export function fechaLarga(fecha: PlainDate): string {
  return `${partes(fecha).dia} de ${mesLargo(fecha)}`;
}

export interface Lectura {
  readonly texto: string;
  readonly cifra?: string;
  readonly hablado: string;
}

/** Qué dice la gráfica en el día elegido (`null` = hoy). */
export function lecturaRitmo(r: RitmoMes, elegido: number | null): Lectura {
  const i = elegido ?? r.indiceHoy;
  const dia = i + 1;
  const actual = r.actual[i];
  if (elegido === null || i === r.indiceHoy) {
    if (r.diferencia === null) {
      const total = actual ?? 0;
      return {
        texto: 'Toca un día para ver cuánto llevabas.',
        hablado: `Hoy llevas ${cifraEnPalabras(total)}`,
      };
    }
    if (r.diferencia === 0) {
      const texto = `Vas igual que en ${r.mesAnterior} a estas alturas.`;
      return { texto, hablado: texto };
    }
    const mas = r.diferencia > 0;
    const monto = Math.abs(r.diferencia);
    return {
      texto: `Llevas ${mas ? 'más' : 'menos'} que en ${r.mesAnterior} a estas alturas:`,
      cifra: formatearCentavos(monto),
      hablado: `Llevas ${cifraEnPalabras(monto)} ${mas ? 'más' : 'menos'} que en ${r.mesAnterior} a estas alturas`,
    };
  }
  if (actual !== undefined) {
    return {
      texto: `El ${dia} de ${r.mes} llevabas`,
      cifra: formatearCentavos(actual),
      hablado: `El ${dia} de ${r.mes} llevabas ${cifraEnPalabras(actual)}`,
    };
  }
  const antes = r.anterior?.[Math.min(i, r.anterior.length - 1)];
  if (antes !== undefined) {
    return {
      texto: `El ${dia} de ${r.mesAnterior} llevabas`,
      cifra: formatearCentavos(antes),
      hablado: `El ${dia} de ${r.mesAnterior} llevabas ${cifraEnPalabras(antes)}`,
    };
  }
  const texto = 'Ese día todavía no llega.';
  return { texto, hablado: texto };
}
