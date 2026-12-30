import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  ErrorDominio,
  construirConciliacion,
  construirMsiExistente,
  construirSaldoInicial,
  corteDe,
  proximasFechas,
  sumarDias,
  validarTarjeta,
  type Centavos,
  type PlainDate,
  type Regla,
  type TarjetaCredito,
} from '@cartera/core';
import { CUENTAS_SISTEMA, esquema } from '@cartera/datos';
import { ReglaRecurrente, type ContextoPaso, type CuentaContexto } from '@cartera/nlu';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { colchonSugerido, marcarIngresoVariable } from './ajustes';
import { crearAvisoMsiDoble } from './avisos';
import { cuentasPropias, idCategoriaDe, insertarCuenta, type CuentaPropia } from './catalogo';
import { enTransaccion, type Contexto } from './contexto';
import { obtenerHoy } from './hoy';
import { desactivarProgramado, insertarProgramado, validarRegla } from './programados';
import { tarjetaPorId } from './tarjetas';

const { cuenta, programado, tarjeta, planMsi, transaccion } = esquema;

const Monto = z.int().min(1).max(Number.MAX_SAFE_INTEGER);
const Saldo = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
const Nombre = z.string().trim().min(1).max(60);
const Ultimos4 = z.string().regex(/^\d{4}$/);

function validar<T>(forma: z.ZodType<T>, valor: unknown, codigo: string): T {
  const r = forma.safeParse(valor);
  if (!r.success) throw new ErrorDominio(codigo, 'revisa los datos');
  return r.data;
}

/** `saldo_inicial` contra `capital:saldos_iniciales` (`02 §3`, `04 §4` caso 11). `saldo` con signo del libro. */
export function registrarSaldoInicial(
  ctx: Contexto,
  cuentaId: string,
  saldo: Centavos,
  fecha: PlainDate,
): void {
  if (saldo === 0) return;
  const m = construirSaldoInicial({ cuenta: cuentaId, capital: CUENTAS_SISTEMA.saldosIniciales, saldo });
  ctx.libro.registrar({
    tipo: m.tipo,
    fecha,
    origen: 'manual',
    claveIdempotencia: `saldo_inicial:${cuentaId}`,
    asientos: m.asientos,
  });
}

// ——— «O dímelo» de cada paso (Ola 7 §7, `06 §13`) ———

const TIPO_EN_CONTEXTO: Partial<Record<CuentaPropia['subtipo'], CuentaContexto['tipo']>> = {
  efectivo: 'efectivo',
  debito: 'debito',
  billetera: 'billetera',
  tarjeta_credito: 'credito',
};

/**
 * Contexto del intérprete para leer lo que se dice en un paso del onboarding: las cuentas que la persona ya dio de
 * alta (en O3 suele no haber ninguna). `interpretarPaso` le suma el catálogo de instituciones. Sin texto ni cifras.
 */
export function contextoPasoOnboarding(ctx: Contexto): ContextoPaso {
  const cuentas: CuentaContexto[] = [];
  for (const c of cuentasPropias(ctx)) {
    const tipo = TIPO_EN_CONTEXTO[c.subtipo];
    if (tipo) cuentas.push({ tipo, alias: c.alias, espacio: 'personal' });
  }
  return { fecha_referencia: ctx.reloj.hoy(), espacios: ['personal'], cuentas };
}

// ——— O7 · Colchón ———

export interface ColchonInicial {
  /** 10 % del ingreso del periodo (`colchonSugerido`). */
  readonly sugerido: Centavos;
  /** Lo que se deja escrito en el campo; `null` si el sugerido dejaría a la persona sin dinero libre hoy. */
  readonly prellenar: Centavos | null;
}

/**
 * O7: el 10 % solo se deja escrito si cabe en lo que hoy queda libre. Si no, el primer «Hoy» abriría en $0 con
 * «te faltan», por un colchón que la persona no pidió: el campo queda vacío y la sugerencia pasa a «cuando cobres».
 */
export function colchonInicial(ctx: Contexto): ColchonInicial {
  const sugerido = colchonSugerido(ctx);
  const hoy = obtenerHoy(ctx);
  const cabe = hoy.faltante === 0 && sugerido < hoy.libre + hoy.colchon;
  return { sugerido, prellenar: sugerido > 0 && cabe ? sugerido : null };
}

// ——— O3 · Ingreso ———

/** Chips de O3 (`02 §3`). "Varía" → `configurarIngresoVariable`. */
export const FRECUENCIAS_INGRESO = ['quincena', 'semanal', 'catorcenal', 'mensual', 'varia'] as const;

export const EntradaIngreso = z.strictObject({
  concepto: Nombre.default('quincena'),
  monto: Monto,
  regla: ReglaRecurrente,
  /** A dónde llega; `null` = cualquiera. */
  cuentaId: z.string().nullable().default(null),
  categoria: z.string().default('sueldo'),
});
export type EntradaIngreso = Omit<z.input<typeof EntradaIngreso>, 'regla'> & { regla: Regla };

/** "Próximo pago precalculado" de O3. */
export function proximoPago(regla: Regla, hoy: PlainDate): PlainDate | null {
  return proximasFechas(validarRegla(regla), hoy, 1)[0] ?? null;
}

/**
 * O3: el ingreso principal como programado con `define_horizonte = 1`, desde hoy. Reemplaza al anterior (lo
 * desactiva) y apaga el modo ingreso variable.
 */
export function configurarIngreso(ctx: Contexto, entrada: EntradaIngreso): string {
  exigirConsentimiento(ctx);
  const e = validar(EntradaIngreso, entrada, 'ingreso_invalido');
  return enTransaccion(ctx, () => {
    desactivarIngresoPrincipal(ctx);
    marcarIngresoVariable(ctx, false);
    return insertarProgramado(ctx, {
      tipo: 'ingreso',
      concepto: e.concepto,
      monto: e.monto,
      regla: e.regla as Regla,
      desde: ctx.reloj.hoy(),
      cuentaId: e.cuentaId,
      categoriaCuentaId: idCategoriaDe(ctx, e.categoria, 'ingreso'),
      defineHorizonte: true,
    });
  });
}

/** O3 "Varía" o saltar: modo ingreso variable (E3.3 con 30 días). */
export function configurarIngresoVariable(ctx: Contexto): void {
  exigirConsentimiento(ctx);
  enTransaccion(ctx, () => {
    desactivarIngresoPrincipal(ctx);
    marcarIngresoVariable(ctx, true);
  });
}

function desactivarIngresoPrincipal(ctx: Contexto): void {
  ctx.db
    .update(programado)
    .set({ activo: 0 })
    .where(and(eq(programado.defineHorizonte, 1), eq(programado.activo, 1)))
    .run();
}

// ——— O4 · Cuentas ———

export const EntradaCuenta = z.strictObject({
  subtipo: z.enum(['efectivo', 'debito', 'billetera', 'ahorro']),
  nombre: Nombre,
  saldo: Saldo,
  alias: z.array(z.string()).default([]),
  ultimos4: Ultimos4.optional(),
  institucion: z.string().optional(),
});
export type EntradaCuenta = z.input<typeof EntradaCuenta>;

/** Cuenta con su saldo inicial; quien llama abre la transacción. */
function insertarCuentaConSaldo(ctx: Contexto, e: z.output<typeof EntradaCuenta>): string {
  const id = insertarCuenta(ctx, {
    naturaleza: 'activo',
    subtipo: e.subtipo,
    nombre: e.nombre,
    liquida: e.subtipo === 'ahorro' ? 0 : 1,
    ultimos4: e.ultimos4 ?? null,
    institucion: e.institucion ?? null,
    alias: [e.nombre, ...(e.subtipo === 'efectivo' ? ['efectivo'] : []), ...e.alias],
  });
  registrarSaldoInicial(ctx, id, e.saldo, ctx.reloj.hoy());
  return id;
}

/** O4: efectivo ("¿cuánto traes ahorita?"), débito, billetera o ahorro, con su saldo inicial. */
export function agregarCuenta(ctx: Contexto, entrada: EntradaCuenta): string {
  exigirConsentimiento(ctx);
  const e = validar(EntradaCuenta, entrada, 'cuenta_invalida');
  return enTransaccion(ctx, () => insertarCuentaConSaldo(ctx, e));
}

/** O4 mínimo: el efectivo. */
export function agregarEfectivo(ctx: Contexto, saldo: Centavos, nombre = 'Efectivo'): string {
  return agregarCuenta(ctx, { subtipo: 'efectivo', nombre, saldo });
}

/**
 * O4 «Sí» en la tarjeta «Entendí» (Ola 7 §7): el efectivo y las cuentas que la persona dijo de una vez, todo o
 * nada (una sola transacción: si una no vale, no queda ninguna a medias). Devuelve los ids en el mismo orden,
 * con el del efectivo primero si lo hubo.
 */
export function agregarCuentasDichas(
  ctx: Contexto,
  dichas: { efectivo: Centavos | null; cuentas: readonly EntradaCuenta[] },
): string[] {
  exigirConsentimiento(ctx);
  const entradas = [
    ...(dichas.efectivo === null
      ? []
      : [{ subtipo: 'efectivo', nombre: 'Efectivo', saldo: dichas.efectivo } satisfies EntradaCuenta]),
    ...dichas.cuentas,
  ].map((c) => validar(EntradaCuenta, c, 'cuenta_invalida'));
  if (entradas.length === 0) throw new ErrorDominio('cuenta_invalida', 'no hay cuentas que agregar');
  return enTransaccion(ctx, () => entradas.map((e) => insertarCuentaConSaldo(ctx, e)));
}

/** Deshacer de una cuenta o persona agregada hablando (token `b:<cuenta>`): la quita si no tiene más movimientos. */
export function deshacerCuentaDicha(ctx: Contexto, cuentaId: string): void {
  enTransaccion(ctx, () => {
    const inicial = ctx.db
      .select({ id: transaccion.id })
      .from(transaccion)
      .where(eq(transaccion.claveIdempotencia, `saldo_inicial:${cuentaId}`))
      .get();
    if (inicial) ctx.libro.anular(inicial.id);
    if (ctx.libro.saldo(cuentaId) !== 0)
      throw new ErrorDominio('cuenta_en_uso', 'esa cuenta ya tiene otros movimientos');
    ctx.db.update(cuenta).set({ archivada: 1 }).where(eq(cuenta.id, cuentaId)).run();
  });
}

const MsiPrevio = z.strictObject({
  mensualidad: Monto,
  restantes: z.int().min(1).max(48),
  descripcion: z.string().optional(),
});

/**
 * E6.1 plan que ya existía (caso 6c, E6-06): una subcuenta `msi` por compra con lo que falta, contra
 * `capital:saldos_iniciales`; la primera cuota en el primer corte estrictamente posterior a hoy.
 */
function registrarPlanesExistentes(
  ctx: Contexto,
  tarjetaId: string,
  nombreTarjeta: string,
  ciclo: TarjetaCredito,
  msiPrevios: readonly z.infer<typeof MsiPrevio>[],
  hoy: PlainDate,
): string[] {
  const primerCorte = corteDe(ciclo, sumarDias(hoy, 1));
  const yaHabia = ctx.db
    .select({ id: planMsi.id })
    .from(planMsi)
    .where(eq(planMsi.tarjetaId, tarjetaId))
    .all().length;
  return msiPrevios.map((m, i) => {
    const cuentaMsi = insertarCuenta(ctx, {
      naturaleza: 'pasivo',
      subtipo: 'msi',
      nombre: m.descripcion ?? `${nombreTarjeta} · meses ${yaHabia + i + 1}`,
      padreId: tarjetaId,
    });
    const mov = construirMsiExistente({
      cuentaMsi,
      capital: CUENTAS_SISTEMA.saldosIniciales,
      mensualidad: m.mensualidad,
      restantes: m.restantes,
    });
    const { transaccion } = ctx.libro.registrar({
      tipo: mov.tipo,
      fecha: hoy,
      origen: 'manual',
      claveIdempotencia: `saldo_inicial:${cuentaMsi}`,
      asientos: mov.asientos,
    });
    const planId = ctx.generarId();
    ctx.db
      .insert(planMsi)
      .values({
        id: planId,
        tarjetaId,
        cuentaMsiId: cuentaMsi,
        transaccionAltaId: transaccion.id,
        origenAlta: 'existente',
        monto: m.mensualidad * m.restantes,
        meses: m.restantes,
        fechaCompra: null,
        primerCorte,
      })
      .run();
    return planId;
  });
}

export const EntradaTarjeta = z
  .strictObject({
    nombre: Nombre,
    ultimos4: Ultimos4.optional(),
    institucion: z.string().optional(),
    alias: z.array(z.string()).default([]),
    diaCorte: z.int().min(1).max(31),
    diaLimitePago: z.int().min(1).max(31).optional(),
    diasParaPagar: z.int().min(1).max(60).optional(),
    limiteCredito: Monto,
    modo: z.enum(['totalero', 'plan']),
    /** "¿Cuánto debes hoy en esta tarjeta?" Obligatorio: sin saldo la tarjeta no se crea (`02 §3.1`). */
    saldo: Saldo,
    /** Compras a meses que ya tenías (E6-06). */
    msiPrevios: z.array(MsiPrevio).default([]),
    /** "¿El saldo que me diste ya incluye lo que te falta de esos meses?" */
    saldoIncluyeMsi: z.enum(['si', 'no', 'no_se']).optional(),
  })
  .refine((t) => (t.diaLimitePago === undefined) !== (t.diasParaPagar === undefined), {
    message: 'día límite o días para pagar, uno de los dos',
  })
  .refine((t) => t.msiPrevios.length === 0 || t.saldoIncluyeMsi !== undefined, {
    message: 'falta saber si el saldo incluye los meses',
  });
export type EntradaTarjeta = z.input<typeof EntradaTarjeta>;

export interface TarjetaCreada {
  readonly cuentaId: string;
  readonly planes: readonly string[];
  /** Deuda revolvente registrada (el saldo, menos los meses si "Sí, ya lo incluye"). */
  readonly saldoRevolvente: Centavos;
}

/**
 * O4 · tarjeta de crédito completa (`02 §3.1`): ciclo, límite, modo, saldo obligatorio y MSI que ya existían.
 * Con "Sí, ya lo incluye" los meses se restan del saldo; con "No" o "No sé" no (puede contar de más, nunca de
 * menos) y "No sé" deja un aviso de una sola vez en Hoy (CA-M2-12). `alta` = hoy (E5.3).
 */
export function agregarTarjetaCredito(ctx: Contexto, entrada: EntradaTarjeta): TarjetaCreada {
  exigirConsentimiento(ctx);
  const e = validar(EntradaTarjeta, entrada, 'tarjeta_invalida');
  const ciclo: TarjetaCredito =
    e.diasParaPagar !== undefined
      ? { diaCorte: e.diaCorte, diasParaPagar: e.diasParaPagar }
      : { diaCorte: e.diaCorte, diaLimitePago: e.diaLimitePago as number };
  validarTarjeta(ciclo);
  const hoy = ctx.reloj.hoy();
  const totalMsi = e.msiPrevios.reduce((s, m) => s + m.mensualidad * m.restantes, 0);
  const saldoRevolvente = e.saldoIncluyeMsi === 'si' ? Math.max(0, e.saldo - totalMsi) : e.saldo;

  return enTransaccion(ctx, () => {
    const cuentaId = insertarCuenta(ctx, {
      naturaleza: 'pasivo',
      subtipo: 'tarjeta_credito',
      nombre: e.nombre,
      ultimos4: e.ultimos4 ?? null,
      institucion: e.institucion ?? null,
      alias: [e.nombre, ...e.alias],
    });
    ctx.db
      .insert(tarjeta)
      .values({
        cuentaId,
        diaCorte: e.diaCorte,
        diasParaPagar: e.diasParaPagar ?? null,
        diaLimitePago: e.diaLimitePago ?? null,
        limiteCredito: e.limiteCredito,
        modo: e.modo,
        alta: hoy,
      })
      .run();
    registrarSaldoInicial(ctx, cuentaId, -saldoRevolvente, hoy);

    const planes = registrarPlanesExistentes(ctx, cuentaId, e.nombre, ciclo, e.msiPrevios, hoy);
    if (planes.length > 0 && e.saldoIncluyeMsi === 'no_se') crearAvisoMsiDoble(ctx, cuentaId, e.nombre);
    return { cuentaId, planes, saldoRevolvente };
  });
}

export const EntradaMsiQueYaTenia = z.strictObject({
  msiPrevios: z.array(MsiPrevio).min(1),
  /** "¿El saldo de esta tarjeta en la app ya incluye lo que te falta de esos meses?" */
  saldoIncluyeMsi: z.enum(['si', 'no', 'no_se']),
});
export type EntradaMsiQueYaTenia = z.input<typeof EntradaMsiQueYaTenia>;

export interface MsiAgregados {
  readonly planes: readonly string[];
  /** Deuda revolvente después de agregarlos (negativa = saldo a favor). */
  readonly saldoRevolvente: Centavos;
}

/**
 * "Agregar meses que ya tenía" en una tarjeta que ya existe (`02 §8`): las mismas reglas que en O4 (E6-06). Con
 * "Sí, ya lo incluye" lo que falta de esos meses sale de la deuda revolvente con una conciliación (caso 22), hasta
 * dejarla en cero: nunca crea saldo a favor. Con "No" o "No sé" la deuda no baja (puede contar de más, nunca de
 * menos) y "No sé" deja el aviso de una sola vez en Hoy.
 */
export function agregarMsiQueYaTenia(
  ctx: Contexto,
  tarjetaId: string,
  entrada: EntradaMsiQueYaTenia,
): MsiAgregados {
  exigirConsentimiento(ctx);
  const e = validar(EntradaMsiQueYaTenia, entrada, 'msi_invalido');
  return enTransaccion(ctx, () => {
    const t = tarjetaPorId(ctx, tarjetaId);
    const hoy = ctx.reloj.hoy();
    const planes = registrarPlanesExistentes(ctx, tarjetaId, t.nombre, t.ciclo, e.msiPrevios, hoy);
    let saldoRevolvente = t.saldoRevolvente;
    if (e.saldoIncluyeMsi === 'si') {
      const totalMsi = e.msiPrevios.reduce((s, m) => s + m.mensualidad * m.restantes, 0);
      const mover = Math.min(totalMsi, Math.max(0, t.saldoRevolvente));
      if (mover > 0) {
        const m = construirConciliacion({
          cuenta: tarjetaId,
          capital: CUENTAS_SISTEMA.ajusteConciliacion,
          saldoLibro: -t.saldoRevolvente,
          saldoReal: -(t.saldoRevolvente - mover),
        });
        ctx.libro.registrar({
          tipo: m.tipo,
          fecha: hoy,
          origen: 'manual',
          claveIdempotencia: `conciliacion:${ctx.generarId()}`,
          asientos: m.asientos,
        });
        saldoRevolvente = t.saldoRevolvente - mover;
      }
    }
    if (e.saldoIncluyeMsi === 'no_se') crearAvisoMsiDoble(ctx, tarjetaId, t.nombre);
    return { planes, saldoRevolvente };
  });
}

// ——— O5 · Pagos fijos ———

/** Chips de O5 (`02 §3`): luz, agua y gas son de monto variable. La tanda formal llega en M8. */
export const PAGOS_FIJOS_SUGERIDOS = [
  { clave: 'renta', concepto: 'renta', categoria: 'vivienda', variable: false },
  { clave: 'luz', concepto: 'luz', categoria: 'servicios', variable: true },
  { clave: 'agua', concepto: 'agua', categoria: 'servicios', variable: true },
  { clave: 'gas', concepto: 'gas', categoria: 'servicios', variable: true },
  { clave: 'internet', concepto: 'internet', categoria: 'servicios', variable: false },
  { clave: 'celular', concepto: 'celular', categoria: 'servicios', variable: false },
  { clave: 'gimnasio', concepto: 'gimnasio', categoria: 'deporte', variable: false },
  { clave: 'streaming', concepto: 'streaming', categoria: 'suscripciones', variable: false },
  { clave: 'tanda', concepto: 'tanda', categoria: null, variable: false },
] as const;

export const EntradaPagoFijo = z.strictObject({
  concepto: Nombre,
  monto: Monto,
  regla: z.unknown(),
  categoria: z.string().nullable().default(null),
  cuentaId: z.string().nullable().default(null),
  variable: z.boolean().default(false),
  hasta: z.string().nullable().default(null),
});
export type EntradaPagoFijo = Omit<z.input<typeof EntradaPagoFijo>, 'regla'> & { regla: Regla };

/** Un pago fijo ya validado como programado de egreso desde hoy; quien llama abre la transacción. */
function insertarPagoFijo(ctx: Contexto, e: z.output<typeof EntradaPagoFijo>, regla: Regla): string {
  return insertarProgramado(ctx, {
    tipo: 'egreso',
    concepto: e.concepto,
    monto: e.monto,
    regla,
    desde: ctx.reloj.hoy(),
    hasta: e.hasta,
    cuentaId: e.cuentaId,
    categoriaCuentaId: e.categoria ? idCategoriaDe(ctx, e.categoria, 'gasto') : null,
    variable: e.variable,
  });
}

/** O5: un pago fijo como programado de egreso desde hoy (sus ocurrencias se materializan en Hoy). */
export function agregarPagoFijo(ctx: Contexto, entrada: EntradaPagoFijo): string {
  exigirConsentimiento(ctx);
  const e = validar(EntradaPagoFijo, entrada, 'pago_fijo_invalido');
  return enTransaccion(ctx, () => insertarPagoFijo(ctx, e, validarRegla(e.regla)));
}

/**
 * O5 «Sí» en la tarjeta «Entendí» (Ola 7 §7): los pagos fijos que la persona dijo de una vez, todos o ninguno
 * (una sola transacción). Devuelve los ids en el mismo orden.
 */
export function agregarPagosFijosDichos(ctx: Contexto, pagos: readonly EntradaPagoFijo[]): string[] {
  exigirConsentimiento(ctx);
  if (pagos.length === 0) throw new ErrorDominio('pago_fijo_invalido', 'no hay pagos que agregar');
  const validos = pagos.map((p) => {
    const e = validar(EntradaPagoFijo, p, 'pago_fijo_invalido');
    return { e, regla: validarRegla(e.regla) };
  });
  return enTransaccion(ctx, () => validos.map(({ e, regla }) => insertarPagoFijo(ctx, e, regla)));
}

/** O5: quita un pago fijo recién agregado (lo desactiva; sus ocurrencias dejan de apartarse en E4). */
export function quitarPagoFijo(ctx: Contexto, programadoId: string): void {
  exigirConsentimiento(ctx);
  enTransaccion(ctx, () => desactivarProgramado(ctx, programadoId));
}
