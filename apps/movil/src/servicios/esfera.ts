import {
  diferenciaDias,
  fechasEfectivas,
  partes,
  sumarDias,
  type Centavos,
  type PlainDate,
} from '@cartera/core';
import type { Contexto } from './contexto';
import { diaLargo } from './formato';
import type { VistaHoy } from './hoy';
import { listarMovimientos } from './movimientos';
import { ingresoPrincipal } from './programados';

/** Un índice de la Esfera de Inicio: lo que salió ese día o, de hoy en adelante, lo que puedes gastar. */
export interface DiaEsfera {
  readonly fecha: PlainDate;
  /** «lunes». */
  readonly nombre: string;
  /** Día del mes. */
  readonly dia: number;
  /** Lo pasado es un hecho; `hoy` y `despues` salen de E4 (lo libre entre los días que faltan). */
  readonly tipo: 'antes' | 'hoy' | 'despues';
  readonly monto: Centavos;
}

export interface Esfera {
  readonly dias: readonly DiaEsfera[];
  readonly indiceHoy: number;
  /** Monto que llena un índice completo; un gasto mayor (la renta) se queda en el tope del dibujo. */
  readonly escala: Centavos;
}

/** Los índices que admite el aro: con menos se ve vacío y con más se enciman. */
export const MIN_DIAS_ESFERA = 7;
export const MAX_DIAS_ESFERA = 31;

/**
 * Qué días lleva el aro, sin I/O: del último pago a la víspera del siguiente. Si acaban de pagar se completa hacia atrás
 * hasta `MIN_DIAS_ESFERA`; si el periodo es largo se recortan primero los días lejanos y nunca hoy.
 */
export function rangoEsfera(
  hoy: PlainDate,
  ultimoPago: PlainDate | null,
  diasPorDelante: number,
): { desde: PlainDate; total: number; indiceHoy: number } {
  const delante = Math.min(Math.max(1, diasPorDelante), MAX_DIAS_ESFERA - MIN_DIAS_ESFERA + 1);
  const pasados = ultimoPago === null ? 0 : Math.max(0, diferenciaDias(ultimoPago, hoy));
  const atras = Math.min(Math.max(pasados, MIN_DIAS_ESFERA - delante), MAX_DIAS_ESFERA - delante);
  return { desde: sumarDias(hoy, -atras), total: atras + delante, indiceHoy: atras };
}

/**
 * Escala del dibujo: el mayor entre lo de hoy y el gasto que deja por debajo a 4 de cada 5 días con gasto, para que un
 * solo pago grande no aplaste a los demás.
 */
export function escalaEsfera(gastos: readonly Centavos[], hoyPuedes: Centavos): Centavos {
  const orden = gastos.filter((g) => g > 0).sort((a, b) => a - b);
  const alto = orden[Math.min(orden.length - 1, Math.floor(orden.length * 0.8))] ?? 0;
  return Math.max(1, hoyPuedes, alto) as Centavos;
}

/** Los días de la Esfera con las cifras de `VistaHoy` (regla 4: aquí no se calcula cuánto puedes gastar). */
export function diasEsfera(
  ctx: Contexto,
  vista: Pick<VistaHoy, 'hoy' | 'dias' | 'estado' | 'hoyPuedesCentavos'>,
): Esfera {
  const { hoy } = vista;
  const puedes = (vista.estado === 'libre_negativo' ? 0 : vista.hoyPuedesCentavos) as Centavos;
  const regla = ingresoPrincipal(ctx)?.regla ?? null;
  // El pago de hoy todavía no abre periodo: mientras llega se sigue viendo el que termina.
  const ultimoPago =
    regla === null ? null : (fechasEfectivas(regla, sumarDias(hoy, -MAX_DIAS_ESFERA), hoy).at(-1) ?? null);
  const { desde, total, indiceHoy } = rangoEsfera(hoy, ultimoPago, vista.dias);
  const salieron = new Map(
    listarMovimientos(ctx, { desde, hasta: hoy }).map((d) => [d.fecha, d.salieron] as const),
  );
  const dias = Array.from({ length: total }, (_, i): DiaEsfera => {
    const fecha = sumarDias(desde, i);
    const tipo = i < indiceHoy ? 'antes' : i === indiceHoy ? 'hoy' : 'despues';
    return {
      fecha,
      nombre: diaLargo(fecha),
      dia: partes(fecha).dia,
      tipo,
      monto: tipo === 'antes' ? ((salieron.get(fecha) ?? 0) as Centavos) : puedes,
    };
  });
  return {
    dias,
    indiceHoy,
    escala: escalaEsfera(
      dias.filter((d) => d.tipo === 'antes').map((d) => d.monto),
      puedes,
    ),
  };
}
