import { exigirCentavos, type Centavos } from './dinero';
import { multiplicarDividir } from './enteros';
import { ErrorDominio } from './errores';
import { diferenciaDias, type PlainDate } from './fecha';

/**
 * E18 · Apartados: metas y sobres. Un apartado es una reserva virtual; no mueve dinero ni toca el libro. Su saldo se
 * resta del dinero libre en E4.
 */
export interface EntradaApartado {
  readonly saldo: Centavos;
  /** `null` = sobre sin meta. */
  readonly meta: Centavos | null;
  readonly desde: PlainDate;
  readonly fecha_meta: PlainDate | null;
  readonly hoy: PlainDate;
  /** Próximas fechas de pago (E3), para repartir lo que falta. */
  readonly fechas_pago: readonly PlainDate[];
}

export type EstadoMeta = 'sin_meta' | 'sin_fecha' | 'en_camino' | 'atrasada' | 'cumplida' | 'vencida';

export interface ResultadoApartado {
  readonly estado: EstadoMeta;
  readonly faltante: Centavos | null;
  /** Porcentaje entero 0–100, hacia abajo: «100» solo si ya está. */
  readonly avance: number | null;
  /** Lo que debería llevar hoy a paso parejo. */
  readonly esperado: Centavos | null;
  readonly pagos_restantes: number | null;
  /** Hacia arriba: con ese aporte en cada pago sí se llega. */
  readonly aporte_por_pago: Centavos | null;
}

export function estadoApartado(e: EntradaApartado): ResultadoApartado {
  const saldo = exigirCentavos(e.saldo, 'saldo');
  const nada = {
    faltante: null,
    avance: null,
    esperado: null,
    pagos_restantes: null,
    aporte_por_pago: null,
  };
  if (e.meta === null) return { estado: 'sin_meta', ...nada };
  const meta = exigirCentavos(e.meta, 'meta', { minimo: 1 });
  const faltante = Math.max(0, meta - saldo);
  const base = { ...nada, faltante, avance: Math.min(100, multiplicarDividir(saldo, 100, meta)) };
  if (faltante === 0) return { estado: 'cumplida', ...base };
  if (e.fecha_meta === null) return { estado: 'sin_fecha', ...base };
  const fin = e.fecha_meta;
  if (e.hoy >= fin) return { estado: 'vencida', ...base };
  const total = diferenciaDias(e.desde, fin);
  if (total <= 0) throw new ErrorDominio('fecha_invalida', 'la meta debe terminar después de empezar');
  const esperado = multiplicarDividir(meta, Math.max(0, diferenciaDias(e.desde, e.hoy)), total);
  const pagos = e.fechas_pago.filter((f) => f >= e.hoy && f <= fin).length;
  return {
    ...base,
    estado: saldo >= esperado ? 'en_camino' : 'atrasada',
    esperado,
    pagos_restantes: pagos,
    aporte_por_pago: multiplicarDividir(faltante, 1, Math.max(1, pagos), 'techo'),
  };
}

export type AccionReglaIngreso =
  { readonly tipo: 'porcentaje'; readonly bp: number } | { readonly tipo: 'monto'; readonly monto: Centavos };

export interface ReglaIngreso {
  readonly id: string;
  readonly apartado: string;
  readonly accion: AccionReglaIngreso;
  /** Lo que le falta a la meta; `null` = sobre sin meta. */
  readonly faltante_meta: Centavos | null;
}

export type EstadoEjecucion = 'completa' | 'parcial' | 'sin_fondos' | 'meta_cumplida';

export interface EjecucionRegla {
  readonly id: string;
  readonly pedido: Centavos;
  readonly monto: Centavos;
  readonly estado: EstadoEjecucion;
}

/**
 * E23 · «Cada que me paguen, aparta el 20 %»: cuánto aparta cada regla de un ingreso, en orden. Nunca más que el
 * dinero libre (con el ingreso ya contado) ni más de lo que le falta a la meta.
 */
export function aplicarReglasIngreso(e: {
  readonly ingreso: Centavos;
  readonly libre: Centavos;
  readonly reglas: readonly ReglaIngreso[];
}): EjecucionRegla[] {
  const ingreso = exigirCentavos(e.ingreso, 'ingreso');
  let libre = Math.max(0, exigirCentavos(e.libre, 'libre', { minimo: Number.MIN_SAFE_INTEGER }));
  const faltan = new Map<string, Centavos>();
  return e.reglas.map((r) => {
    if (r.accion.tipo === 'porcentaje' && (r.accion.bp < 1 || r.accion.bp > 10_000)) {
      throw new ErrorDominio('regla_invalida', 'el porcentaje va de 0.01 a 100');
    }
    const meta = faltan.get(r.apartado) ?? r.faltante_meta;
    let pedido =
      r.accion.tipo === 'porcentaje'
        ? multiplicarDividir(ingreso, r.accion.bp, 10_000)
        : exigirCentavos(r.accion.monto, 'monto', { minimo: 1 });
    if (meta !== null) pedido = Math.min(pedido, meta);
    const monto = Math.min(pedido, libre);
    libre -= monto;
    if (meta !== null) faltan.set(r.apartado, meta - monto);
    const estado: EstadoEjecucion =
      meta === 0 ? 'meta_cumplida' : monto === 0 ? 'sin_fondos' : monto === pedido ? 'completa' : 'parcial';
    return { id: r.id, pedido, monto, estado };
  });
}
