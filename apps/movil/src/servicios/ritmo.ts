import { partes, sumarDias, type Centavos, type PlainDate } from '@cartera/core';
import type { Contexto } from './contexto';
import { mesLargo } from './formato';
import { inicioUso } from './historial';
import { listarMovimientos, totalesDelMes } from './movimientos';

/** Cómo va el gasto del mes contra el mes pasado, día por día (la gráfica de Análisis). */
export interface RitmoMes {
  /** «diciembre». */
  readonly mes: string;
  readonly mesAnterior: string;
  /** Primer día del mes en curso; el índice `i` es el día `i + 1`. */
  readonly desde: PlainDate;
  /** Días que dibuja la gráfica: los del mes más largo de los dos. */
  readonly dias: number;
  readonly indiceHoy: number;
  /** Lo que llevabas gastado al cierre de cada día, del 1 a hoy. El último es el `salieron` de `totalesDelMes`. */
  readonly actual: readonly Centavos[];
  /** Lo mismo del mes pasado; `null` si no lo llevabas completo aquí (comparar sería injusto). */
  readonly anterior: readonly Centavos[] | null;
  /** Lo de este mes menos lo que llevabas el mes pasado a este mismo día. */
  readonly diferencia: Centavos | null;
  readonly entraron: Centavos;
}

/** Acumula lo que salió cada día, sin I/O. */
export function acumular(porDia: ReadonlyMap<number, Centavos>, dias: number): Centavos[] {
  let suma = 0;
  return Array.from({ length: dias }, (_, i) => (suma += porDia.get(i + 1) ?? 0) as Centavos);
}

function salidasPorDia(ctx: Contexto, desde: PlainDate, hasta: PlainDate): Map<number, Centavos> {
  return new Map(listarMovimientos(ctx, { desde, hasta }).map((d) => [partes(d.fecha).dia, d.salieron]));
}

export function ritmoDelMes(ctx: Contexto): RitmoMes {
  const hoy = ctx.reloj.hoy();
  const { dia } = partes(hoy);
  const desde = sumarDias(hoy, 1 - dia);
  const finAnterior = sumarDias(desde, -1);
  const diasAnterior = partes(finAnterior).dia;
  const inicioAnterior = sumarDias(finAnterior, 1 - diasAnterior);
  const diasMes = partes(sumarDias(sumarDias(desde, 31), -partes(sumarDias(desde, 31)).dia)).dia;
  const actual = acumular(salidasPorDia(ctx, desde, hoy), dia);
  // `inicioUso` es el día siguiente al alta: quien empezó el día 1 cuenta el mes completo.
  const completo = inicioUso(ctx) <= sumarDias(inicioAnterior, 1);
  const previo = completo ? acumular(salidasPorDia(ctx, inicioAnterior, finAnterior), diasAnterior) : null;
  const anterior = previo && (previo.at(-1) ?? 0) > 0 ? previo : null;
  const mismoDia = anterior?.[Math.min(dia, diasAnterior) - 1];
  return {
    mes: mesLargo(hoy),
    mesAnterior: mesLargo(finAnterior),
    desde,
    dias: Math.max(diasMes, diasAnterior),
    indiceHoy: dia - 1,
    actual,
    anterior,
    diferencia: mismoDia === undefined ? null : (((actual.at(-1) ?? 0) - mismoDia) as Centavos),
    entraron: totalesDelMes(ctx).entraron,
  };
}
