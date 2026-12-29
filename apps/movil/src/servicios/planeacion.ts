import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  autonomia,
  corteDe,
  DIAS_MAXIMOS_FLUJO,
  diferenciaDias,
  ErrorDominio,
  ESCENARIOS_FLUJO,
  expandirProgramados,
  gastoDiarioEscenarios,
  limiteDe,
  maxFecha,
  patrimonio,
  planDeudas,
  proyectarFlujo,
  sumarDias,
  type Centavos,
  type DeudaPlan,
  type EscenarioFlujo,
  type EstrategiaDeudas,
  type EventoFlujo,
  type GastoDiario,
  type PlainDate,
  type ProyeccionFlujo,
  type ResultadoPlanDeudas,
} from '@cartera/core';
import { esquema } from '@cartera/datos';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { obtenerColchon } from './ajustes';
import { ivaDeIntereses } from './config-fiscal';
import { gasto } from './consultas';
import { enTransaccion, type Contexto } from './contexto';
import { procesarCortes, ultimoEstadoCuenta } from './cortes';
import { historialSimulacion, inicioUso } from './historial';
import { calcularLibre, deudasConPersonas, liquidez, saldosApartados } from './libre';
import { DIAS_MATERIALIZACION, listarOcurrencias, materializarOcurrencias } from './ocurrencias';
import { programadosActivos } from './programados';
import { cuotasMsiPendientes, tarjetasActivas } from './tarjetas';

const { cuenta, partidaPatrimonio, valuacion } = esquema;

/**
 * Pronóstico (E20), patrimonio y autonomía (E21) y plan de deudas (E22) con los datos del libro. Todo son lecturas y
 * estimaciones: nada de aquí mueve dinero ni promete un resultado.
 */

// ——— Pronóstico ———

export interface EventoPronostico extends EventoFlujo {
  readonly tipo: 'ingreso' | 'compromiso' | 'tarjeta' | 'meses' | 'persona';
  /** La fecha ya pasó y sigue pendiente: en la serie cuenta hoy. */
  readonly vencido: boolean;
}

/**
 * La deuda de cada tarjeta en la fecha en que se paga: lo del último corte y el resto en el que sigue. Con pagos
 * planeados ya sale de sus ocurrencias; sin ellos se cuenta toda la deuda (regla 12).
 */
function pagosDeTarjetas(ctx: Contexto): Omit<EventoPronostico, 'vencido'>[] {
  const hoy = ctx.reloj.hoy();
  const conPagoPlaneado = new Set(listarOcurrencias(ctx, { estado: 'pendiente' }).map((o) => o.tarjetaId));
  return tarjetasActivas(ctx).flatMap((t) => {
    if (t.saldoRevolvente <= 0 || (t.modo === 'plan' && conPagoPlaneado.has(t.cuentaId))) return [];
    const ultimo = ultimoEstadoCuenta(ctx, t.cuentaId);
    const delCorte = ultimo ? Math.min(Math.max(0, ultimo.pngi), t.saldoRevolvente) : 0;
    const base = { tipo: 'tarjeta' as const, concepto: t.nombre, certeza: 'confirmado' as const };
    return [
      ...(ultimo && delCorte > 0 ? [{ ...base, fecha: ultimo.limite, monto: -delCorte }] : []),
      {
        ...base,
        fecha: limiteDe(t.ciclo, corteDe(t.ciclo, hoy)),
        monto: -(t.saldoRevolvente - delCorte),
      },
    ];
  });
}

/** Lo que va a entrar y salir hasta `hasta` (inclusive), por fecha. */
export function eventosPorVenir(ctx: Contexto, hasta: PlainDate): EventoPronostico[] {
  const hoy = ctx.reloj.hoy();
  const salida: EventoPronostico[] = [];
  const agregar = (e: Omit<EventoPronostico, 'vencido'>) => {
    if (e.monto !== 0 && e.fecha <= hasta) salida.push({ ...e, vencido: e.fecha < hoy });
  };

  for (const o of listarOcurrencias(ctx, { estado: 'pendiente' })) {
    agregar({
      tipo: o.tipo === 'ingreso' ? 'ingreso' : o.tarjetaId !== null ? 'tarjeta' : 'compromiso',
      concepto: o.concepto,
      fecha: o.fecha,
      monto: o.tipo === 'ingreso' ? o.monto : -o.monto,
      // Un ingreso que ya debió llegar no se da por hecho.
      certeza: o.variable || (o.tipo === 'ingreso' && o.fecha < hoy) ? 'estimado' : 'confirmado',
    });
  }
  // Después de lo ya materializado, las mismas reglas siguen.
  const desde = sumarDias(hoy, DIAS_MATERIALIZACION);
  if (hasta >= desde) {
    for (const p of programadosActivos(ctx)) {
      const fin = p.hasta !== null && p.hasta < hasta ? p.hasta : hasta;
      const inicio = maxFecha(desde, p.desde);
      if (fin < inicio) continue;
      for (const o of expandirProgramados([p], inicio, sumarDias(fin, 1))) {
        agregar({
          tipo: p.tipo === 'ingreso' ? 'ingreso' : p.tarjetaId !== null ? 'tarjeta' : 'compromiso',
          concepto: o.concepto,
          fecha: o.fecha,
          monto: p.tipo === 'ingreso' ? o.monto : -o.monto,
          certeza: p.variable ? 'estimado' : 'confirmado',
        });
      }
    }
  }
  pagosDeTarjetas(ctx).forEach(agregar);
  const nombres = new Map(tarjetasActivas(ctx).map((t) => [t.cuentaId, t.nombre]));
  for (const c of cuotasMsiPendientes(ctx)) {
    agregar({
      tipo: 'meses',
      concepto: nombres.get(c.tarjetaId) ?? '',
      fecha: c.limite,
      monto: -c.monto,
      certeza: 'confirmado',
    });
  }
  for (const d of deudasConPersonas(ctx)) {
    if (d.apartar) {
      agregar({ tipo: 'persona', concepto: d.nombre, fecha: hoy, monto: -d.monto, certeza: 'estimado' });
    }
  }
  return salida.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.monto - b.monto));
}

/** Gasto variable de las semanas completas anteriores a hoy (hasta 90 días), de la más vieja a la más nueva. */
function semanasDeGasto(ctx: Contexto): Centavos[] {
  const { historial } = historialSimulacion(ctx);
  const semanas: Centavos[] = [];
  for (let fin = historial.length; fin >= 7; fin -= 7) {
    semanas.unshift(historial.slice(fin - 7, fin).reduce((s, d) => s + d.consumo, 0));
  }
  return semanas;
}

export interface Pronostico {
  readonly hoy: PlainDate;
  readonly hasta: PlainDate;
  readonly dias: number;
  /** Lo que tienes hoy en tus cuentas (incluye lo apartado). */
  readonly saldo: Centavos;
  readonly apartado: Centavos;
  readonly colchon: Centavos;
  /** `false`: menos de cuatro semanas de gastos; hay que decir que es aproximado. */
  readonly suficiente: boolean;
  readonly gastoDiario: GastoDiario;
  readonly escenarios: Readonly<Record<EscenarioFlujo, ProyeccionFlujo>>;
  readonly eventos: readonly EventoPronostico[];
  /** `se_queda_corto`: aun en el escenario base; `justo`: solo en el conservador, o por debajo del colchón. */
  readonly estado: 'llega_bien' | 'justo' | 'se_queda_corto';
  /** Deuda de tarjetas que se paga después de `hasta`: no está en la proyección y hay que decirlo. */
  readonly tarjetasDespues: Centavos;
  /** Hoy ya falta para lo que E4 aparta: la frase no puede decir «vas bien» aunque la proyección cierre arriba. */
  readonly hoyFalta: boolean;
}

/** Cambia lo que viene antes de proyectar (`simular-cambios`); sin él, es lo que hay. */
export type AjustePronostico = (
  p: Readonly<{ eventos: readonly EventoPronostico[]; gastoDiario: GastoDiario }>,
) => { eventos: readonly EventoPronostico[]; gastoDiario: GastoDiario };

export function pronosticar(ctx: Contexto, dias = 90, ajustar: AjustePronostico = (p) => p): Pronostico {
  if (!Number.isSafeInteger(dias) || dias < 1 || dias > DIAS_MAXIMOS_FLUJO) {
    throw new ErrorDominio('dias_invalidos', `el pronóstico va de 1 a ${DIAS_MAXIMOS_FLUJO} días`);
  }
  materializarOcurrencias(ctx);
  procesarCortes(ctx);
  const hoy = ctx.reloj.hoy();
  const hasta = sumarDias(hoy, dias);
  const { suficiente, ...habitual } = gastoDiarioEscenarios(semanasDeGasto(ctx));
  const { eventos, gastoDiario } = ajustar({ eventos: eventosPorVenir(ctx, hasta), gastoDiario: habitual });
  const saldo = liquidez(ctx);
  const colchon = obtenerColchon(ctx);
  const escenarios = proyectarFlujo({ hoy, dias, saldo, colchon, gasto_diario: gastoDiario, eventos });
  const estado =
    escenarios.base.primer_negativo !== null
      ? 'se_queda_corto'
      : escenarios.conservador.primer_negativo !== null || escenarios.base.primer_bajo_colchon !== null
        ? 'justo'
        : 'llega_bien';
  return {
    hoy,
    hasta,
    dias,
    saldo,
    apartado: saldosApartados(ctx).reduce((s, a) => s + a.saldo, 0),
    colchon,
    suficiente,
    gastoDiario,
    escenarios,
    eventos,
    estado,
    tarjetasDespues: pagosDeTarjetas(ctx)
      .filter((e) => e.fecha > hasta)
      .reduce((s, e) => s - e.monto, 0),
    hoyFalta: calcularLibre(ctx).r.libre < 0,
  };
}

export interface DiaCalendario {
  readonly fecha: PlainDate;
  readonly eventos: readonly EventoPronostico[];
  readonly saldos: Readonly<Record<EscenarioFlujo, Centavos>>;
}

/** El pronóstico día por día; lo vencido va en hoy. */
export function calendario(p: Pronostico): DiaCalendario[] {
  const porDia = new Map<PlainDate, EventoPronostico[]>();
  for (const e of p.eventos) {
    const fecha = maxFecha(e.fecha, p.hoy);
    porDia.set(fecha, [...(porDia.get(fecha) ?? []), e]);
  }
  return Array.from({ length: p.dias + 1 }, (_, i) => {
    const fecha = sumarDias(p.hoy, i);
    const saldos = Object.fromEntries(
      ESCENARIOS_FLUJO.map((k) => [k, p.escenarios[k].serie[i] ?? 0]),
    ) as Record<EscenarioFlujo, Centavos>;
    return { fecha, eventos: porDia.get(fecha) ?? [], saldos };
  });
}

// ——— Lo que tienes y debes fuera de tus cuentas ———

export const TIPOS_ACTIVO = ['inmueble', 'vehiculo', 'inversion', 'negocio', 'otro_bien'] as const;
export const TIPOS_DEUDA = ['hipoteca', 'credito_auto', 'prestamo', 'otra_deuda'] as const;

const Monto0 = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
const Nombre = z.string().trim().min(1).max(80);
const NuevaPartida = z.discriminatedUnion('clase', [
  z.strictObject({
    clase: z.literal('activo'),
    tipo: z.enum(TIPOS_ACTIVO),
    nombre: Nombre,
    monto: Monto0,
  }),
  z.strictObject({
    clase: z.literal('deuda'),
    tipo: z.enum(TIPOS_DEUDA),
    nombre: Nombre,
    monto: Monto0,
    tasaAnualBp: z.int().min(0).max(100_000).nullable().optional(),
    pagoMensual: z.int().min(1).nullable().optional(),
  }),
]);
export type NuevaPartida = z.infer<typeof NuevaPartida>;

function valuar(ctx: Contexto, partidaId: string, monto: Centavos): void {
  ctx.db
    .insert(valuacion)
    .values({
      id: ctx.generarId(),
      partidaId,
      fecha: ctx.reloj.hoy(),
      monto,
      creadoEn: ctx.reloj.ahora(),
    })
    .run();
}

function ultimaValuacion(ctx: Contexto, partidaId: string) {
  return ctx.db
    .select()
    .from(valuacion)
    .where(eq(valuacion.partidaId, partidaId))
    .orderBy(desc(valuacion.creadoEn), desc(valuacion.id))
    .limit(1)
    .get();
}

export function agregarPartida(ctx: Contexto, datos: NuevaPartida): { partidaId: string; deshacer: string } {
  exigirConsentimiento(ctx);
  const r = NuevaPartida.safeParse(datos);
  if (!r.success) throw new ErrorDominio('partida_invalida', 'revisa los datos');
  const d = r.data;
  return enTransaccion(ctx, () => {
    const id = ctx.generarId();
    ctx.db
      .insert(partidaPatrimonio)
      .values({
        id,
        clase: d.clase,
        tipo: d.tipo,
        nombre: d.nombre,
        tasaAnualBp: d.clase === 'deuda' ? (d.tasaAnualBp ?? null) : null,
        pagoMensual: d.clase === 'deuda' ? (d.pagoMensual ?? null) : null,
        creadoEn: ctx.reloj.ahora(),
      })
      .run();
    valuar(ctx, id, d.monto);
    return { partidaId: id, deshacer: `w:${id}:1` };
  });
}

/** «Mi coche ahora vale 180 mil»: guarda el valor de hoy; los anteriores se conservan. */
export function actualizarPartida(
  ctx: Contexto,
  partidaId: string,
  monto: Centavos,
): { anterior: Centavos; deshacer: string } {
  exigirConsentimiento(ctx);
  if (!Monto0.safeParse(monto).success) throw new ErrorDominio('monto_invalido', 'revisa el monto');
  return enTransaccion(ctx, () => {
    const previa = ultimaValuacion(ctx, partidaId);
    if (!previa) throw new ErrorDominio('partida_inexistente', 'eso ya no existe');
    valuar(ctx, partidaId, monto);
    return { anterior: previa.monto, deshacer: `v:${partidaId}:${previa.monto}` };
  });
}

export function deshacerValuacion(ctx: Contexto, partidaId: string, monto: string): void {
  valuar(ctx, partidaId, Monto0.parse(Number(monto)));
}

export interface PartidaDeclarada {
  readonly id: string;
  readonly clase: 'activo' | 'deuda';
  readonly tipo: string;
  readonly nombre: string;
  readonly monto: Centavos;
  readonly tasaAnualBp: number | null;
  readonly pagoMensual: Centavos | null;
  /** Cuándo se dijo ese valor y si ya conviene preguntarlo otra vez. */
  readonly fecha: PlainDate;
  readonly porActualizar: boolean;
}

/** Los bienes, inversiones y créditos que declaró la persona, con su último valor. */
export function listarPartidas(ctx: Contexto): PartidaDeclarada[] {
  const hoy = ctx.reloj.hoy();
  return partidasActivas(ctx).map((p) => ({ ...p, porActualizar: valorViejo(p.fecha, hoy) }));
}

/** Lo que se cambia en la pantalla de un bien o un crédito, todo junto y con un solo «Deshacer». */
export function editarPartida(
  ctx: Contexto,
  partidaId: string,
  cambio: { readonly monto?: Centavos; readonly tasaAnualBp?: number; readonly pagoMensual?: Centavos },
): { deshacer: string } {
  const { monto, ...condiciones } = cambio;
  return enTransaccion(ctx, () => ({
    deshacer: [
      ...(monto === undefined ? [] : [actualizarPartida(ctx, partidaId, monto).deshacer]),
      ...(Object.keys(condiciones).length === 0
        ? []
        : [cambiarCondiciones(ctx, partidaId, condiciones).deshacer]),
    ].join(','),
  }));
}

const enTexto = (n: number | null) => (n === null ? '' : String(n));
const deTexto = (s: string) => (s === '' ? null : z.int().min(0).parse(Number(s)));

/** «Mi hipoteca es al 11 % y pago 8 mil al mes»: solo cambia lo que se dijo. */
export function cambiarCondiciones(
  ctx: Contexto,
  partidaId: string,
  cambio: { readonly tasaAnualBp?: number; readonly pagoMensual?: Centavos },
): { deshacer: string } {
  exigirConsentimiento(ctx);
  const r = z
    .strictObject({
      tasaAnualBp: z.int().min(0).max(100_000).optional(),
      pagoMensual: z.int().min(1).optional(),
    })
    .safeParse(cambio);
  if (!r.success) throw new ErrorDominio('partida_invalida', 'revisa los datos');
  return enTransaccion(ctx, () => {
    const previa = ctx.db.select().from(partidaPatrimonio).where(eq(partidaPatrimonio.id, partidaId)).get();
    if (previa?.clase !== 'deuda') throw new ErrorDominio('partida_inexistente', 'eso ya no existe');
    ctx.db
      .update(partidaPatrimonio)
      .set({
        tasaAnualBp: r.data.tasaAnualBp ?? previa.tasaAnualBp,
        pagoMensual: r.data.pagoMensual ?? previa.pagoMensual,
      })
      .where(eq(partidaPatrimonio.id, partidaId))
      .run();
    return { deshacer: `d:${partidaId}:${enTexto(previa.tasaAnualBp)}:${enTexto(previa.pagoMensual)}` };
  });
}

export function deshacerCondiciones(ctx: Contexto, partidaId: string, tasa: string, pago: string): void {
  ctx.db
    .update(partidaPatrimonio)
    .set({ tasaAnualBp: deTexto(tasa), pagoMensual: deTexto(pago) })
    .where(eq(partidaPatrimonio.id, partidaId))
    .run();
}

export function archivarPartida(ctx: Contexto, partidaId: string, archivada: boolean): void {
  ctx.db
    .update(partidaPatrimonio)
    .set({ archivada: archivada ? 1 : 0 })
    .where(eq(partidaPatrimonio.id, partidaId))
    .run();
}

export function quitarPartida(ctx: Contexto, partidaId: string): { deshacer: string } {
  exigirConsentimiento(ctx);
  archivarPartida(ctx, partidaId, true);
  return { deshacer: `w:${partidaId}:0` };
}

/** Después de estos días conviene preguntar otra vez cuánto vale. */
export const DIAS_VALOR_VIEJO = 180;
const valorViejo = (fecha: PlainDate, hoy: PlainDate) => diferenciaDias(fecha, hoy) > DIAS_VALOR_VIEJO;

interface PartidaLeida {
  readonly id: string;
  readonly clase: 'activo' | 'deuda';
  readonly tipo: string;
  readonly nombre: string;
  readonly monto: Centavos;
  readonly fecha: PlainDate;
  readonly tasaAnualBp: number | null;
  readonly pagoMensual: Centavos | null;
}

function partidasActivas(ctx: Contexto): PartidaLeida[] {
  return ctx.db
    .select()
    .from(partidaPatrimonio)
    .where(eq(partidaPatrimonio.archivada, 0))
    .orderBy(asc(partidaPatrimonio.creadoEn), asc(partidaPatrimonio.id))
    .all()
    .flatMap((p) => {
      const v = ultimaValuacion(ctx, p.id);
      return v
        ? [
            {
              id: p.id,
              clase: p.clase,
              tipo: p.tipo,
              nombre: p.nombre,
              monto: v.monto,
              fecha: v.fecha,
              tasaAnualBp: p.tasaAnualBp,
              pagoMensual: p.pagoMensual,
            },
          ]
        : [];
    });
}

// ——— Patrimonio y autonomía ———

export interface LineaPatrimonio {
  readonly id: string;
  /** Subtipo de la cuenta (`efectivo`, `debito`, `tarjeta_credito`, `persona`…) o tipo de la partida. */
  readonly tipo: string;
  readonly nombre: string;
  readonly monto: Centavos;
  readonly liquido: boolean;
  /** Solo en lo que declaras tú: cuándo dijiste cuánto vale y si ya conviene actualizarlo. */
  readonly valorDe: PlainDate | null;
  readonly porActualizar: boolean;
}

export interface VistaPatrimonio {
  readonly tienes: readonly LineaPatrimonio[];
  readonly debes: readonly LineaPatrimonio[];
  readonly activos: Centavos;
  readonly liquido: Centavos;
  readonly pasivos: Centavos;
  /** Puede ser negativo. */
  readonly neto: Centavos;
  readonly autonomia: {
    /** Días que alcanza sin ingresos; `null` = todavía no se conoce tu gasto. */
    readonly dias: number | null;
    readonly diasEsencial: number | null;
    readonly disponible: Centavos;
    readonly gastoMensual: Centavos;
    readonly gastoMensualEsencial: Centavos;
    /** `false`: menos de 28 días de gastos; hay que decir que es aproximado. */
    readonly suficiente: boolean;
  };
}

/** Lo que se paga aunque se recorte todo lo demás. */
const ESENCIALES = [
  'vivienda',
  'servicios',
  'super',
  'transporte',
  'gasolina',
  'salud',
  'educacion',
  'comisiones_intereses',
] as const;
const DIAS_GASTO = 90;
const DIAS_GASTO_MINIMOS = 7;
const DIAS_GASTO_SUFICIENTES = 28;

/** Gasto promedio de 30 días según los últimos 90 (o los que lleve la persona). */
function gastoMensual(ctx: Contexto): { total: Centavos; esencial: Centavos; dias: number } {
  const ayer = sumarDias(ctx.reloj.hoy(), -1);
  const desde = maxFecha(inicioUso(ctx), sumarDias(ayer, 1 - DIAS_GASTO));
  const dias = Math.max(0, diferenciaDias(desde, ayer) + 1);
  if (dias < DIAS_GASTO_MINIMOS) return { total: 0, esencial: 0, dias };
  // Hacia arriba: ante la duda se gasta de más, no de menos (regla 12).
  const alMes = (monto: Centavos) => Math.ceil((Math.max(0, monto) * 30) / dias);
  return {
    total: alMes(gasto(ctx, desde, ayer, null).total),
    esencial: alMes(gasto(ctx, desde, ayer, ESENCIALES).total),
    dias,
  };
}

export function obtenerPatrimonio(ctx: Contexto): VistaPatrimonio {
  const hoy = ctx.reloj.hoy();
  const lineas = ctx.db
    .select()
    .from(cuenta)
    .where(
      and(eq(cuenta.espacio, 'personal'), inArray(cuenta.naturaleza, ['activo', 'pasivo', 'contraparte'])),
    )
    .orderBy(asc(cuenta.creadaEn), asc(cuenta.id))
    .all()
    .map((c) => ({
      id: c.id,
      tipo: c.subtipo,
      nombre: c.nombre,
      saldo: ctx.libro.saldo(c.id),
      liquido: c.liquida === 1,
      valorDe: null as PlainDate | null,
      porActualizar: false,
    }));
  const partidas = partidasActivas(ctx).map((p) => ({
    id: p.id,
    tipo: p.tipo,
    nombre: p.nombre,
    saldo: p.clase === 'activo' ? p.monto : -p.monto,
    liquido: false,
    valorDe: p.fecha as PlainDate | null,
    porActualizar: valorViejo(p.fecha, hoy),
  }));
  const aLinea = ({ saldo, ...l }: (typeof lineas)[number]): LineaPatrimonio => ({
    ...l,
    monto: Math.abs(saldo),
  });
  const todas = [...lineas, ...partidas];
  const tienes = todas.filter((l) => l.saldo > 0).map(aLinea);
  const debes = todas.filter((l) => l.saldo < 0).map(aLinea);
  const r = patrimonio({ activos: tienes, pasivos: debes });

  const g = gastoMensual(ctx);
  const exigibles =
    tarjetasActivas(ctx).reduce((s, t) => s + Math.max(0, t.saldoRevolvente), 0) +
    deudasConPersonas(ctx).reduce((s, d) => s + d.monto, 0);
  const a = autonomia({
    liquido: liquidez(ctx),
    deudas_exigibles: exigibles,
    gasto_mensual: g.total,
    gasto_mensual_esencial: g.esencial,
  });
  return {
    tienes,
    debes,
    ...r,
    autonomia: {
      dias: a.dias,
      diasEsencial: a.dias_esencial,
      disponible: a.disponible,
      gastoMensual: g.total,
      gastoMensualEsencial: g.esencial,
      suficiente: g.dias >= DIAS_GASTO_SUFICIENTES,
    },
  };
}

// ——— Plan de deudas ———

export interface DeudaVista {
  readonly id: string;
  readonly tipo: 'tarjeta' | 'persona' | 'credito';
  readonly nombre: string;
  readonly saldo: Centavos;
  /** `null`: no se conoce; el plan la cuenta sin intereses y hay que decirlo. */
  readonly tasaAnualBp: number | null;
  readonly pagoMinimo: Centavos | null;
}

export interface VistaPlanDeudas {
  readonly deudas: readonly DeudaVista[];
  readonly total: Centavos;
  readonly pagoMensual: Centavos;
  /** Lo que ya pagas cada mes en tus créditos: con menos no alcanza. */
  readonly pagosMinimos: Centavos;
  readonly estrategias: Readonly<Record<EstrategiaDeudas, ResultadoPlanDeudas>>;
  /** Deudas sin tasa conocida: con ellas los intereses salen de menos. */
  readonly sinTasa: readonly string[];
}

/** Todo lo que se debe hoy fuera de los meses sin intereses, que ya tienen su calendario. */
export function listarDeudas(ctx: Contexto): DeudaVista[] {
  return [
    ...tarjetasActivas(ctx)
      .filter((t) => t.saldoRevolvente > 0)
      .map((t) => ({
        id: t.cuentaId,
        tipo: 'tarjeta' as const,
        nombre: t.nombre,
        saldo: t.saldoRevolvente,
        tasaAnualBp: t.tasaAnualBp,
        pagoMinimo: null,
      })),
    ...deudasConPersonas(ctx).map((d) => ({
      id: d.id,
      tipo: 'persona' as const,
      nombre: d.nombre,
      saldo: d.monto,
      tasaAnualBp: 0,
      pagoMinimo: null,
    })),
    ...partidasActivas(ctx)
      .filter((p) => p.clase === 'deuda' && p.monto > 0)
      .map((p) => ({
        id: p.id,
        tipo: 'credito' as const,
        nombre: p.nombre,
        saldo: p.monto,
        tasaAnualBp: p.tasaAnualBp,
        pagoMinimo: p.pagoMensual,
      })),
  ];
}

const sumarMinimos = (deudas: readonly DeudaVista[]): Centavos =>
  deudas.reduce((s, d) => s + Math.min(d.pagoMinimo ?? 0, d.saldo), 0);

const CIEN_PESOS = 10_000;

/** Con cuánto al mes empezar a comparar: lo que ya pagas en tus créditos más un doceavo de lo demás, en cientos. */
export function pagoDeReferencia(ctx: Contexto): Centavos {
  const deudas = listarDeudas(ctx);
  const sinPago = deudas.reduce((s, d) => s + (d.pagoMinimo === null ? d.saldo : 0), 0);
  return Math.ceil((sumarMinimos(deudas) + Math.ceil(sinPago / 12)) / CIEN_PESOS) * CIEN_PESOS;
}

/** Compara las dos formas de pagar con el mismo dinero al mes. */
export function planDeDeudas(ctx: Contexto, pagoMensual: Centavos): VistaPlanDeudas {
  const deudas = listarDeudas(ctx);
  const entrada: DeudaPlan[] = deudas.map((d) => ({
    id: d.id,
    saldo: d.saldo,
    tasa_anual_bp: d.tasaAnualBp ?? 0,
    pago_minimo: d.pagoMinimo ?? 0,
  }));
  const iva = ivaDeIntereses(ctx);
  const correr = (estrategia: EstrategiaDeudas) =>
    planDeudas({ deudas: entrada, presupuesto_mensual: pagoMensual, estrategia, iva_interes_bp: iva });
  return {
    deudas,
    total: deudas.reduce((s, d) => s + d.saldo, 0),
    pagoMensual,
    pagosMinimos: sumarMinimos(deudas),
    estrategias: { avalancha: correr('avalancha'), bola_de_nieve: correr('bola_de_nieve') },
    sinTasa: deudas.filter((d) => d.tasaAnualBp === null).map((d) => d.id),
  };
}
