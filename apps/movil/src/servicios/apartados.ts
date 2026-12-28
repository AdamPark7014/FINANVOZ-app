import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  aplicarReglasIngreso,
  diferenciaDias,
  ErrorDominio,
  esFecha,
  estadoApartado,
  proximasFechas,
  type AccionReglaIngreso,
  type Centavos,
  type EstadoEjecucion,
  type PlainDate,
  type ResultadoApartado,
} from '@cartera/core';
import { CUENTAS_SISTEMA, esquema } from '@cartera/datos';
import { normalizarAlias } from '@cartera/nlu';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { enTransaccion, type Contexto } from './contexto';
import { pesos } from './formato';
import { libreAlDia, saldosApartados } from './libre';
import { ingresoPrincipal } from './programados';

const {
  apartado,
  asiento,
  auditoria,
  cuenta,
  ejecucionRegla,
  movimientoApartado,
  ocurrencia,
  programado,
  reglaIngreso,
  transaccion,
} = esquema;

/**
 * Metas y sobres (E18) y reglas de ingreso (E23). Apartar es virtual: el dinero sigue en tus cuentas, solo deja de
 * contar como libre (E4). Los movimientos de un apartado solo se agregan; deshacer escribe el renglón contrario.
 */

export type OrigenApartado = 'manual' | 'voz' | 'texto' | 'regla' | 'sistema';

const Monto = z.int().min(1).max(Number.MAX_SAFE_INTEGER);
const Nombre = z.string().trim().min(1).max(80);
const Fecha = z.string().refine(esFecha, 'fecha inválida');

const NuevoApartado = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('meta'),
    nombre: Nombre,
    meta: Monto,
    fechaMeta: Fecha.nullable().optional(),
  }),
  z.strictObject({ tipo: z.literal('sobre'), nombre: Nombre }),
]);
export type NuevoApartado = z.infer<typeof NuevoApartado>;

type Fila = typeof apartado.$inferSelect;

/** Apartado sin archivar. */
function exigirApartado(ctx: Contexto, id: string): Fila {
  const f = ctx.db.select().from(apartado).where(eq(apartado.id, id)).get();
  if (!f || f.archivado === 1) throw new ErrorDominio('apartado_inexistente', 'esa meta ya no existe');
  return f;
}

function saldoApartado(ctx: Contexto, id: string): Centavos {
  return ctx.db
    .select({ monto: movimientoApartado.monto })
    .from(movimientoApartado)
    .where(eq(movimientoApartado.apartadoId, id))
    .all()
    .reduce((s, m) => s + m.monto, 0);
}

function exigirNombreLibre(ctx: Contexto, nombre: string, salvo: string | null): void {
  const buscado = normalizarAlias(nombre) || nombre.toLowerCase();
  const repetido = ctx.db
    .select({ id: apartado.id, nombre: apartado.nombre })
    .from(apartado)
    .where(eq(apartado.archivado, 0))
    .all()
    .some((a) => a.id !== salvo && (normalizarAlias(a.nombre) || a.nombre.toLowerCase()) === buscado);
  if (repetido) throw new ErrorDominio('apartado_repetido', 'ya tienes una meta con ese nombre');
}

function exigirFechaFutura(ctx: Contexto, fecha: PlainDate | null, desde: PlainDate): void {
  if (fecha !== null && (fecha <= ctx.reloj.hoy() || fecha <= desde)) {
    throw new ErrorDominio('fecha_invalida', 'la fecha de la meta debe ser después de hoy');
  }
}

export function crearApartado(ctx: Contexto, datos: NuevoApartado): { apartadoId: string; deshacer: string } {
  exigirConsentimiento(ctx);
  const r = NuevoApartado.safeParse(datos);
  if (!r.success) throw new ErrorDominio('apartado_invalido', 'revisa los datos de la meta');
  const d = r.data;
  const fechaMeta = d.tipo === 'meta' ? (d.fechaMeta ?? null) : null;
  const desde = ctx.reloj.hoy();
  exigirFechaFutura(ctx, fechaMeta, desde);
  return enTransaccion(ctx, () => {
    exigirNombreLibre(ctx, d.nombre, null);
    const id = ctx.generarId();
    ctx.db
      .insert(apartado)
      .values({
        id,
        tipo: d.tipo,
        nombre: d.nombre,
        meta: d.tipo === 'meta' ? d.meta : null,
        desde,
        fechaMeta,
        creadoEn: ctx.reloj.ahora(),
      })
      .run();
    return { apartadoId: id, deshacer: `n:${id}` };
  });
}

const CambioApartado = z.strictObject({
  nombre: Nombre.optional(),
  meta: Monto.optional(),
  fechaMeta: Fecha.nullable().optional(),
});
const Anterior = z.strictObject({
  tipo: z.enum(['meta', 'sobre']),
  nombre: z.string(),
  meta: z.int().nullable(),
  fechaMeta: z.string().nullable(),
});

/** Cambia nombre, cantidad o fecha. Ponerle cantidad a un sobre lo vuelve meta. */
export function cambiarApartado(
  ctx: Contexto,
  id: string,
  cambios: z.input<typeof CambioApartado>,
): { deshacer: string } {
  exigirConsentimiento(ctx);
  const r = CambioApartado.safeParse(cambios);
  if (!r.success) throw new ErrorDominio('apartado_invalido', 'revisa los datos de la meta');
  return enTransaccion(ctx, () => {
    const f = exigirApartado(ctx, id);
    const nombre = r.data.nombre ?? f.nombre;
    const meta = r.data.meta ?? f.meta;
    const fechaMeta = r.data.fechaMeta === undefined ? f.fechaMeta : r.data.fechaMeta;
    if (r.data.nombre !== undefined) exigirNombreLibre(ctx, nombre, id);
    if (r.data.fechaMeta !== undefined) exigirFechaFutura(ctx, fechaMeta, f.desde);
    if (meta === null && fechaMeta !== null) {
      throw new ErrorDominio('meta_requerida', '¿cuánto quieres juntar?');
    }
    const antes = { tipo: f.tipo, nombre: f.nombre, meta: f.meta, fechaMeta: f.fechaMeta };
    const despues = { tipo: meta === null ? ('sobre' as const) : ('meta' as const), nombre, meta, fechaMeta };
    ctx.db.update(apartado).set(despues).where(eq(apartado.id, id)).run();
    const auditoriaId = ctx.generarId();
    ctx.db
      .insert(auditoria)
      .values({
        id: auditoriaId,
        en: ctx.reloj.ahora(),
        entidad: 'apartado',
        entidadId: id,
        accion: 'cambiar',
        antes: JSON.stringify(antes),
        despues: JSON.stringify(despues),
      })
      .run();
    return { deshacer: `e:${auditoriaId}` };
  });
}

export function deshacerCambioApartado(ctx: Contexto, auditoriaId: string): void {
  const a = ctx.db.select().from(auditoria).where(eq(auditoria.id, auditoriaId)).get();
  if (!a?.antes || a.entidad !== 'apartado') {
    throw new ErrorDominio('cambio_inexistente', 'ese cambio no existe');
  }
  ctx.db
    .update(apartado)
    .set(Anterior.parse(JSON.parse(a.antes)))
    .where(eq(apartado.id, a.entidadId))
    .run();
}

/** Metas y sobres sin archivar que se llaman así: igual primero; si no hay, los que lo contienen. */
export function buscarApartados(ctx: Contexto, texto: string): { id: string; nombre: string }[] {
  const buscado = normalizarAlias(texto);
  const todos = saldosApartados(ctx).map((a) => ({ id: a.id, nombre: a.nombre }));
  if (buscado === '') return [];
  const iguales = todos.filter((a) => normalizarAlias(a.nombre) === buscado);
  if (iguales.length > 0) return iguales;
  const palabras = buscado.split(' ');
  return todos.filter((a) => {
    const suyas = normalizarAlias(a.nombre).split(' ');
    return palabras.every((p) => suyas.includes(p)) || suyas.every((p) => p !== '' && palabras.includes(p));
  });
}

// ——— Apartar y retirar ———

function insertarMovimiento(
  ctx: Contexto,
  m: {
    apartadoId: string;
    monto: Centavos;
    origen: OrigenApartado;
    clave?: string | undefined;
    revierteA?: string;
    transaccionId?: string;
  },
): string {
  const id = ctx.generarId();
  ctx.db
    .insert(movimientoApartado)
    .values({
      id,
      apartadoId: m.apartadoId,
      monto: m.monto,
      fecha: ctx.reloj.hoy(),
      creadoEn: ctx.reloj.ahora(),
      origen: m.origen,
      claveIdempotencia: m.clave ?? `apartado:${id}`,
      revierteA: m.revierteA ?? null,
      transaccionId: m.transaccionId ?? null,
    })
    .run();
  return id;
}

export interface EntradaMovimientoApartado {
  readonly apartadoId: string;
  readonly monto: Centavos;
  readonly origen?: OrigenApartado;
  /** Con la misma clave no se repite: devuelve el movimiento que ya existe. */
  readonly claveIdempotencia?: string;
}

export type ResultadoMovimientoApartado =
  | {
      readonly resultado: 'hecho';
      readonly movimientoId: string;
      readonly nombre: string;
      readonly monto: Centavos;
      /** Lo que lleva después de este movimiento. */
      readonly saldo: Centavos;
      readonly deshacer: string;
    }
  | {
      /** No alcanza; no se escribió nada. `maximo` es lo más que se puede. */
      readonly resultado: 'no_alcanza';
      readonly nombre: string;
      readonly maximo: Centavos;
    };

function mover(
  ctx: Contexto,
  e: EntradaMovimientoApartado,
  signo: 1 | -1,
  maximo: () => Centavos,
): ResultadoMovimientoApartado {
  exigirConsentimiento(ctx);
  if (!Monto.safeParse(e.monto).success) {
    throw new ErrorDominio('monto_invalido', 'el monto debe ser mayor que cero');
  }
  return enTransaccion(ctx, () => {
    const { nombre } = exigirApartado(ctx, e.apartadoId);
    const previo =
      e.claveIdempotencia === undefined
        ? undefined
        : ctx.db
            .select()
            .from(movimientoApartado)
            .where(eq(movimientoApartado.claveIdempotencia, e.claveIdempotencia))
            .get();
    if (previo && (previo.apartadoId !== e.apartadoId || previo.monto !== signo * e.monto)) {
      throw new ErrorDominio('clave_repetida', 'esa operación ya se usó con otros datos');
    }
    let id = previo?.id;
    if (id === undefined) {
      const tope = Math.max(0, maximo());
      if (e.monto > tope) return { resultado: 'no_alcanza', nombre, maximo: tope };
      id = insertarMovimiento(ctx, {
        apartadoId: e.apartadoId,
        monto: signo * e.monto,
        origen: e.origen ?? 'manual',
        clave: e.claveIdempotencia,
      });
    }
    return {
      resultado: 'hecho',
      movimientoId: id,
      nombre,
      monto: e.monto,
      saldo: saldoApartado(ctx, e.apartadoId),
      deshacer: `a:${id}`,
    };
  });
}

/** Aparta dinero libre. El tope es lo que hoy está libre: nunca se aparta dinero ya comprometido. */
export function apartar(ctx: Contexto, e: EntradaMovimientoApartado): ResultadoMovimientoApartado {
  return mover(ctx, e, 1, () => libreAlDia(ctx));
}

/** Regresa dinero de una meta o sobre al dinero libre. */
export function retirarApartado(ctx: Contexto, e: EntradaMovimientoApartado): ResultadoMovimientoApartado {
  return mover(ctx, e, -1, () => saldoApartado(ctx, e.apartadoId));
}

/**
 * Escribe el renglón contrario. Si de esa entrada ya se sacó una parte, regresa solo lo que queda: el saldo de un
 * apartado nunca es negativo. Repetirlo no hace nada.
 */
export function revertirMovimientoApartado(ctx: Contexto, movimientoId: string): void {
  const m = ctx.db.select().from(movimientoApartado).where(eq(movimientoApartado.id, movimientoId)).get();
  if (!m) throw new ErrorDominio('movimiento_inexistente', 'ese movimiento no existe');
  const ya = ctx.db
    .select({ id: movimientoApartado.id })
    .from(movimientoApartado)
    .where(eq(movimientoApartado.revierteA, movimientoId))
    .get();
  if (ya) return;
  const monto = m.monto > 0 ? -Math.min(m.monto, saldoApartado(ctx, m.apartadoId)) : -m.monto;
  if (monto === 0) return;
  insertarMovimiento(ctx, {
    apartadoId: m.apartadoId,
    monto,
    origen: 'sistema',
    clave: `revierte:${movimientoId}`,
    revierteA: movimientoId,
    ...(m.transaccionId ? { transaccionId: m.transaccionId } : {}),
  });
}

export function archivar(ctx: Contexto, id: string, archivado: boolean): void {
  if (!archivado) {
    const f = ctx.db.select().from(apartado).where(eq(apartado.id, id)).get();
    if (!f) throw new ErrorDominio('apartado_inexistente', 'esa meta ya no existe');
    exigirNombreLibre(ctx, f.nombre, id);
  }
  ctx.db
    .update(apartado)
    .set({ archivado: archivado ? 1 : 0 })
    .where(eq(apartado.id, id))
    .run();
}

/** Cierra una meta o sobre: lo que tenía regresa al dinero libre y sus reglas dejan de correr. */
export function cerrarApartado(ctx: Contexto, id: string): { liberado: Centavos; deshacer: string } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    exigirApartado(ctx, id);
    const liberado = saldoApartado(ctx, id);
    const salida =
      liberado > 0 ? insertarMovimiento(ctx, { apartadoId: id, monto: -liberado, origen: 'sistema' }) : null;
    archivar(ctx, id, true);
    return { liberado, deshacer: salida ? `x:${id},a:${salida}` : `x:${id}` };
  });
}

// ——— Vistas ———

export interface ApartadoVista {
  readonly id: string;
  readonly tipo: 'meta' | 'sobre';
  readonly nombre: string;
  readonly saldo: Centavos;
  readonly meta: Centavos | null;
  readonly fechaMeta: PlainDate | null;
  readonly estado: ResultadoApartado['estado'];
  readonly faltante: Centavos | null;
  readonly avance: number | null;
  readonly pagosRestantes: number | null;
  readonly aportePorPago: Centavos | null;
}

function aVista(ctx: Contexto, f: Fila, saldo: Centavos): ApartadoVista {
  const hoy = ctx.reloj.hoy();
  const ingreso = f.fechaMeta !== null && f.fechaMeta > hoy ? ingresoPrincipal(ctx) : null;
  const fechas =
    ingreso && f.fechaMeta
      ? proximasFechas(ingreso.regla, hoy, Math.min(600, Math.ceil(diferenciaDias(hoy, f.fechaMeta) / 7) + 2))
      : [];
  const r = estadoApartado({
    saldo,
    meta: f.meta,
    desde: f.desde,
    fecha_meta: f.fechaMeta,
    hoy,
    fechas_pago: fechas,
  });
  return {
    id: f.id,
    tipo: f.tipo,
    nombre: f.nombre,
    saldo,
    meta: f.meta,
    fechaMeta: f.fechaMeta,
    estado: r.estado,
    faltante: r.faltante,
    avance: r.avance,
    pagosRestantes: r.pagos_restantes,
    aportePorPago: r.aporte_por_pago,
  };
}

/** Metas y sobres sin archivar, en orden de alta, y cuánto se puede apartar hoy. */
export function listarApartados(ctx: Contexto): {
  apartados: ApartadoVista[];
  total: Centavos;
  disponible: Centavos;
} {
  const saldos = new Map(saldosApartados(ctx).map((a) => [a.id, a.saldo]));
  const apartados = ctx.db
    .select()
    .from(apartado)
    .where(eq(apartado.archivado, 0))
    .orderBy(asc(apartado.creadoEn), asc(apartado.id))
    .all()
    .map((f) => aVista(ctx, f, saldos.get(f.id) ?? 0));
  return {
    apartados,
    total: apartados.reduce((s, a) => s + a.saldo, 0),
    disponible: Math.max(0, libreAlDia(ctx)),
  };
}

export interface MovimientoApartadoVista {
  readonly id: string;
  readonly fecha: PlainDate;
  /** + entró, − salió. */
  readonly monto: Centavos;
  readonly origen: OrigenApartado;
  /** Es la devolución de otro movimiento. */
  readonly esReversa: boolean;
}

export function obtenerApartado(
  ctx: Contexto,
  id: string,
): ApartadoVista & { movimientos: MovimientoApartadoVista[]; reglas: ReglaVista[]; disponible: Centavos } {
  const f = exigirApartado(ctx, id);
  const movimientos = ctx.db
    .select()
    .from(movimientoApartado)
    .where(eq(movimientoApartado.apartadoId, id))
    .orderBy(desc(movimientoApartado.creadoEn), desc(movimientoApartado.id))
    .all()
    .map((m) => ({
      id: m.id,
      fecha: m.fecha,
      monto: m.monto,
      origen: m.origen,
      esReversa: m.revierteA !== null,
    }));
  return {
    ...aVista(ctx, f, saldoApartado(ctx, id)),
    movimientos,
    reglas: listarReglas(ctx).filter((r) => r.apartadoId === id),
    disponible: Math.max(0, libreAlDia(ctx)),
  };
}

// ——— Reglas de ingreso (E23) ———

/** `pago`: solo tu ingreso principal; `todo`: cualquier ingreso. */
export type AlcanceRegla = 'pago' | 'todo';
export type EstadoRegla = 'activa' | 'pausada' | 'borrada';

const Accion = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('porcentaje'), bp: z.int().min(1).max(10_000) }),
  z.strictObject({ tipo: z.literal('monto'), monto: Monto }),
]);

const accionDe = (f: { accion: 'porcentaje' | 'monto'; valor: number }): AccionReglaIngreso =>
  f.accion === 'porcentaje' ? { tipo: 'porcentaje', bp: f.valor } : { tipo: 'monto', monto: f.valor };

/** «20 %», «12.5 %». */
function porcentaje(bp: number): string {
  return `${String(bp / 100)} %`;
}

export function fraseRegla(accion: AccionReglaIngreso, alcance: AlcanceRegla, nombre: string): string {
  const cuando = alcance === 'pago' ? 'Cada que te paguen' : 'Con cada ingreso';
  const cuanto = accion.tipo === 'porcentaje' ? `el ${porcentaje(accion.bp)}` : pesos(accion.monto);
  return `${cuando}, aparto ${cuanto} para ${nombre}.`;
}

export function crearReglaIngreso(
  ctx: Contexto,
  e: { apartadoId: string; accion: AccionReglaIngreso; alcance?: AlcanceRegla },
): { reglaId: string; frase: string; deshacer: string } {
  exigirConsentimiento(ctx);
  const r = Accion.safeParse(e.accion);
  if (!r.success) throw new ErrorDominio('regla_invalida', 'revisa cuánto quieres apartar');
  const accion = r.data;
  const alcance = e.alcance ?? 'pago';
  return enTransaccion(ctx, () => {
    const { nombre } = exigirApartado(ctx, e.apartadoId);
    const valor = accion.tipo === 'porcentaje' ? accion.bp : accion.monto;
    const repetida = ctx.db
      .select({ id: reglaIngreso.id })
      .from(reglaIngreso)
      .where(
        and(
          eq(reglaIngreso.apartadoId, e.apartadoId),
          eq(reglaIngreso.accion, accion.tipo),
          eq(reglaIngreso.valor, valor),
          eq(reglaIngreso.alcance, alcance),
          eq(reglaIngreso.estado, 'activa'),
        ),
      )
      .get();
    if (repetida) throw new ErrorDominio('regla_repetida', 'ya tienes esa regla');
    const id = ctx.generarId();
    ctx.db
      .insert(reglaIngreso)
      .values({
        id,
        apartadoId: e.apartadoId,
        accion: accion.tipo,
        valor,
        alcance,
        desde: ctx.reloj.hoy(),
        creadoEn: ctx.reloj.ahora(),
      })
      .run();
    return { reglaId: id, frase: fraseRegla(accion, alcance, nombre), deshacer: `i:${id}:borrada` };
  });
}

function fijarEstadoRegla(ctx: Contexto, id: string, estado: EstadoRegla): EstadoRegla {
  const f = ctx.db.select().from(reglaIngreso).where(eq(reglaIngreso.id, id)).get();
  if (!f) throw new ErrorDominio('regla_inexistente', 'esa regla ya no existe');
  ctx.db.update(reglaIngreso).set({ estado }).where(eq(reglaIngreso.id, id)).run();
  return f.estado;
}

/** Pausa, reanuda o borra una regla. Lo que ya apartó se queda apartado. */
export function cambiarEstadoRegla(ctx: Contexto, id: string, estado: EstadoRegla): { deshacer: string } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => ({ deshacer: `i:${id}:${fijarEstadoRegla(ctx, id, estado)}` }));
}

export function deshacerRegla(ctx: Contexto, id: string, estado: string): void {
  if (estado !== 'activa' && estado !== 'pausada' && estado !== 'borrada') {
    throw new ErrorDominio('regla_invalida', 'ese estado no existe');
  }
  fijarEstadoRegla(ctx, id, estado);
}

export interface EjecucionVista {
  readonly transaccionId: string;
  readonly estado: EstadoEjecucion;
  readonly pedido: Centavos;
  /** Lo que se apartó; 0 si no alcanzó. */
  readonly monto: Centavos;
  readonly ejecutadaEn: number;
  /** El ingreso se anuló o corrigió y lo apartado regresó. */
  readonly revertida: boolean;
}

export interface ReglaVista {
  readonly id: string;
  readonly apartadoId: string;
  readonly nombreApartado: string;
  readonly accion: AccionReglaIngreso;
  readonly alcance: AlcanceRegla;
  readonly estado: 'activa' | 'pausada';
  readonly frase: string;
  /** Las últimas cinco, de la más reciente a la más vieja. */
  readonly ejecuciones: readonly EjecucionVista[];
}

export function listarReglas(ctx: Contexto): ReglaVista[] {
  return ctx.db
    .select({ r: reglaIngreso, nombre: apartado.nombre })
    .from(reglaIngreso)
    .innerJoin(apartado, eq(apartado.id, reglaIngreso.apartadoId))
    .where(and(inArray(reglaIngreso.estado, ['activa', 'pausada']), eq(apartado.archivado, 0)))
    .orderBy(asc(reglaIngreso.creadoEn), asc(reglaIngreso.id))
    .all()
    .map(({ r, nombre }) => ({
      id: r.id,
      apartadoId: r.apartadoId,
      nombreApartado: nombre,
      accion: accionDe(r),
      alcance: r.alcance,
      estado: r.estado === 'pausada' ? ('pausada' as const) : ('activa' as const),
      frase: fraseRegla(accionDe(r), r.alcance, nombre),
      ejecuciones: ctx.db
        .select({ e: ejecucionRegla, monto: movimientoApartado.monto })
        .from(ejecucionRegla)
        .leftJoin(movimientoApartado, eq(movimientoApartado.id, ejecucionRegla.movimientoId))
        .where(eq(ejecucionRegla.reglaId, r.id))
        .orderBy(desc(ejecucionRegla.ejecutadaEn), desc(ejecucionRegla.transaccionId))
        .limit(5)
        .all()
        .map(({ e, monto }) => ({
          transaccionId: e.transaccionId,
          estado: e.estado,
          pedido: e.pedido,
          monto: monto ?? 0,
          ejecutadaEn: e.ejecutadaEn,
          revertida: anulada(ctx, e.transaccionId),
        })),
    }));
}

/** Lo que hizo una regla con un ingreso, para decirlo. */
export interface AplicacionRegla {
  readonly reglaId: string;
  readonly nombre: string;
  readonly pedido: Centavos;
  readonly monto: Centavos;
  readonly estado: EstadoEjecucion;
}

function anulada(ctx: Contexto, id: string): boolean {
  return !!ctx.db.select({ id: transaccion.id }).from(transaccion).where(eq(transaccion.revierteA, id)).get();
}

/** Cuándo se registró la primera versión de un movimiento corregido. */
function registradoOriginalmente(ctx: Contexto, fila: typeof transaccion.$inferSelect): number {
  const vistos = new Set<string>();
  let actual = fila;
  while (actual.reemplazaA && !vistos.has(actual.reemplazaA)) {
    vistos.add(actual.reemplazaA);
    const previa = ctx.db.select().from(transaccion).where(eq(transaccion.id, actual.reemplazaA)).get();
    if (!previa) break;
    actual = previa;
  }
  return actual.registradaEn;
}

/** Lo que entró a tus cuentas con este ingreso, y si es el de tu pago; `null` si no cuenta para las reglas. */
function ingresoParaReglas(
  ctx: Contexto,
  transaccionId: string,
): { monto: Centavos; esPago: boolean; fecha: PlainDate; registrado: number } | null {
  const fila = ctx.db.select().from(transaccion).where(eq(transaccion.id, transaccionId)).get();
  if (fila?.tipo !== 'ingreso' || anulada(ctx, transaccionId)) return null;
  const asientos = ctx.db
    .select({ cuentaId: asiento.cuentaId, monto: asiento.monto, c: cuenta })
    .from(asiento)
    .innerJoin(cuenta, eq(cuenta.id, asiento.cuentaId))
    .where(eq(asiento.transaccionId, transaccionId))
    .all();
  // Solo dinero que ya está en una cuenta tuya: lo que falta por asignar no es libre (regla 12).
  const monto = asientos
    .filter(
      (a) =>
        a.monto > 0 &&
        a.c.liquida === 1 &&
        a.c.espacio === 'personal' &&
        a.cuentaId !== CUENTAS_SISTEMA.porAsignarEntradas,
    )
    .reduce((s, a) => s + a.monto, 0);
  if (monto <= 0) return null;
  const principal = ingresoPrincipal(ctx);
  const esPago = principal
    ? !!ctx.db
        .select({ fecha: ocurrencia.fecha })
        .from(ocurrencia)
        .innerJoin(programado, eq(programado.id, ocurrencia.programadoId))
        .where(and(eq(ocurrencia.transaccionId, transaccionId), eq(programado.defineHorizonte, 1)))
        .get()
    : asientos.some((a) => a.c.categoriaSlug === 'sueldo');
  return { monto, esPago, fecha: fila.fecha, registrado: registradoOriginalmente(ctx, fila) };
}

/**
 * Corre las reglas activas con un ingreso recién registrado (E23). Cada regla corre a lo más una vez por ingreso y
 * nunca con ingresos anteriores a ella. Solo aparta; jamás mueve dinero real. Va dentro de la transacción de quien
 * registra: o queda todo o no queda nada.
 */
export function ejecutarReglasIngreso(ctx: Contexto, transaccionId: string): AplicacionRegla[] {
  const reglas = ctx.db
    .select({ r: reglaIngreso, a: apartado })
    .from(reglaIngreso)
    .innerJoin(apartado, eq(apartado.id, reglaIngreso.apartadoId))
    .leftJoin(
      ejecucionRegla,
      and(eq(ejecucionRegla.reglaId, reglaIngreso.id), eq(ejecucionRegla.transaccionId, transaccionId)),
    )
    .where(and(eq(reglaIngreso.estado, 'activa'), eq(apartado.archivado, 0), isNull(ejecucionRegla.reglaId)))
    .orderBy(asc(reglaIngreso.creadoEn), asc(reglaIngreso.id))
    .all();
  if (reglas.length === 0) return [];
  const ingreso = ingresoParaReglas(ctx, transaccionId);
  if (!ingreso) return [];
  const tocan = reglas.filter(
    ({ r }) =>
      (r.alcance === 'todo' || ingreso.esPago) &&
      ingreso.fecha >= r.desde &&
      ingreso.registrado >= r.creadoEn,
  );
  if (tocan.length === 0) return [];
  return enTransaccion(ctx, () => {
    const saldos = new Map(saldosApartados(ctx).map((s) => [s.id, s.saldo]));
    const hechas = aplicarReglasIngreso({
      ingreso: ingreso.monto,
      libre: libreAlDia(ctx),
      reglas: tocan.map(({ r, a }) => ({
        id: r.id,
        apartado: a.id,
        accion: accionDe(r),
        faltante_meta: a.meta === null ? null : Math.max(0, a.meta - (saldos.get(a.id) ?? 0)),
      })),
    });
    return hechas.map((h, i) => {
      const { r, a } = tocan[i] as (typeof tocan)[number];
      const movimientoId =
        h.monto > 0
          ? insertarMovimiento(ctx, {
              apartadoId: a.id,
              monto: h.monto,
              origen: 'regla',
              clave: `regla:${r.id}:${transaccionId}`,
              transaccionId,
            })
          : null;
      ctx.db
        .insert(ejecucionRegla)
        .values({
          reglaId: r.id,
          transaccionId,
          estado: h.estado,
          pedido: h.pedido,
          movimientoId,
          ejecutadaEn: ctx.reloj.ahora(),
        })
        .run();
      return { reglaId: r.id, nombre: a.nombre, pedido: h.pedido, monto: h.monto, estado: h.estado };
    });
  });
}

/** El ingreso se anuló o corrigió: lo que apartaron sus reglas regresa. */
export function revertirReglasIngreso(ctx: Contexto, transaccionId: string): void {
  const movimientos = ctx.db
    .select({ id: movimientoApartado.id })
    .from(movimientoApartado)
    .where(and(eq(movimientoApartado.transaccionId, transaccionId), eq(movimientoApartado.origen, 'regla')))
    .all();
  for (const m of movimientos) revertirMovimientoApartado(ctx, m.id);
}
