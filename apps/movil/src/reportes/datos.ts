import { and, count, eq, gte, lte, ne, sql } from 'drizzle-orm';
import { aDias, ErrorDominio, partes, sumarDias, type Centavos, type PlainDate } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { gasto } from '../servicios/consultas';
import type { Contexto } from '../servicios/contexto';
import { etiquetaDiaMes, mesLargo, pesos } from '../servicios/formato';
import { listarMovimientos, type MovimientoVista } from '../servicios/movimientos';

const { asiento, cuenta, transaccionVigente: tv } = esquema;

export interface RenglonReporte {
  /** Slug de la categoría: su ícono y su color. */
  readonly slug?: string | null;
  readonly nombre: string;
  readonly monto: Centavos;
  /** Contra el periodo anterior del mismo largo; positivo = gastaste más. */
  readonly cambio: Centavos;
}

/** Reporte de un periodo (`01 §30` del plan maestro): solo sumas del libro, sin nada estimado por la IA. */
export interface Reporte {
  readonly desde: PlainDate;
  readonly hasta: PlainDate;
  readonly ingresos: Centavos;
  readonly gastos: Centavos;
  /** Ingresos menos gastos. */
  readonly resultado: Centavos;
  readonly anterior: { readonly desde: PlainDate; readonly hasta: PlainDate; readonly gastos: Centavos };
  readonly categorias: readonly RenglonReporte[];
  /** Cuántos movimientos trae el periodo, sin leerlos. */
  readonly cuantos: number;
  /**
   * Vigentes, del más nuevo al más viejo; los anulados no salen. Se leen la primera vez que se piden (al armar el
   * archivo): en un año son miles y la pantalla solo enseña los totales.
   */
  readonly movimientos: readonly MovimientoVista[];
}

function ingresosEntre(ctx: Contexto, desde: PlainDate, hasta: PlainDate): Centavos {
  return ctx.db
    .select({ total: sql<number>`coalesce(sum(${asiento.monto}), 0)` })
    .from(asiento)
    .innerJoin(tv, eq(tv.id, asiento.transaccionId))
    .innerJoin(cuenta, eq(cuenta.id, asiento.cuentaId))
    .where(
      and(
        eq(cuenta.naturaleza, 'ingreso'),
        eq(cuenta.espacio, 'personal'),
        ne(tv.tipo, 'saldo_inicial'),
        gte(tv.fecha, desde),
        lte(tv.fecha, hasta),
      ),
    )
    .all()
    .reduce((s, f) => s - f.total, 0);
}

function contarEntre(ctx: Contexto, desde: PlainDate, hasta: PlainDate): number {
  const fila = ctx.db
    .select({ n: count() })
    .from(tv)
    .where(and(ne(tv.tipo, 'saldo_inicial'), gte(tv.fecha, desde), lte(tv.fecha, hasta)))
    .get();
  return fila?.n ?? 0;
}

export function obtenerReporte(ctx: Contexto, periodo: { desde: PlainDate; hasta: PlainDate }): Reporte {
  const { desde, hasta } = periodo;
  if (desde > hasta) throw new ErrorDominio('periodo_invalido', 'el periodo termina antes de empezar');
  const largo = aDias(hasta) - aDias(desde) + 1;
  const antes = { desde: sumarDias(desde, -largo), hasta: sumarDias(desde, -1) };
  const g = gasto(ctx, desde, hasta, null);
  const previo = gasto(ctx, antes.desde, antes.hasta, null);
  const montoPrevio = new Map(previo.porCategoria.map((c) => [c.slug, c.monto]));
  const ingresos = ingresosEntre(ctx, desde, hasta);
  let movimientos: readonly MovimientoVista[] | null = null;
  return {
    desde,
    hasta,
    ingresos,
    gastos: g.total,
    resultado: ingresos - g.total,
    anterior: { ...antes, gastos: previo.total },
    categorias: g.porCategoria.map((c) => ({
      slug: c.slug,
      nombre: c.nombre,
      monto: c.monto,
      cambio: c.monto - (montoPrevio.get(c.slug) ?? 0),
    })),
    cuantos: contarEntre(ctx, desde, hasta),
    get movimientos() {
      movimientos ??= listarMovimientos(ctx, { desde, hasta }).flatMap((d) => d.movimientos);
      return movimientos;
    },
  };
}

const conAnio = (f: PlainDate) => `${etiquetaDiaMes(f)} ${partes(f).anio}`;

/** «Octubre 2026» si empieza el día 1 y cabe en un mes; si no, «Del 3 oct 2026 al 9 oct 2026». */
export function tituloPeriodo(r: Pick<Reporte, 'desde' | 'hasta'>): string {
  if (r.desde.endsWith('-01') && r.desde.slice(0, 7) === r.hasta.slice(0, 7) && r.desde !== r.hasta) {
    const mes = mesLargo(r.desde);
    return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${partes(r.desde).anio}`;
  }
  return r.desde === r.hasta ? conAnio(r.desde) : `Del ${conAnio(r.desde)} al ${conAnio(r.hasta)}`;
}

export const rangoPeriodo = (r: Pick<Reporte, 'desde' | 'hasta'>): string =>
  `Del ${conAnio(r.desde)} al ${conAnio(r.hasta)}`;

/** Lo que dice el asistente al entregar el reporte. */
export function textoReporte(r: Reporte): string {
  if (r.cuantos === 0) return `${tituloPeriodo(r)}: no hay movimientos en ese periodo.`;
  const mayor = r.categorias[0];
  const partesTexto = [
    `${tituloPeriodo(r)}: entraron ${pesos(r.ingresos)} y gastaste ${pesos(r.gastos)}.`,
    ...(mayor ? [`Lo más grande fue ${mayor.nombre}, ${pesos(mayor.monto)}.`] : []),
  ];
  return partesTexto.join(' ');
}
