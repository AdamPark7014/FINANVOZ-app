import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import {
  dineroLibre,
  horizonte,
  proximasFechas,
  sumarDias,
  VENTANA_INGRESO_DESPUES,
  type Centavos,
  type PlainDate,
} from '@cartera/core';
import { CUENTAS_SISTEMA, esquema } from '@cartera/datos';
import { esIngresoVariable, obtenerColchon } from './ajustes';
import type { Contexto } from './contexto';
import { procesarCortes } from './cortes';
import { listarOcurrencias, materializarOcurrencias } from './ocurrencias';
import { ingresoPrincipal } from './programados';
import { cuotasMsiPendientes, tarjetasActivas } from './tarjetas';

const { apartado, cuenta, movimientoApartado } = esquema;

/** L (`04 §2.2`): líquidas activas + `min(0, por_asignar)` + `min(0, tránsito)` del espacio personal. */
export function liquidez(ctx: Contexto): Centavos {
  const liquidas = ctx.db
    .select({ id: cuenta.id })
    .from(cuenta)
    .where(and(eq(cuenta.liquida, 1), eq(cuenta.archivada, 0), eq(cuenta.espacio, 'personal')))
    .all();
  let l = 0;
  for (const c of liquidas) l += ctx.libro.saldo(c.id);
  l += Math.min(0, ctx.libro.saldo(CUENTAS_SISTEMA.porAsignar));
  l += Math.min(0, ctx.libro.saldo(CUENTAS_SISTEMA.transito));
  return l;
}

/** Lo que debes a personas (subtipos persona, cliente y pareja; las tandas no). */
export function deudasConPersonas(ctx: Contexto) {
  return ctx.db
    .select()
    .from(cuenta)
    .where(
      and(
        eq(cuenta.naturaleza, 'contraparte'),
        inArray(cuenta.subtipo, ['persona', 'cliente', 'pareja']),
        eq(cuenta.archivada, 0),
        eq(cuenta.espacio, 'personal'),
      ),
    )
    .all()
    .map((c) => ({ cuenta: c, saldo: ctx.libro.saldo(c.id) }))
    .filter((d) => d.saldo < 0)
    .map((d) => ({
      id: d.cuenta.id,
      nombre: d.cuenta.nombre,
      monto: -d.saldo,
      apartar: d.cuenta.apartarDeuda === 1,
    }));
}

/** Saldo de cada meta o sobre sin archivar (E18): Σ de sus entradas y salidas. */
export function saldosApartados(ctx: Contexto): { id: string; nombre: string; saldo: Centavos }[] {
  return ctx.db
    .select({
      id: apartado.id,
      nombre: apartado.nombre,
      saldo: sql<number>`coalesce(sum(${movimientoApartado.monto}), 0)`,
    })
    .from(apartado)
    .leftJoin(movimientoApartado, eq(movimientoApartado.apartadoId, apartado.id))
    .where(eq(apartado.archivado, 0))
    .groupBy(apartado.id)
    .orderBy(asc(apartado.creadoEn), asc(apartado.id))
    .all()
    .map((a) => ({ ...a, saldo: Number(a.saldo) }));
}

/**
 * E3.3 + E4 sin efectos (quien llama ya corrió `procesarApertura`): horizonte con las ocurrencias de ingreso ya
 * recibidas y dinero libre con L, colchón, compromisos pendientes (incluidos los vencidos), tarjetas, cuotas MSI,
 * deudas con personas y lo apartado para metas y sobres (E18). Lo usan Hoy y el simulador (E8: `E₀ = libre`).
 */
export function calcularLibre(ctx: Contexto) {
  const hoy = ctx.reloj.hoy();
  const ingreso = ingresoPrincipal(ctx);
  const variable = esIngresoVariable(ctx);

  // E3.3: recibidas = ocurrencias cubiertas u omitidas ("este periodo no me pagan") y las fechas anteriores
  // al alta del ingreso (el saldo que dio la persona ya las incluye).
  let recibidas: PlainDate[] = [];
  if (ingreso) {
    recibidas = listarOcurrencias(ctx, { programadoId: ingreso.id })
      .filter((o) => o.estado !== 'pendiente')
      .map((o) => o.fecha);
    for (const f of proximasFechas(ingreso.regla, sumarDias(hoy, -VENTANA_INGRESO_DESPUES), 6)) {
      if (f < ingreso.desde) recibidas.push(f);
    }
  }
  const h = horizonte(hoy, ingreso ? ingreso.regla : null, recibidas);

  const pendientes = listarOcurrencias(ctx, { estado: 'pendiente' });
  const compromisos = pendientes.filter((o) => o.tipo === 'egreso' && o.tarjetaId === null);
  const tarjetas = tarjetasActivas(ctx);
  // RF-TAR-06: los pagos planeados (pendientes) de cada tarjeta en modo plan con programados activos.
  const pagosPlaneados = new Map<string, { fecha: PlainDate; monto: Centavos }[]>();
  for (const o of pendientes) {
    if (o.tipo !== 'egreso' || o.tarjetaId === null) continue;
    pagosPlaneados.set(o.tarjetaId, [
      ...(pagosPlaneados.get(o.tarjetaId) ?? []),
      { fecha: o.fecha, monto: o.monto },
    ]);
  }
  const cuotas = cuotasMsiPendientes(ctx);
  const deudas = deudasConPersonas(ctx);
  const apartados = saldosApartados(ctx).filter((a) => a.saldo > 0);
  const l = liquidez(ctx);
  const colchon = obtenerColchon(ctx);

  const r = dineroLibre({
    hoy,
    fin_horizonte: h.fin_efectivo,
    liquidez: l,
    colchon,
    compromisos: compromisos.map((o) => ({ concepto: o.concepto, fecha: o.fecha, monto: o.monto })),
    // En plan con pagos planeados: E4 reserva los del horizonte; sin ellos, la deuda completa (E4-08).
    tarjetas: tarjetas.map((t) => {
      const pagos = t.modo === 'plan' ? pagosPlaneados.get(t.cuentaId) : undefined;
      return {
        id: t.cuentaId,
        modo: t.modo,
        saldo_revolvente: t.saldoRevolvente,
        ...(pagos ? { pagos_planeados: pagos } : {}),
      };
    }),
    cuotas_msi_no_facturadas: cuotas.map((c) => ({ plan: c.planId, fecha_limite: c.limite, monto: c.monto })),
    deudas_personas: deudas.map((d) => ({ contraparte: d.id, monto: d.monto, apartar: d.apartar })),
    apartados: apartados.map((a) => ({ id: a.id, monto: a.saldo })),
  });

  return {
    hoy,
    ingreso,
    variable,
    recibidas,
    h,
    pendientes,
    compromisos,
    tarjetas,
    pagosPlaneados,
    cuotas,
    deudas,
    apartados,
    l,
    colchon,
    r,
  };
}

/**
 * Lo libre con los pagos por venir y los cortes al día, para quien va a apartar dinero sin haber pasado por Hoy: sin
 * eso, un pago que falta de anotar en el calendario se vería como dinero libre (regla 12).
 */
export function libreAlDia(ctx: Contexto): Centavos {
  materializarOcurrencias(ctx);
  procesarCortes(ctx);
  return calcularLibre(ctx).r.libre;
}

export type CalculoLibre = ReturnType<typeof calcularLibre>;
