import { and, desc, eq, gte, inArray, lte, ne, sql, type SQL } from 'drizzle-orm';
import {
  partes,
  sumarDias,
  type Centavos,
  type Origen,
  type PlainDate,
  type TipoTransaccion,
} from '@cartera/core';
import { CUENTAS_SISTEMA, esquema } from '@cartera/datos';
import type { Contexto } from './contexto';
import { etiquetaDiaMes, mesLargo } from './formato';

const { transaccionVigente: tv, asiento, cuenta } = esquema;

export type Insignia = 'automatico' | 'estimado' | 'por_asignar' | 'corregido';

/** Movimiento en lenguaje llano (`02 §10`): sin débito/crédito ni asientos. */
export interface MovimientoVista {
  readonly id: string;
  readonly fecha: PlainDate;
  readonly tipo: TipoTransaccion;
  readonly descripcion: string | null;
  readonly comercio: string | null;
  readonly origen: Origen;
  readonly registradaEn: number;
  /** Lo que se movió (positivo). */
  readonly monto: Centavos;
  readonly sentido: 'salida' | 'entrada' | 'neutro';
  /** "Salió de": cuentas propias, tarjetas o personas acreditadas. */
  readonly saleDe: readonly string[];
  /** "Llegó a": cuentas propias, tarjetas o personas cargadas. */
  readonly llegaA: readonly string[];
  /** Personas del movimiento (cuenta `contraparte:persona`), sin repetir id. */
  readonly personas: readonly { readonly id: string; readonly nombre: string }[];
  readonly categoria: string | null;
  /** Slug del catálogo (`04 §2.3`) para el ícono de la categoría; `null` sin categoría. */
  readonly categoriaSlug: string | null;
  readonly porRevisar: boolean;
  /** Marcado como "Fue algo extraordinario": no cuenta para estimar el gasto diario (`05 §E8.2`). */
  readonly extraordinaria: boolean;
  readonly insignias: readonly Insignia[];
  /** Movimiento al que reemplazó (corrección, `04 §4`); su historial sale de `historialMovimiento`. */
  readonly reemplazaA: string | null;
}

export interface DiaMovimientos {
  readonly fecha: PlainDate;
  /** "11 oct" */
  readonly etiqueta: string;
  readonly movimientos: readonly MovimientoVista[];
  /** Suma de montos con sentido salida ese día (`02 §10` / PLAN-UX 3.7). */
  readonly salieron: Centavos;
  /** Suma de montos con sentido entrada ese día. */
  readonly entraron: Centavos;
}

export interface FiltroMovimientos {
  readonly desde?: PlainDate;
  readonly hasta?: PlainDate;
  readonly cuentaId?: string;
  readonly categoria?: string;
  /** Alguna de estas categorías (grupos de consultas, `04 §2.3`). */
  readonly categorias?: readonly string[];
  /** Solo movimientos con gasto (consultas de gasto, `06 §6`). */
  readonly soloGastos?: boolean;
  readonly origen?: Origen;
  /** Chips de Movimientos: solo lo que sale (gastos) o lo que entra (ingresos). */
  readonly sentido?: 'salida' | 'entrada';
  /** Chips de Movimientos: con efectivo o con una tarjeta de crédito (incluye compras a meses). */
  readonly medio?: 'efectivo' | 'tarjeta';
  readonly porRevisar?: boolean;
  readonly estimados?: boolean;
  /**
   * «Buscar» del dock de Movimientos: texto contenido (sin acentos ni mayúsculas) en la descripción, el comercio, la
   * categoría, las cuentas o las personas; si son solo dígitos, también en el monto en pesos.
   */
  readonly texto?: string;
  readonly limite?: number;
}

/** Solo letras, números y signos básicos. */
const SIN_ACENTOS = /^[ -~]*$/;

/** Texto comparable para la búsqueda: minúsculas, sin acentos ni espacios repetidos. */
export function normalizarBusqueda(texto: string): string {
  // Lo más común (letras sin acentos) no necesita descomponerse: es lo caro al buscar en todo el historial.
  if (SIN_ACENTOS.test(texto)) return texto.toLowerCase().replace(/\s+/g, ' ').trim();
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function coincideBusqueda(
  m: MovimientoVista,
  buscado: string,
  normalizar: (texto: string) => string,
): boolean {
  const campos = [
    m.descripcion,
    m.comercio,
    m.categoria,
    ...m.saleDe,
    ...m.llegaA,
    ...m.personas.map((p) => p.nombre),
  ];
  if (campos.some((c) => c !== null && normalizar(c).includes(buscado))) return true;
  return /^\d+$/.test(buscado) && String(Math.floor(m.monto / 100)).includes(buscado);
}

const SALIDA = new Set<string>([
  'gasto',
  'prestamo_otorgado',
  'pago_prestamo',
  'aportacion_tanda',
  'cuenta_dividida',
  'ajuste_arqueo',
]);
const ENTRADA = new Set<string>([
  'ingreso',
  'prestamo_recibido',
  'cobro_prestamo',
  'cobro_tanda',
  'reembolso',
]);
const AUTOMATICOS = new Set<string>(['notificacion', 'correo', 'estado_cuenta', 'ticket']);
const PUENTES = new Set<string>([CUENTAS_SISTEMA.porAsignar, CUENTAS_SISTEMA.porAsignarEntradas]);

/** ¿Hay al menos un movimiento vigente (sin contar saldos de apertura)? Hoy lo usa para la tarjeta de primer uso. */
export function hayMovimientos(ctx: Contexto): boolean {
  return (
    ctx.db.select({ id: tv.id }).from(tv).where(ne(tv.tipo, 'saldo_inicial')).limit(1).get() !== undefined
  );
}

/**
 * Los únicos movimientos donde puede estar `buscado`: por su descripción o comercio, por una cuenta, categoría o persona
 * con ese nombre, o por el monto. Trae de más si hace falta (`coincideBusqueda` decide), nunca de menos; así no se arma
 * cada movimiento del historial en cada letra que se escribe.
 */
function candidatosDeBusqueda(ctx: Contexto, condicion: SQL | undefined, buscado: string): SQL {
  const contiene = (texto: string | null) => texto !== null && normalizarBusqueda(texto).includes(buscado);
  const porTexto = ctx.db
    .select({ id: tv.id, descripcion: tv.descripcion, comercio: tv.comercio })
    .from(tv)
    .where(condicion)
    .all()
    .filter((t) => contiene(t.descripcion) || contiene(t.comercio))
    .map((t) => t.id);
  const cuentas = ctx.db
    .select({ id: cuenta.id, nombre: cuenta.nombre })
    .from(cuenta)
    .all()
    .filter((c) => contiene(c.nombre))
    .map((c) => c.id);
  // Listas como un solo parámetro: el historial puede tener más movimientos que los `?` que admite SQLite.
  const opciones = [sql`${tv.id} IN (SELECT value FROM json_each(${JSON.stringify(porTexto)}))`];
  if (cuentas.length > 0) {
    opciones.push(
      sql`${tv.id} IN (SELECT ${asiento.transaccionId} FROM ${asiento} WHERE ${asiento.cuentaId} IN (SELECT value FROM json_each(${JSON.stringify(cuentas)})))`,
    );
  }
  if (/^\d+$/.test(buscado)) {
    opciones.push(
      sql`(SELECT CAST(SUM(MAX(${asiento.monto}, 0)) / 100 AS TEXT) FROM ${asiento} WHERE ${asiento.transaccionId} = ${tv.id}) LIKE ${`%${buscado}%`}`,
    );
  }
  return sql`(${sql.join(opciones, sql` OR `)})`;
}

type FilaCuenta = typeof cuenta.$inferSelect;
interface AsientoLeido {
  readonly monto: number;
  readonly c: FilaCuenta;
}

/** Hasta aquí los asientos se piden por id; con más movimientos se piden con la misma condición (sin miles de `?`). */
const MAX_IDS_POR_CONSULTA = 500;
/** Primer lote al pedir «los últimos N»: casi siempre alcanza y evita leer años de historial. */
const PRIMER_LOTE = 64;

/** Movimientos que cumplen `condicion`, del más reciente al más antiguo, con sus asientos. */
function leerTransacciones(ctx: Contexto, condicion: SQL | undefined, lote: number | null) {
  const consulta = ctx.db
    .select({
      id: tv.id,
      fecha: tv.fecha,
      registradaEn: tv.registradaEn,
      tipo: tv.tipo,
      descripcion: tv.descripcion,
      comercio: tv.comercio,
      origen: tv.origen,
      estimada: tv.estimada,
      extraordinaria: tv.extraordinaria,
      porRevisar: tv.porRevisar,
      reemplazaA: tv.reemplazaA,
    })
    .from(tv)
    .where(condicion)
    .orderBy(desc(tv.fecha), desc(tv.registradaEn))
    .$dynamic();
  const transacciones = (lote === null ? consulta : consulta.limit(lote)).all();
  const porTransaccion = new Map<string, AsientoLeido[]>();
  if (transacciones.length === 0) return { transacciones, porTransaccion };

  const asientos = ctx.db
    .select({ transaccionId: asiento.transaccionId, cuentaId: asiento.cuentaId, monto: asiento.monto })
    .from(asiento)
    .where(
      inArray(
        asiento.transaccionId,
        transacciones.length <= MAX_IDS_POR_CONSULTA
          ? transacciones.map((t) => t.id)
          : ctx.db.select({ id: tv.id }).from(tv).where(condicion),
      ),
    )
    .all();
  const cuentas = new Map(
    ctx.db
      .select()
      .from(cuenta)
      .all()
      .map((c) => [c.id, c] as const),
  );
  for (const a of asientos) {
    const leido = { monto: a.monto, c: cuentas.get(a.cuentaId) as FilaCuenta };
    const suyos = porTransaccion.get(a.transaccionId);
    if (suyos) suyos.push(leido);
    else porTransaccion.set(a.transaccionId, [leido]);
  }
  return { transacciones, porTransaccion };
}

/**
 * Movimientos vigentes (sin anulados ni reversas, ni saldos de apertura) agrupados por día, del más reciente al
 * más antiguo, con los filtros de `02 §10`. Con `limite` lee por lotes: «los últimos 4» no recorre todo el historial (RNF-01).
 */
export function listarMovimientos(ctx: Contexto, filtro: FiltroMovimientos = {}): DiaMovimientos[] {
  const condiciones: SQL[] = [ne(tv.tipo, 'saldo_inicial')];
  if (filtro.desde) condiciones.push(gte(tv.fecha, filtro.desde));
  if (filtro.hasta) condiciones.push(lte(tv.fecha, filtro.hasta));
  if (filtro.origen) condiciones.push(eq(tv.origen, filtro.origen));
  if (filtro.porRevisar !== undefined) condiciones.push(eq(tv.porRevisar, filtro.porRevisar ? 1 : 0));
  if (filtro.estimados !== undefined) condiciones.push(eq(tv.estimada, filtro.estimados ? 1 : 0));
  if (filtro.sentido) {
    condiciones.push(inArray(tv.tipo, [...(filtro.sentido === 'salida' ? SALIDA : ENTRADA)]));
  }
  if (filtro.cuentaId) {
    condiciones.push(
      sql`EXISTS (SELECT 1 FROM ${asiento} WHERE ${asiento.transaccionId} = ${tv.id} AND ${asiento.cuentaId} = ${filtro.cuentaId})`,
    );
  }
  const buscado = filtro.texto ? normalizarBusqueda(filtro.texto) : '';
  if (buscado) condiciones.push(candidatosDeBusqueda(ctx, and(...condiciones), buscado));
  const condicion = and(...condiciones);
  if (filtro.limite === undefined) return agruparPorDia(vistasDe(ctx, condicion, filtro, null).vistas);
  let lote = Math.max(PRIMER_LOTE, filtro.limite);
  for (;;) {
    const { vistas, leidas } = vistasDe(ctx, condicion, filtro, lote);
    if (vistas.length >= filtro.limite || leidas < lote) return agruparPorDia(vistas);
    lote *= 8;
  }
}

/** Los movimientos del lote que pasan los filtros que no se resuelven en la base, ya en lenguaje llano. */
function vistasDe(
  ctx: Contexto,
  condicion: SQL | undefined,
  filtro: FiltroMovimientos,
  lote: number | null,
): { vistas: MovimientoVista[]; leidas: number } {
  const { transacciones, porTransaccion } = leerTransacciones(ctx, condicion, lote);
  const vistas: MovimientoVista[] = [];
  const buscado = filtro.texto ? normalizarBusqueda(filtro.texto) : '';
  // Cuentas y categorías se repiten en cada movimiento: cada texto se normaliza una sola vez.
  const normalizados = new Map<string, string>();
  const normalizar = (texto: string): string => {
    const previo = normalizados.get(texto);
    if (previo !== undefined) return previo;
    const n = normalizarBusqueda(texto);
    normalizados.set(texto, n);
    return n;
  };
  for (const t of transacciones) {
    const suyos = porTransaccion.get(t.id) ?? [];
    const categoria = suyos.find((a) => a.c.naturaleza === 'gasto' || a.c.naturaleza === 'ingreso')?.c;
    if (filtro.categoria && categoria?.categoriaSlug !== filtro.categoria) continue;
    const gastos = suyos.filter((a) => a.c.naturaleza === 'gasto');
    if (filtro.soloGastos && gastos.length === 0) continue;
    const categorias = filtro.categorias;
    if (
      categorias &&
      !gastos.some((a) => a.c.categoriaSlug !== null && categorias.includes(a.c.categoriaSlug))
    )
      continue;
    const propias = suyos.filter((a) => a.c.naturaleza !== 'gasto' && a.c.naturaleza !== 'ingreso');
    const sentido = SALIDA.has(t.tipo) ? 'salida' : ENTRADA.has(t.tipo) ? 'entrada' : 'neutro';
    if (
      filtro.medio &&
      !suyos.some((a) =>
        filtro.medio === 'efectivo'
          ? a.c.naturaleza === 'activo' && a.c.subtipo === 'efectivo'
          : a.c.naturaleza === 'pasivo' && (a.c.subtipo === 'tarjeta_credito' || a.c.subtipo === 'msi'),
      )
    )
      continue;
    const personasPorId = new Map<string, string>();
    for (const a of suyos) {
      if (a.c.naturaleza === 'contraparte' && a.c.subtipo === 'persona' && a.monto !== 0) {
        personasPorId.set(a.c.id, a.c.nombre);
      }
    }
    const personas = [...personasPorId.entries()].map(([id, nombre]) => ({ id, nombre }));
    const insignias: Insignia[] = [];
    if (AUTOMATICOS.has(t.origen)) insignias.push('automatico');
    if (t.estimada === 1) insignias.push('estimado');
    if (suyos.some((a) => PUENTES.has(a.c.id))) insignias.push('por_asignar');
    if (t.reemplazaA) insignias.push('corregido');
    const vista: MovimientoVista = {
      id: t.id,
      fecha: t.fecha,
      tipo: t.tipo as TipoTransaccion,
      descripcion: t.descripcion,
      comercio: t.comercio,
      origen: t.origen as Origen,
      registradaEn: t.registradaEn,
      monto: suyos.reduce((s, a) => s + Math.max(0, a.monto), 0),
      sentido,
      saleDe: propias.filter((a) => a.monto < 0).map((a) => a.c.nombre),
      llegaA: propias.filter((a) => a.monto > 0).map((a) => a.c.nombre),
      personas,
      categoria: categoria?.nombre ?? null,
      categoriaSlug: categoria?.categoriaSlug ?? null,
      porRevisar: t.porRevisar === 1,
      extraordinaria: t.extraordinaria === 1,
      insignias,
      reemplazaA: t.reemplazaA,
    };
    if (buscado && !coincideBusqueda(vista, buscado, normalizar)) continue;
    vistas.push(vista);
    if (filtro.limite !== undefined && vistas.length >= filtro.limite) break;
  }
  return { vistas, leidas: transacciones.length };
}

function agruparPorDia(vistas: readonly MovimientoVista[]): DiaMovimientos[] {
  type DiaEnArmado = { -readonly [K in keyof DiaMovimientos]: DiaMovimientos[K] } & {
    movimientos: MovimientoVista[];
  };
  const dias: DiaEnArmado[] = [];
  for (const m of vistas) {
    const ultimo = dias[dias.length - 1];
    let dia: DiaEnArmado;
    if (ultimo && ultimo.fecha === m.fecha) {
      dia = ultimo;
      dia.movimientos.push(m);
    } else {
      dia = {
        fecha: m.fecha,
        etiqueta: etiquetaDiaMes(m.fecha),
        movimientos: [m],
        salieron: 0 as Centavos,
        entraron: 0 as Centavos,
      };
      dias.push(dia);
    }
    if (m.sentido === 'salida') dia.salieron = (dia.salieron + m.monto) as Centavos;
    else if (m.sentido === 'entrada') dia.entraron = (dia.entraron + m.monto) as Centavos;
  }
  return dias;
}

export interface ParteMovimientos {
  readonly dias: readonly DiaMovimientos[];
  /** Hay movimientos más viejos que los que vienen aquí. */
  readonly hayMas: boolean;
}

/**
 * La lista de Movimientos por partes: al menos `minimo` movimientos y siempre días completos, para que el total de cada
 * día sea el de verdad. `incluir` alarga la parte hasta ese movimiento (al abrir uno viejo desde un aviso).
 */
export function listarParteMovimientos(
  ctx: Contexto,
  filtro: Omit<FiltroMovimientos, 'limite'>,
  minimo: number,
  incluir: string | null = null,
): ParteMovimientos {
  const primeros = listarMovimientos(ctx, { ...filtro, limite: minimo });
  const cuantos = primeros.reduce((s, d) => s + d.movimientos.length, 0);
  const ultimo = primeros.at(-1);
  if (!ultimo || cuantos < minimo) return { dias: primeros, hayMas: false };
  const pedida = incluir
    ? (ctx.db.select({ fecha: tv.fecha }).from(tv).where(eq(tv.id, incluir)).get()?.fecha ?? null)
    : null;
  const corte = pedida !== null && pedida < ultimo.fecha ? pedida : ultimo.fecha;
  const desde = filtro.desde !== undefined && filtro.desde > corte ? filtro.desde : corte;
  const vispera = sumarDias(desde, -1);
  return {
    dias: listarMovimientos(ctx, { ...filtro, desde }),
    hayMas: listarMovimientos(ctx, { ...filtro, hasta: vispera, limite: 1 }).length > 0,
  };
}

/** Lo que salió y entró en el mes en curso (dirección B, tablero B4: «En octubre salieron … y entraron …»). */
export interface TotalesMes {
  /** «octubre». */
  readonly mes: string;
  readonly salieron: Centavos;
  readonly entraron: Centavos;
  readonly hayMovimientos: boolean;
}

/**
 * Suma de la lista de Movimientos del día 1 del mes a hoy, con el mismo criterio que los totales de cada día
 * (`salieron`/`entraron`: las transferencias entre tus cuentas no cuentan).
 */
export function totalesDelMes(ctx: Contexto): TotalesMes {
  const hoy = ctx.reloj.hoy();
  const { anio, mes } = partes(hoy);
  const desde = `${anio}-${String(mes).padStart(2, '0')}-01` as PlainDate;
  const dias = listarMovimientos(ctx, { desde, hasta: hoy });
  let salieron = 0;
  let entraron = 0;
  for (const d of dias) {
    salieron += d.salieron;
    entraron += d.entraron;
  }
  return {
    mes: mesLargo(hoy),
    salieron: salieron as Centavos,
    entraron: entraron as Centavos,
    hayMovimientos: dias.length > 0,
  };
}

/** Lo que salió en una categoría del mes («En qué se fue», B+ D5). */
export interface GastoCategoria {
  /** Slug del catálogo; `null` para lo que no tiene categoría (préstamos, tandas, ajustes) y para «Otros». */
  readonly slug: string | null;
  readonly nombre: string;
  readonly monto: Centavos;
}

export interface EnQueSeFue {
  /** Lo que salió en el mes: el mismo `salieron` de `totalesDelMes`. */
  readonly total: Centavos;
  /** De mayor a menor, con «Otros» al final; suman `total`. */
  readonly categorias: readonly GastoCategoria[];
}

/** Partes que caben en la barra y su leyenda (D5: seis); lo demás se junta en «Otros». */
export const MAX_CATEGORIAS_MES = 6;
export const NOMBRE_OTROS = 'Otros';

/**
 * Agrupa por categoría lo que salió (sin I/O): cada movimiento cuenta completo en su categoría (la misma suma que
 * `salieron`, así que el total cuadra con «En octubre salieron…»); lo que no tiene categoría y lo que no cabe en
 * `max` partes va a «Otros».
 */
export function agruparPorCategoria(
  movimientos: readonly Pick<MovimientoVista, 'sentido' | 'monto' | 'categoria' | 'categoriaSlug'>[],
  max = MAX_CATEGORIAS_MES,
): EnQueSeFue {
  const grupos = new Map<string, { slug: string; nombre: string; monto: number }>();
  let sinCategoria = 0;
  let total = 0;
  for (const m of movimientos) {
    if (m.sentido !== 'salida') continue;
    total += m.monto;
    if (m.categoriaSlug === null) {
      sinCategoria += m.monto;
      continue;
    }
    const g = grupos.get(m.categoriaSlug);
    if (g) g.monto += m.monto;
    else
      grupos.set(m.categoriaSlug, {
        slug: m.categoriaSlug,
        nombre: m.categoria ?? NOMBRE_OTROS,
        monto: m.monto,
      });
  }
  const ordenadas = [...grupos.values()].sort(
    (a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, 'es'),
  );
  const lugares = sinCategoria > 0 || ordenadas.length > max ? max - 1 : max;
  const visibles = ordenadas.slice(0, Math.max(0, lugares));
  const otros = ordenadas.slice(visibles.length).reduce((s, g) => s + g.monto, sinCategoria);
  return {
    total: total as Centavos,
    categorias: [
      ...visibles.map((g) => ({ slug: g.slug, nombre: g.nombre, monto: g.monto as Centavos })),
      ...(otros > 0 ? [{ slug: null, nombre: NOMBRE_OTROS, monto: otros as Centavos }] : []),
    ],
  };
}

/** «En qué se fue» del mes en curso (B+, D5): del día 1 a hoy, con el mismo criterio que `totalesDelMes`. */
export function enQueSeFue(ctx: Contexto, max?: number): EnQueSeFue {
  const hoy = ctx.reloj.hoy();
  const { anio, mes } = partes(hoy);
  const desde = `${anio}-${String(mes).padStart(2, '0')}-01` as PlainDate;
  return agruparPorCategoria(
    listarMovimientos(ctx, { desde, hasta: hoy }).flatMap((d) => d.movimientos),
    max,
  );
}
