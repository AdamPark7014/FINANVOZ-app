import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ErrorDominio,
  estadoPresupuesto,
  periodoPresupuesto,
  type Centavos,
  type EstadoPresupuesto,
  type PeriodoPresupuesto,
  type PlainDate,
} from '@cartera/core';
import { CATEGORIAS_GASTO_FIJO, CATEGORIAS_GASTO_VARIABLE, esquema } from '@cartera/datos';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { apartar } from './apartados';
import { categoriaDe, gasto, type Consulta } from './consultas';
import { enTransaccion, type Contexto } from './contexto';

const { ajustePresupuesto, presupuesto } = esquema;

/** Presupuestos (E19): un límite por categoría y periodo. No reservan dinero ni cambian el libre. */

export const GRUPOS_PRESUPUESTO = ['comida', 'movilidad', 'casa'] as const;
export const TODO_EL_GASTO = 'todo';
const CATEGORIAS: ReadonlySet<string> = new Set([
  TODO_EL_GASTO,
  ...GRUPOS_PRESUPUESTO,
  ...CATEGORIAS_GASTO_VARIABLE,
  ...CATEGORIAS_GASTO_FIJO,
]);

const NuevoPresupuesto = z.strictObject({
  categoria: z.string().refine((c) => CATEGORIAS.has(c), 'categoría inválida'),
  periodo: z.enum(['semanal', 'quincenal', 'mensual']),
  limite: z.int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export type NuevoPresupuesto = z.infer<typeof NuevoPresupuesto>;

type Fila = typeof presupuesto.$inferSelect;

function resolver(ctx: Contexto, categoria: string): { slugs: readonly string[] | null; nombre: string } {
  if (categoria === TODO_EL_GASTO) return { slugs: null, nombre: 'todo tu gasto' };
  return categoriaDe(ctx, categoria as Consulta['categoria']) ?? { slugs: null, nombre: 'todo tu gasto' };
}

function exigirPresupuesto(ctx: Contexto, id: string): Fila {
  const f = ctx.db.select().from(presupuesto).where(eq(presupuesto.id, id)).get();
  if (!f || f.activo !== 1) throw new ErrorDominio('presupuesto_inexistente', 'ese presupuesto ya no existe');
  return f;
}

export interface PresupuestoVista {
  readonly id: string;
  readonly categoria: string;
  /** «comida», «gasolina», «todo tu gasto». */
  readonly nombre: string;
  /** Categorías que cuenta; `null` = todas. */
  readonly categorias: readonly string[] | null;
  readonly periodo: PeriodoPresupuesto;
  readonly desde: PlainDate;
  readonly hasta: PlainDate;
  readonly limite: Centavos;
  /** Lo que se le sumó o quitó solo en este periodo. */
  readonly ajustes: Centavos;
  readonly tope: Centavos;
  readonly gastado: Centavos;
  /** Negativo = lo que te pasaste. */
  readonly restante: Centavos;
  readonly porcentaje: number;
  readonly diasRestantes: number;
  readonly porDia: Centavos;
  /** Cómo cerraría el periodo a este paso. */
  readonly proyeccion: Centavos;
  readonly estado: EstadoPresupuesto;
}

function aVista(ctx: Contexto, f: Fila): PresupuestoVista {
  const hoy = ctx.reloj.hoy();
  const { desde, hasta } = periodoPresupuesto(f.periodo, hoy);
  const { slugs, nombre } = resolver(ctx, f.categoria);
  const ajustes = ctx.db
    .select({ monto: ajustePresupuesto.monto })
    .from(ajustePresupuesto)
    .where(and(eq(ajustePresupuesto.presupuestoId, f.id), eq(ajustePresupuesto.desde, desde)))
    .all()
    .reduce((s, a) => s + a.monto, 0);
  const r = estadoPresupuesto({
    limite: f.limite,
    ajustes,
    gastado: gasto(ctx, desde, hoy, slugs).total,
    desde,
    hasta,
    hoy,
  });
  return {
    id: f.id,
    categoria: f.categoria,
    nombre,
    categorias: slugs,
    periodo: f.periodo,
    desde,
    hasta,
    limite: f.limite,
    ajustes,
    tope: r.tope,
    gastado: r.gastado,
    restante: r.restante,
    porcentaje: r.porcentaje,
    diasRestantes: r.dias_restantes,
    porDia: r.por_dia,
    proyeccion: r.proyeccion,
    estado: r.estado,
  };
}

const URGENCIA: Readonly<Record<EstadoPresupuesto, number>> = {
  excedido: 0,
  por_agotarse: 1,
  va_rapido: 2,
  bien: 3,
};

/** Presupuestos activos: primero los que necesitan atención. */
export function listarPresupuestos(ctx: Contexto): PresupuestoVista[] {
  return ctx.db
    .select()
    .from(presupuesto)
    .where(eq(presupuesto.activo, 1))
    .orderBy(asc(presupuesto.creadoEn), asc(presupuesto.id))
    .all()
    .map((f) => aVista(ctx, f))
    .sort((a, b) => URGENCIA[a.estado] - URGENCIA[b.estado]);
}

export function obtenerPresupuesto(ctx: Contexto, id: string): PresupuestoVista {
  return aVista(ctx, exigirPresupuesto(ctx, id));
}

/** El presupuesto activo de esa categoría o grupo, si hay. */
export function presupuestoDe(ctx: Contexto, categoria: string): PresupuestoVista | null {
  const f = ctx.db
    .select()
    .from(presupuesto)
    .where(and(eq(presupuesto.categoria, categoria), eq(presupuesto.activo, 1)))
    .get();
  return f ? aVista(ctx, f) : null;
}

/** Fija el presupuesto de una categoría; si ya había uno, lo reemplaza. */
export function fijarPresupuesto(
  ctx: Contexto,
  datos: NuevoPresupuesto,
): { presupuesto: PresupuestoVista; reemplazo: boolean; deshacer: string } {
  exigirConsentimiento(ctx);
  const r = NuevoPresupuesto.safeParse(datos);
  if (!r.success) throw new ErrorDominio('presupuesto_invalido', 'revisa los datos del presupuesto');
  return enTransaccion(ctx, () => {
    const anterior = presupuestoDe(ctx, r.data.categoria);
    if (anterior) activar(ctx, anterior.id, false);
    const id = ctx.generarId();
    ctx.db
      .insert(presupuesto)
      .values({ id, ...r.data, creadoEn: ctx.reloj.ahora() })
      .run();
    return {
      presupuesto: obtenerPresupuesto(ctx, id),
      reemplazo: anterior !== null,
      deshacer: `u:${id}:${anterior?.id ?? ''}`,
    };
  });
}

function activar(ctx: Contexto, id: string, activo: boolean): void {
  ctx.db
    .update(presupuesto)
    .set({ activo: activo ? 1 : 0 })
    .where(eq(presupuesto.id, id))
    .run();
}

export function quitarPresupuesto(ctx: Contexto, id: string): { deshacer: string } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    exigirPresupuesto(ctx, id);
    activar(ctx, id, false);
    return { deshacer: `u::${id}` };
  });
}

/** Quita el nuevo (si hay) y regresa el anterior (si hay y nadie ocupó su lugar). */
export function deshacerPresupuesto(ctx: Contexto, nuevo: string, anterior: string): void {
  if (nuevo !== '') activar(ctx, nuevo, false);
  if (anterior === '') return;
  const f = ctx.db.select().from(presupuesto).where(eq(presupuesto.id, anterior)).get();
  if (f && !presupuestoDe(ctx, f.categoria)) activar(ctx, anterior, true);
}

/** Suma (+) o quita (−) a un presupuesto solo en el periodo actual. No se le puede quitar más de lo que queda. */
export function ajustarPresupuesto(
  ctx: Contexto,
  e: { presupuestoId: string; monto: Centavos },
):
  | { resultado: 'hecho'; presupuesto: PresupuestoVista; deshacer: string }
  | { resultado: 'no_alcanza'; maximo: Centavos } {
  exigirConsentimiento(ctx);
  if (!Number.isSafeInteger(e.monto) || e.monto === 0) {
    throw new ErrorDominio('monto_invalido', 'el monto no puede ser cero');
  }
  return enTransaccion(ctx, () => {
    const actual = obtenerPresupuesto(ctx, e.presupuestoId);
    if (e.monto < 0 && -e.monto > actual.restante) {
      return { resultado: 'no_alcanza', maximo: Math.max(0, actual.restante) };
    }
    const id = ctx.generarId();
    ctx.db
      .insert(ajustePresupuesto)
      .values({
        id,
        presupuestoId: e.presupuestoId,
        desde: actual.desde,
        monto: e.monto,
        creadoEn: ctx.reloj.ahora(),
        claveIdempotencia: `ajuste:${id}`,
      })
      .run();
    return {
      resultado: 'hecho',
      presupuesto: obtenerPresupuesto(ctx, e.presupuestoId),
      deshacer: `j:${id}`,
    };
  });
}

export function deshacerAjustePresupuesto(ctx: Contexto, ajusteId: string): void {
  const a = ctx.db.select().from(ajustePresupuesto).where(eq(ajustePresupuesto.id, ajusteId)).get();
  if (!a) throw new ErrorDominio('ajuste_inexistente', 'ese ajuste no existe');
  ctx.db
    .insert(ajustePresupuesto)
    .values({
      id: ctx.generarId(),
      presupuestoId: a.presupuestoId,
      desde: a.desde,
      monto: -a.monto,
      creadoEn: ctx.reloj.ahora(),
      claveIdempotencia: `revierte:${ajusteId}`,
      revierteA: ajusteId,
    })
    .onConflictDoNothing()
    .run();
}

export type ResultadoPasar =
  | {
      readonly resultado: 'hecho';
      readonly monto: Centavos;
      readonly presupuesto: PresupuestoVista;
      readonly apartado: string;
      readonly saldo: Centavos;
      readonly deshacer: string;
    }
  | {
      /** `presupuesto`: no le queda tanto; `libre`: no hay tanto dinero libre. No se escribió nada. */
      readonly resultado: 'no_alcanza';
      readonly por: 'presupuesto' | 'libre';
      readonly maximo: Centavos;
    };

/**
 * «Pasa 2 mil de entretenimiento a mi ahorro»: baja el presupuesto de este periodo y aparta lo mismo en la meta. Es
 * todo virtual, y o quedan las dos cosas o ninguna.
 */
export function pasarDePresupuestoAApartado(
  ctx: Contexto,
  e: { presupuestoId: string; apartadoId: string; monto: Centavos; origen?: 'manual' | 'voz' | 'texto' },
): ResultadoPasar {
  exigirConsentimiento(ctx);
  if (!Number.isSafeInteger(e.monto) || e.monto <= 0) {
    throw new ErrorDominio('monto_invalido', 'el monto debe ser mayor que cero');
  }
  return enTransaccion(ctx, () => {
    const { restante } = obtenerPresupuesto(ctx, e.presupuestoId);
    if (e.monto > restante) {
      return { resultado: 'no_alcanza', por: 'presupuesto', maximo: Math.max(0, restante) };
    }
    const a = apartar(ctx, {
      apartadoId: e.apartadoId,
      monto: e.monto,
      ...(e.origen ? { origen: e.origen } : {}),
    });
    if (a.resultado === 'no_alcanza') return { resultado: 'no_alcanza', por: 'libre', maximo: a.maximo };
    const p = ajustarPresupuesto(ctx, { presupuestoId: e.presupuestoId, monto: -e.monto });
    if (p.resultado === 'no_alcanza') {
      throw new ErrorDominio('presupuesto_cambio', 'el presupuesto cambió mientras se hacía');
    }
    return {
      resultado: 'hecho',
      monto: e.monto,
      presupuesto: p.presupuesto,
      apartado: a.nombre,
      saldo: a.saldo,
      deshacer: `${a.deshacer},${p.deshacer}`,
    };
  });
}
