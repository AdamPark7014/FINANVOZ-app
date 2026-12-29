/**
 * Movimientos desde un CSV del banco (`07 §8.1`): se leen en el teléfono, se comparan con lo que ya tienes (E9.3) y la
 * persona confirma antes de guardar. El archivo no se conserva ni sale del teléfono.
 */
import { and, asc, eq, gte, inArray, like, lte } from 'drizzle-orm';
import {
  completarConEstado,
  construirGasto,
  construirIngreso,
  construirPagoRecibidoPendiente,
  construirPagoTarjeta,
  construirRetiroEfectivo,
  diferenciaDias,
  ErrorDominio,
  leerMovimientosCsv,
  leerTablaCsv,
  reconocerColumnas,
  sumarDias,
  type ColumnasCsv,
  type DecisionRenglon,
  type MovimientoCsv,
  type MovimientoPropuesto,
  type PlainDate,
} from '@cartera/core';
import { CUENTAS_SISTEMA, esquema, idCategoria } from '@cartera/datos';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { cuentaEfectivo, internos, vigenteDe } from './capturas';
import { liberarOcurrencias } from './cobertura';
import { enTransaccion, type Contexto } from './contexto';
import { procesarCortes, recalcularCortesDesde } from './cortes';
import { candidatos, moverDePuente } from './estados-cuenta';
import { trasRegistrar } from './formulario';

const { captura, cuenta, asiento, transaccionVigente: tv } = esquema;

export interface RenglonImportado extends MovimientoCsv {
  /** Slug con que se guardaría un gasto; `null` en una entrada. */
  readonly categoria: string | null;
}

export interface AnalisisCsv {
  readonly cuentaId: string;
  readonly nuevos: readonly RenglonImportado[];
  readonly dudosos: readonly (RenglonImportado & {
    readonly existente: {
      readonly fecha: PlainDate;
      readonly descripcion: string | null;
      readonly monto: number;
    };
  })[];
  readonly yaLosTenias: number;
  /** De antes de que agregaras la cuenta: ya están en el saldo con que la diste de alta. */
  readonly anteriores: number;
  readonly sinLeer: number;
  readonly fechasDudosas: boolean;
  readonly signoDudoso: boolean;
}

export type LecturaImportacion =
  /** No se reconoció el encabezado: la persona dice qué es cada columna. */
  | { readonly tipo: 'elegir_columnas'; readonly muestra: readonly (readonly string[])[] }
  | { readonly tipo: 'vacio' }
  | { readonly tipo: 'listo'; readonly analisis: AnalisisCsv };

interface Plan {
  readonly fila: typeof cuenta.$inferSelect;
  readonly movimientos: readonly MovimientoCsv[];
  readonly decisiones: readonly DecisionRenglon[];
  readonly existentes: ReturnType<typeof candidatos>;
  readonly huellas: readonly string[];
  readonly lectura: ReturnType<typeof leerMovimientosCsv>;
}

const SUBTIPOS = new Set(['debito', 'billetera', 'ahorro', 'tarjeta_credito']);

/**
 * El n-ésimo movimiento de ese día y ese monto en la cuenta: así un archivo que se encima con otro no repite nada,
 * y dos cafés iguales del mismo día siguen siendo dos. Sin descripción: es texto de la persona.
 */
function huellasDe(cuentaId: string, movimientos: readonly MovimientoCsv[]): string[] {
  const vistos = new Map<string, number>();
  return movimientos.map((m) => {
    const base = `csv:${cuentaId}:${m.fecha}:${m.sentido === 'salida' ? '-' : '+'}${m.monto}`;
    const n = (vistos.get(base) ?? 0) + 1;
    vistos.set(base, n);
    return `${base}:${n}`;
  });
}

/** El día de su saldo inicial; una cuenta dada de alta en ceros no lo tiene y vale el día en que se creó. */
function altaDe(ctx: Contexto, fila: typeof cuenta.$inferSelect): PlainDate {
  return (
    ctx.db
      .select({ fecha: tv.fecha })
      .from(tv)
      .innerJoin(asiento, eq(asiento.transaccionId, tv.id))
      .where(and(eq(asiento.cuentaId, fila.id), eq(tv.tipo, 'saldo_inicial')))
      .orderBy(asc(tv.fecha))
      .get()?.fecha ??
    ctx.reloj.fechaDe?.(fila.creadaEn) ??
    ctx.reloj.hoy()
  );
}

function preparar(
  ctx: Contexto,
  texto: string,
  cuentaId: string,
  columnas: ColumnasCsv | undefined,
): Exclude<LecturaImportacion, { tipo: 'listo' }> | Plan {
  const fila = ctx.db.select().from(cuenta).where(eq(cuenta.id, cuentaId)).get();
  if (!fila || !SUBTIPOS.has(fila.subtipo) || fila.archivada === 1) {
    throw new ErrorDominio('cuenta_no_importable', 'elige una cuenta de banco o una tarjeta');
  }
  const filas = leerTablaCsv(texto);
  if (filas.length === 0) return { tipo: 'vacio' };
  const c = columnas ?? reconocerColumnas(filas);
  if (!c) return { tipo: 'elegir_columnas', muestra: filas.slice(0, 8) };
  const lectura = leerMovimientosCsv(filas, c, {
    hoy: ctx.reloj.hoy(),
    esTarjeta: fila.subtipo === 'tarjeta_credito',
  });
  const { movimientos } = lectura;
  if (movimientos.length === 0) return { tipo: 'vacio' };

  const huellas = huellasDe(cuentaId, movimientos);
  const previas = new Map(
    ctx.db
      .select({ huella: captura.huella, estado: captura.estado, tx: captura.transaccionId })
      .from(captura)
      .where(and(eq(captura.fuente, 'estado_cuenta'), like(captura.huella, `csv:${cuentaId}:%`)))
      .all()
      .map((f) => [f.huella, f]),
  );
  // Lo que se importó y luego se borró se vuelve a ofrecer; lo que la persona quitó de la lista, no.
  const liberados = new Set<string>();
  const revisados = new Set(
    movimientos
      .filter((m) => {
        const p = previas.get(huellas[m.indice] as string);
        if (p === undefined) return false;
        if (p.estado === 'descartada') return true;
        const vigente = vigenteDe(ctx, p.tx);
        if (vigente === null) return false;
        if (!volvioAlPuente(ctx, vigente, cuentaId)) return true;
        liberados.add(vigente);
        return false;
      })
      .map((m) => m.indice),
  );
  const alta = altaDe(ctx, fila);
  const fechas = movimientos.map((m) => m.fecha).sort();
  const existentes = candidatos(
    ctx,
    cuentaId,
    sumarDias(fechas[0] as PlainDate, -2),
    sumarDias(fechas.at(-1) as PlainDate, 2),
    liberados,
  );
  const decisiones = completarConEstado({
    tarjeta: cuentaId,
    movimientos: movimientos.map((m) => ({ ...m, tipo: m.sentido === 'salida' ? 'cargo' : 'abono' })),
    existentes,
    revisados,
    alta,
  }).map((d): DecisionRenglon => {
    // Una entrada del mismo día del alta quizá ya estaba en ese saldo: no se cuenta dos veces (regla 12).
    const m = movimientos[d.indice] as MovimientoCsv;
    return d.decision === 'nuevo' && m.sentido === 'entrada' && m.fecha === alta
      ? { indice: d.indice, decision: 'anterior' }
      : d;
  });
  return { fila, movimientos, decisiones, existentes, huellas, lectura };
}

/**
 * Tras «Deshacer», lo que la importación había pasado a esta cuenta vuelve a su cuenta puente (o a «en camino»): ya
 * no está aquí, así que el archivo lo ofrece otra vez. Lo que la persona cambió a otra cuenta suya sigue revisado.
 */
function volvioAlPuente(ctx: Contexto, transaccionId: string, cuentaId: string): boolean {
  const cuentas = internos.asientosDe(ctx, transaccionId).map((a) => a.cuentaId);
  const puentes: string[] = [
    CUENTAS_SISTEMA.porAsignar,
    CUENTAS_SISTEMA.porAsignarEntradas,
    CUENTAS_SISTEMA.transito,
  ];
  return !cuentas.includes(cuentaId) && cuentas.some((c) => puentes.includes(c));
}

/** «PAGO TARJETA DE CREDITO», «PAGO TDC», «SU PAGO GRACIAS»: el renglón dice que es el pago de una tarjeta. */
const PAGO_DE_TARJETA = /\b(pago|spei|transferencia|gracias)\b/i;
const PAGO_A_TARJETA = /\bpago\b.*\b(tarjeta|tdc|t\.?d\.?c|cr[eé]dito)\b|\b(tarjeta|tdc)\b.*\bpago\b/i;
/** Días entre que el banco descuenta el pago y la tarjeta lo muestra. */
const DIAS_PAREJA_PAGO = 3;
const LIQUIDAS = new Set(['debito', 'billetera', 'ahorro']);

/**
 * La otra mitad de un pago de tarjeta que ya entró por el otro archivo (caso 17 y E9.4): el mismo monto, a tres
 * días o menos, y el renglón dice que es un pago. Sin eso, o si hay dos candidatos igual de cerca, no hay pareja
 * y se cuenta de más (regla 12).
 */
function mitadDelPago(
  ctx: Contexto,
  fila: Plan['fila'],
  m: MovimientoCsv,
): {
  readonly id: string;
  readonly tarjeta: string;
  readonly origen: string;
  readonly fechaTarjeta: PlainDate;
} | null {
  const esTarjeta = fila.subtipo === 'tarjeta_credito';
  if (esTarjeta ? m.sentido !== 'entrada' || !PAGO_DE_TARJETA.test(m.descripcion) : m.sentido !== 'salida')
    return null;
  if (!esTarjeta && !PAGO_A_TARJETA.test(m.descripcion)) return null;
  const filas = ctx.db
    .select({ id: tv.id, fecha: tv.fecha, tipo: tv.tipo, comercio: tv.comercio })
    .from(tv)
    .where(
      and(
        gte(tv.fecha, sumarDias(m.fecha, -DIAS_PAREJA_PAGO)),
        lte(tv.fecha, sumarDias(m.fecha, DIAS_PAREJA_PAGO)),
        inArray(tv.tipo, esTarjeta ? ['gasto', 'transferencia_pendiente'] : ['transferencia_pendiente']),
      ),
    )
    .orderBy(asc(tv.registradaEn), asc(tv.id))
    .all();
  const lejos = (fecha: PlainDate) => Math.abs(diferenciaDias(fecha, m.fecha));
  const mitades = filas
    .flatMap((t) => {
      const asientos = internos.asientosDe(ctx, t.id);
      if (asientos.length !== 2) return [];
      if (esTarjeta) {
        // Del lado del banco: la salida que se importó como gasto, o la que quedó «en camino».
        const salida = asientos.find((a) => a.monto === -m.monto && LIQUIDAS.has(a.c.subtipo));
        if (!salida || salida.c.archivada === 1) return [];
        const esGastoDePago = t.tipo === 'gasto' && PAGO_A_TARJETA.test(t.comercio ?? '');
        const enCamino =
          t.tipo === 'transferencia_pendiente' &&
          asientos.some((a) => a.cuentaId === CUENTAS_SISTEMA.transito && a.monto === m.monto);
        return esGastoDePago || enCamino
          ? [
              {
                id: t.id,
                tarjeta: fila.id,
                origen: salida.cuentaId,
                fechaTarjeta: m.fecha,
                lejos: lejos(t.fecha),
              },
            ]
          : [];
      }
      // Del lado de la tarjeta: el pago recibido que espera ver de dónde salió.
      const recibido = asientos.find((a) => a.monto === m.monto && a.c.subtipo === 'tarjeta_credito');
      const espera = asientos.some((a) => a.cuentaId === CUENTAS_SISTEMA.transito && a.monto === -m.monto);
      return recibido && espera
        ? [
            {
              id: t.id,
              tarjeta: recibido.cuentaId,
              origen: fila.id,
              fechaTarjeta: t.fecha,
              lejos: lejos(t.fecha),
            },
          ]
        : [];
    })
    .sort((a, b) => a.lejos - b.lejos);
  const [primera, segunda] = mitades;
  if (!primera || (segunda && segunda.lejos === primera.lejos)) return null;
  return primera;
}

const renglon = (ctx: Contexto, m: MovimientoCsv): RenglonImportado => ({
  ...m,
  categoria:
    m.sentido === 'salida' ? (internos.categoriaDeComercio(ctx, m.descripcion) ?? 'otros_gastos') : null,
});

/** Lee el archivo y separa lo nuevo, lo dudoso y lo que ya tenías. No guarda movimientos. */
export function analizarCsv(
  ctx: Contexto,
  texto: string,
  cuentaId: string,
  columnas?: ColumnasCsv,
): LecturaImportacion {
  const p = preparar(ctx, texto, cuentaId, columnas);
  if ('tipo' in p) return p;
  const cuantos = (...d: DecisionRenglon['decision'][]) =>
    p.decisiones.filter((x) => d.includes(x.decision)).length;
  const de = (i: number) => renglon(ctx, p.movimientos[i] as MovimientoCsv);
  return {
    tipo: 'listo',
    analisis: {
      cuentaId,
      nuevos: p.decisiones.filter((d) => d.decision === 'nuevo').map((d) => de(d.indice)),
      dudosos: p.decisiones.flatMap((d) => {
        if (d.decision !== 'dudoso') return [];
        const x = p.existentes.find((e) => e.id === d.transaccion);
        return x
          ? [{ ...de(d.indice), existente: { fecha: x.fecha, descripcion: x.descripcion, monto: x.monto } }]
          : [];
      }),
      yaLosTenias: cuantos('revisado', 'existente'),
      anteriores: cuantos('anterior'),
      sinLeer: p.lectura.sinLeer,
      fechasDudosas: p.lectura.fechasDudosas,
      signoDudoso: p.lectura.signoDudoso,
    },
  };
}

function registroDe(
  ctx: Contexto,
  fila: Plan['fila'],
  m: MovimientoCsv,
): { mov: MovimientoPropuesto; revisar: string | null } {
  const esTarjeta = fila.subtipo === 'tarjeta_credito';
  if (m.sentido === 'salida') {
    const efectivo = /^(retiro|disposicion|disp\.?|cajero)\b/i.test(m.descripcion)
      ? cuentaEfectivo(ctx)
      : null;
    if (efectivo) {
      return {
        mov: construirRetiroEfectivo({ efectivo: efectivo.id, origen: fila.id, monto: m.monto }),
        revisar: null,
      };
    }
    const slug = internos.categoriaDeComercio(ctx, m.descripcion);
    return {
      mov: construirGasto({ categoria: idCategoria(slug ?? 'otros_gastos'), pago: fila.id, monto: m.monto }),
      revisar: slug === null ? 'sin_categoria' : null,
    };
  }
  if (esTarjeta) {
    if (PAGO_DE_TARJETA.test(m.descripcion)) {
      // Caso 17: resta de lo libre hasta ver de dónde salió.
      return {
        mov: construirPagoRecibidoPendiente({
          tarjeta: fila.id,
          transito: CUENTAS_SISTEMA.transito,
          monto: m.monto,
        }),
        revisar: null,
      };
    }
    const datos = { tipo: 'devolucion', banco: null, plantilla: null, fecha: m.fecha, cuando: 0 } as const;
    return {
      mov: internos.registroDevolucion(ctx, { ...datos, comercio: m.descripcion }, fila.id, m.monto).mov,
      revisar: null,
    };
  }
  return {
    mov: construirIngreso({ destino: fila.id, categoria: idCategoria('otros_ingresos'), monto: m.monto }),
    revisar: 'ingreso',
  };
}

export interface DecisionesCsv {
  /** Índices de los nuevos que la persona quitó de la lista. */
  readonly omitir?: readonly number[] | undefined;
  /** Respuesta a cada dudoso; sin respuesta no se guarda nada. */
  readonly dudosos?: Readonly<Record<number, 'mismo' | 'otro'>> | undefined;
  readonly columnas?: ColumnasCsv | undefined;
}

/** Guarda lo decidido, todo o nada. `deshacer` borra de una vez lo que se agregó (`null` si no se agregó nada). */
export function guardarCsv(
  ctx: Contexto,
  texto: string,
  cuentaId: string,
  decisiones: DecisionesCsv = {},
): { readonly agregados: number; readonly deshacer: string | null } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    procesarCortes(ctx);
    const p = preparar(ctx, texto, cuentaId, decisiones.columnas);
    if ('tipo' in p) throw new ErrorDominio('archivo_no_reconocido', 'no se pudo leer ese archivo');
    const omitir = new Set(decisiones.omitir ?? []);
    const agregados: string[] = [];
    /** Lo que ya existía y la importación cambió: «Deshacer» lo regresa como estaba. */
    const cambiados: string[] = [];
    let primera: PlainDate | null = null;
    for (const d of p.decisiones) {
      if (d.decision === 'revisado' || d.decision === 'anterior') continue;
      const m = p.movimientos[d.indice] as MovimientoCsv;
      const respuesta = d.decision === 'dudoso' ? decisiones.dudosos?.[d.indice] : undefined;
      if (d.decision === 'dudoso' && respuesta === undefined) {
        throw new ErrorDominio('dudosos_sin_respuesta', 'contesta si cada movimiento dudoso ya lo tenías');
      }
      const id = ctx.generarId();
      let tx: string | null = null;
      if (d.decision === 'existente' || (d.decision === 'dudoso' && respuesta === 'mismo')) {
        tx = d.puente ? moverDePuente(ctx, d.transaccion, cuentaId, `importado:${id}:puente`) : d.transaccion;
        if (d.puente) cambiados.push(`r:${tx}:${d.transaccion}`);
      } else if (!omitir.has(d.indice)) {
        const mitad = mitadDelPago(ctx, p.fila, m);
        if (mitad) {
          // El pago ya entró por el otro archivo: una sola transacción, no un gasto más.
          const pago = construirPagoTarjeta({ tarjeta: mitad.tarjeta, origen: mitad.origen, monto: m.monto });
          tx = ctx.libro.reemplazar(mitad.id, {
            tipo: pago.tipo,
            // El día que cuenta para el corte es el que vio la tarjeta.
            fecha: mitad.fechaTarjeta,
            origen: 'estado_cuenta',
            claveIdempotencia: `importado:${id}:par`,
            asientos: pago.asientos,
            comercio: m.descripcion,
            meta: JSON.stringify({ captura: id }),
          }).nueva.id;
          liberarOcurrencias(ctx, mitad.id);
          trasRegistrar(ctx, tx);
          cambiados.push(`r:${tx}:${mitad.id}`);
          if (mitad.tarjeta !== cuentaId) recalcularCortesDesde(ctx, mitad.tarjeta, mitad.fechaTarjeta);
        } else {
          const { mov, revisar } = registroDe(ctx, p.fila, m);
          tx = ctx.libro.registrar({
            tipo: mov.tipo,
            fecha: m.fecha,
            origen: 'estado_cuenta',
            claveIdempotencia: `importado:${id}`,
            asientos: mov.asientos,
            comercio: m.descripcion,
            porRevisar: revisar !== null,
            meta: JSON.stringify({ captura: id, ...(revisar === null ? {} : { revisar: [revisar] }) }),
          }).transaccion.id;
          trasRegistrar(ctx, tx);
          agregados.push(tx);
        }
      }
      if (tx !== null && (primera === null || m.fecha < primera)) primera = m.fecha;
      const estado = tx === null ? ('descartada' as const) : ('vinculada' as const);
      ctx.db
        .insert(captura)
        .values({
          id,
          fuente: 'estado_cuenta',
          recibidaEn: ctx.reloj.ahora(),
          plantillaId: 'csv',
          huella: p.huellas[d.indice] as string,
          estado,
          transaccionId: tx,
        })
        // Se importó antes y se borró: ahora apunta al nuevo.
        .onConflictDoUpdate({
          target: [captura.fuente, captura.huella],
          set: { estado, transaccionId: tx, recibidaEn: ctx.reloj.ahora() },
        })
        .run();
    }
    if (primera !== null && p.fila.subtipo === 'tarjeta_credito')
      recalcularCortesDesde(ctx, cuentaId, primera);
    const deshacer = [...agregados, ...cambiados];
    return { agregados: agregados.length, deshacer: deshacer.length > 0 ? deshacer.join(',') : null };
  });
}
