import { exigirCentavos, type Centavos } from './dinero';
import { multiplicarDividir } from './enteros';
import { ErrorDominio } from './errores';
import { conDia, diaSemana, diasDelMes, diferenciaDias, partes, sumarDias, type PlainDate } from './fecha';

/** E19 · Presupuestos por periodo. Son un límite, no una reserva: no cambian el dinero libre (E4). */
export type PeriodoPresupuesto = 'semanal' | 'quincenal' | 'mensual';

/** Desde este porcentaje del límite «está por agotarse». */
export const UMBRAL_POR_AGOTARSE = 80;
/** Con menos días transcurridos no se avisa por el ritmo. */
const DIAS_MINIMOS_RITMO = 3;

/** Periodo que contiene `hoy`: semana de lunes a domingo, quincena 1–15 y 16–fin, o mes. */
export function periodoPresupuesto(
  tipo: PeriodoPresupuesto,
  hoy: PlainDate,
): { desde: PlainDate; hasta: PlainDate } {
  const { anio, mes, dia } = partes(hoy);
  if (tipo === 'semanal') {
    const desde = sumarDias(hoy, 1 - diaSemana(hoy));
    return { desde, hasta: sumarDias(desde, 6) };
  }
  const ultimo = diasDelMes(anio, mes);
  if (tipo === 'mensual') return { desde: conDia(anio, mes, 1), hasta: conDia(anio, mes, ultimo) };
  return dia <= 15
    ? { desde: conDia(anio, mes, 1), hasta: conDia(anio, mes, 15) }
    : { desde: conDia(anio, mes, 16), hasta: conDia(anio, mes, ultimo) };
}

export interface EntradaPresupuesto {
  readonly limite: Centavos;
  /** Lo que se le sumó o quitó solo en este periodo. */
  readonly ajustes: Centavos;
  /** Gasto neto de devoluciones; negativo cuenta como cero. */
  readonly gastado: Centavos;
  readonly desde: PlainDate;
  readonly hasta: PlainDate;
  readonly hoy: PlainDate;
}

export type EstadoPresupuesto = 'bien' | 'va_rapido' | 'por_agotarse' | 'excedido';

export interface ResultadoPresupuesto {
  readonly tope: Centavos;
  readonly gastado: Centavos;
  /** Negativo = lo que se pasó. */
  readonly restante: Centavos;
  readonly porcentaje: number;
  /** Incluye hoy. */
  readonly dias_restantes: number;
  readonly por_dia: Centavos;
  /** Cómo cerraría el periodo a este paso. */
  readonly proyeccion: Centavos;
  readonly estado: EstadoPresupuesto;
}

export function estadoPresupuesto(e: EntradaPresupuesto): ResultadoPresupuesto {
  const negativo = { minimo: Number.MIN_SAFE_INTEGER };
  const tope = Math.max(
    0,
    exigirCentavos(e.limite, 'limite') + exigirCentavos(e.ajustes, 'ajustes', negativo),
  );
  const gastado = Math.max(0, exigirCentavos(e.gastado, 'gastado', negativo));
  const total = diferenciaDias(e.desde, e.hasta) + 1;
  if (total < 1) throw new ErrorDominio('fecha_invalida', 'el periodo termina antes de empezar');
  const van = Math.min(total, Math.max(1, diferenciaDias(e.desde, e.hoy) + 1));
  const quedan = total - van + 1;
  const restante = tope - gastado;
  const proyeccion = multiplicarDividir(gastado, total, van);
  const usado = multiplicarDividir(gastado, 100, Math.max(1, tope));
  let estado: EstadoPresupuesto = 'bien';
  if (gastado > tope) estado = 'excedido';
  else if (gastado > 0 && usado >= UMBRAL_POR_AGOTARSE) estado = 'por_agotarse';
  else if (van >= DIAS_MINIMOS_RITMO && proyeccion > tope) estado = 'va_rapido';
  return {
    tope,
    gastado,
    restante,
    porcentaje: tope > 0 ? usado : gastado > 0 ? 100 : 0,
    dias_restantes: quedan,
    por_dia: restante > 0 ? Math.floor(restante / quedan) : 0,
    proyeccion,
    estado,
  };
}
