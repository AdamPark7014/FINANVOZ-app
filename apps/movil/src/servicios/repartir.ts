import { eq } from 'drizzle-orm';
import { construirGasto, ErrorDominio, type Centavos } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { idCategoriaDe } from './catalogo';
import { cubrirAutomaticamente, liberarOcurrencias } from './cobertura';
import { enTransaccion, type Contexto } from './contexto';
import { exigirNoCompartido } from './formulario';

const { asiento, cuenta, transaccion, transaccionVigente } = esquema;

export interface ParteCategoria {
  /** Slug del catálogo. */
  readonly categoria: string;
  readonly monto: Centavos;
}

export interface ParteVista extends ParteCategoria {
  readonly nombre: string;
}

export interface Reparto {
  readonly transaccionId: string;
  readonly partes: readonly ParteVista[];
  /** Token para `deshacer`: vuelve a la versión anterior. */
  readonly deshacer: string;
}

function leer(ctx: Contexto, id: string) {
  return ctx.db
    .select({ monto: asiento.monto, c: cuenta })
    .from(asiento)
    .innerJoin(cuenta, eq(cuenta.id, asiento.cuentaId))
    .where(eq(asiento.transaccionId, id))
    .all();
}

/** Categorías de un gasto con su monto, de mayor a menor; una sola si no está repartido. */
export function partesDelGasto(ctx: Contexto, transaccionId: string): ParteVista[] {
  return leer(ctx, transaccionId)
    .filter((a) => a.c.naturaleza === 'gasto')
    .map((a) => ({ categoria: a.c.categoriaSlug ?? a.c.id, nombre: a.c.nombre, monto: a.monto }))
    .sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Reparte un gasto entre categorías (`01 §9` del plan maestro): el mismo pago, un asiento por categoría. Las partes
 * deben sumar exactamente lo que se pagó; con una sola parte vuelve a ser un gasto normal. El libro no se edita: se
 * reemplaza por una versión nueva (regla 2).
 */
export function repartirGasto(
  ctx: Contexto,
  transaccionId: string,
  partes: readonly ParteCategoria[],
): Reparto {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const vigente = ctx.db
      .select({ id: transaccionVigente.id })
      .from(transaccionVigente)
      .where(eq(transaccionVigente.id, transaccionId))
      .get();
    if (!vigente) throw new ErrorDominio('ya_anulada', 'ese movimiento ya no está');
    exigirNoCompartido(ctx, transaccionId);
    const fila = ctx.db.select().from(transaccion).where(eq(transaccion.id, transaccionId)).get();
    const asientos = leer(ctx, transaccionId);
    const pago = asientos.filter((a) => a.c.naturaleza !== 'gasto');
    const [salida] = pago;
    if (fila?.tipo !== 'gasto' || pago.length !== 1 || !salida)
      throw new ErrorDominio('correccion_no_soportada', 'solo se reparte un gasto normal');

    const porCategoria = new Map<string, Centavos>();
    for (const p of partes) {
      if (!Number.isSafeInteger(p.monto) || p.monto <= 0)
        throw new ErrorDominio('monto_invalido', 'cada parte debe ser mayor que cero');
      const id = idCategoriaDe(ctx, p.categoria, 'gasto');
      porCategoria.set(id, (porCategoria.get(id) ?? 0) + p.monto);
    }
    const total = -salida.monto;
    if ([...porCategoria.values()].reduce((s, m) => s + m, 0) !== total)
      throw new ErrorDominio('reparto_no_cuadra', 'las partes no suman el total');

    const nuevos = [...porCategoria].flatMap(([categoria, monto]) =>
      construirGasto({ categoria, pago: salida.c.id, monto }).asientos.filter((a) => a.monto > 0),
    );
    const r = ctx.libro.reemplazar(transaccionId, {
      tipo: 'gasto',
      fecha: fila.fecha,
      origen: 'manual',
      claveIdempotencia: `reparto:${ctx.generarId()}`,
      asientos: [...nuevos, { cuentaId: salida.c.id, monto: salida.monto }],
      descripcion: fila.descripcion,
      comercio: fila.comercio,
      estimada: fila.estimada === 1,
      extraordinaria: fila.extraordinaria === 1,
      porRevisar: false,
      meta: fila.meta,
    });
    liberarOcurrencias(ctx, transaccionId);
    cubrirAutomaticamente(ctx, r.nueva.id);
    return {
      transaccionId: r.nueva.id,
      partes: partesDelGasto(ctx, r.nueva.id),
      deshacer: `r:${r.nueva.id}:${transaccionId}`,
    };
  });
}
