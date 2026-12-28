import { asc, eq, or } from 'drizzle-orm';
import { ErrorDominio } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { enTransaccion, type Contexto } from './contexto';
import { listarMovimientos, type FiltroMovimientos, type MovimientoVista } from './movimientos';

const { transaccion, notaMovimiento, etiquetaMovimiento } = esquema;

/** Notas y etiquetas de un movimiento (`04 §3.2`). Son de la persona: no cambian montos, categorías ni saldos. */
export const LARGO_NOTA = 500;
export const LARGO_ETIQUETA = 30;
export const MAX_ETIQUETAS = 10;

export interface Anotaciones {
  readonly nota: string | null;
  /** En minúsculas y por orden alfabético. */
  readonly etiquetas: readonly string[];
}

const RESTAURA = 'restaura:';

/** La primera versión del movimiento: de ahí cuelgan sus notas, aunque se corrija o se borre y se deshaga. */
export function raizDe(ctx: Contexto, transaccionId: string): string {
  const vistos = new Set<string>();
  let id = transaccionId;
  while (!vistos.has(id)) {
    vistos.add(id);
    const fila = ctx.db
      .select({ reemplazaA: transaccion.reemplazaA, clave: transaccion.claveIdempotencia })
      .from(transaccion)
      .where(eq(transaccion.id, id))
      .get();
    if (!fila) throw new ErrorDominio('transaccion_inexistente', 'no existe ese movimiento');
    const anterior =
      fila.reemplazaA ?? (fila.clave.startsWith(RESTAURA) ? fila.clave.slice(RESTAURA.length) : null);
    if (anterior === null) break;
    id = anterior;
  }
  return id;
}

function leer(ctx: Contexto, raizId: string): Anotaciones {
  const nota = ctx.db.select().from(notaMovimiento).where(eq(notaMovimiento.raizId, raizId)).get();
  const etiquetas = ctx.db
    .select()
    .from(etiquetaMovimiento)
    .where(eq(etiquetaMovimiento.raizId, raizId))
    .orderBy(asc(etiquetaMovimiento.etiqueta))
    .all();
  return { nota: nota?.nota ?? null, etiquetas: etiquetas.map((e) => e.etiqueta) };
}

function escribir(ctx: Contexto, raizId: string, a: Anotaciones): void {
  ctx.db.delete(notaMovimiento).where(eq(notaMovimiento.raizId, raizId)).run();
  ctx.db.delete(etiquetaMovimiento).where(eq(etiquetaMovimiento.raizId, raizId)).run();
  const ahora = ctx.reloj.ahora();
  if (a.nota !== null) {
    ctx.db.insert(notaMovimiento).values({ raizId, nota: a.nota, actualizadaEn: ahora }).run();
  }
  for (const etiqueta of a.etiquetas) {
    ctx.db.insert(etiquetaMovimiento).values({ raizId, etiqueta, creadaEn: ahora }).run();
  }
}

/** «  #Viaje  a Oaxaca » → «viaje a oaxaca». */
export function normalizarEtiqueta(texto: string): string {
  const limpia = texto
    .normalize('NFC')
    .replace(/^[\s#]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (limpia === '' || limpia.length > LARGO_ETIQUETA) {
    throw new ErrorDominio('etiqueta_invalida', `una etiqueta lleva de 1 a ${LARGO_ETIQUETA} letras`);
  }
  return limpia;
}

export function anotacionesDe(ctx: Contexto, transaccionId: string): Anotaciones {
  return leer(ctx, raizDe(ctx, transaccionId));
}

export interface CambioAnotaciones {
  readonly anotaciones: Anotaciones;
  /** Token para `deshacer`: deja la nota y las etiquetas como estaban. */
  readonly deshacer: string;
}

/** Cambia la nota (`null` o vacía la quita) y las etiquetas; lo que no se manda se queda igual. */
export function anotarMovimiento(
  ctx: Contexto,
  transaccionId: string,
  cambios: { readonly nota?: string | null; readonly etiquetas?: readonly string[] },
): CambioAnotaciones {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const raizId = raizDe(ctx, transaccionId);
    const antes = leer(ctx, raizId);
    const nota = cambios.nota === undefined ? antes.nota : cambios.nota?.trim() || null;
    if (nota !== null && nota.length > LARGO_NOTA) {
      throw new ErrorDominio('nota_larga', `una nota lleva hasta ${LARGO_NOTA} letras`);
    }
    const etiquetas = cambios.etiquetas
      ? [...new Set(cambios.etiquetas.map(normalizarEtiqueta))]
      : antes.etiquetas;
    if (etiquetas.length > MAX_ETIQUETAS) {
      throw new ErrorDominio('demasiadas_etiquetas', `hasta ${MAX_ETIQUETAS} por movimiento`);
    }
    escribir(ctx, raizId, { nota, etiquetas });
    // El estado anterior viaja en el token, que solo vive en memoria: una nota borrada no queda guardada en otra parte.
    return {
      anotaciones: leer(ctx, raizId),
      deshacer: `o:${raizId}:${encodeURIComponent(JSON.stringify(antes))}`,
    };
  });
}

/** "Deshacer" (`o:<raíz>:<estado anterior>`). */
export function deshacerAnotacion(ctx: Contexto, raizId: string, anterior: string): void {
  escribir(ctx, raizId, JSON.parse(decodeURIComponent(anterior)) as Anotaciones);
}

export interface EtiquetaUsada {
  readonly etiqueta: string;
  readonly movimientos: number;
}

/** Etiquetas en uso, de la más usada a la menos; cuenta solo movimientos vigentes. */
export function listarEtiquetas(ctx: Contexto): EtiquetaUsada[] {
  const cuenta = new Map<string, number>();
  for (const { etiquetas } of vigentesConEtiqueta(ctx, {})) {
    for (const e of etiquetas) cuenta.set(e, (cuenta.get(e) ?? 0) + 1);
  }
  return [...cuenta]
    .map(([etiqueta, movimientos]) => ({ etiqueta, movimientos }))
    .sort((a, b) => b.movimientos - a.movimientos || a.etiqueta.localeCompare(b.etiqueta, 'es'));
}

/** La última versión de un movimiento, esté vigente o borrada. */
function versionActual(ctx: Contexto, raizId: string): string {
  const vistos = new Set<string>();
  let id = raizId;
  while (!vistos.has(id)) {
    vistos.add(id);
    const siguiente = ctx.db
      .select({ id: transaccion.id })
      .from(transaccion)
      .where(or(eq(transaccion.reemplazaA, id), eq(transaccion.claveIdempotencia, RESTAURA + id)))
      .get();
    if (!siguiente) break;
    id = siguiente.id;
  }
  return id;
}

/** Se parte de lo etiquetado, que es poco, y no de todo el libro. */
function vigentesConEtiqueta(ctx: Contexto, filtro: FiltroMovimientos) {
  const raices = ctx.db.selectDistinct({ id: etiquetaMovimiento.raizId }).from(etiquetaMovimiento).all();
  if (raices.length === 0) return [];
  const etiquetas = new Map(raices.map((r) => [versionActual(ctx, r.id), leer(ctx, r.id).etiquetas]));
  return listarMovimientos(ctx, filtro)
    .flatMap((d) => d.movimientos)
    .flatMap((movimiento) => {
      const suyas = etiquetas.get(movimiento.id);
      return suyas ? [{ movimiento, etiquetas: suyas }] : [];
    });
}

/** Movimientos vigentes con esa etiqueta, del más reciente al más antiguo. */
export function movimientosConEtiqueta(
  ctx: Contexto,
  etiqueta: string,
  filtro: FiltroMovimientos = {},
): MovimientoVista[] {
  const buscada = normalizarEtiqueta(etiqueta);
  return vigentesConEtiqueta(ctx, filtro)
    .filter((v) => v.etiquetas.includes(buscada))
    .map((v) => v.movimiento);
}
