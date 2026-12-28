import { exigirCentavos, type Centavos } from './dinero';
import { multiplicarDividir } from './enteros';
import { ErrorDominio } from './errores';
import { diferenciaDias, sumarDias, type PlainDate } from './fecha';

/**
 * E20 · Pronóstico de flujo. Es una estimación con lo que se sabe hoy, nunca una garantía. El escenario conservador
 * no cuenta ingresos estimados; los egresos estimados sí cuentan siempre (regla 12).
 */
export const ESCENARIOS_FLUJO = ['conservador', 'base', 'optimista'] as const;
export type EscenarioFlujo = (typeof ESCENARIOS_FLUJO)[number];
export const DIAS_MAXIMOS_FLUJO = 365;
/** Semanas de historial para que el gasto diario sea confiable. */
export const SEMANAS_MINIMAS_FLUJO = 4;

export interface EventoFlujo {
  readonly concepto: string;
  /** Anterior a hoy = vencido sin pagar: cuenta hoy. */
  readonly fecha: PlainDate;
  /** Positivo entra, negativo sale. */
  readonly monto: Centavos;
  readonly certeza: 'confirmado' | 'estimado';
}

export type GastoDiario = Readonly<Record<EscenarioFlujo, Centavos>>;

const CON_SIGNO = { minimo: Number.MIN_SAFE_INTEGER };

/** Gasto variable por día según las semanas completas anteriores: percentiles 75, 50 y 25 entre siete. */
export function gastoDiarioEscenarios(semanas: readonly Centavos[]): GastoDiario & { suficiente: boolean } {
  const n = semanas.length;
  if (n === 0) return { suficiente: false, conservador: 0, base: 0, optimista: 0 };
  const orden = semanas.map((s) => Math.max(0, exigirCentavos(s, 'semana', CON_SIGNO))).sort((a, b) => a - b);
  const diario = (p: number) => {
    const rango = Math.max(1, multiplicarDividir(n, p, 100, 'techo'));
    return multiplicarDividir(orden[rango - 1] ?? 0, 1, 7, 'techo');
  };
  return {
    suficiente: n >= SEMANAS_MINIMAS_FLUJO,
    conservador: diario(75),
    base: diario(50),
    optimista: diario(25),
  };
}

export interface EntradaFlujo {
  readonly hoy: PlainDate;
  readonly dias: number;
  readonly saldo: Centavos;
  readonly colchon: Centavos;
  readonly gasto_diario: GastoDiario;
  readonly eventos: readonly EventoFlujo[];
}

export interface ProyeccionFlujo {
  readonly saldo_final: Centavos;
  readonly minimo: Centavos;
  readonly fecha_minimo: PlainDate;
  readonly primer_negativo: PlainDate | null;
  readonly primer_bajo_colchon: PlainDate | null;
  /** Saldo al cierre de cada día; `serie[0]` es hoy. */
  readonly serie: readonly Centavos[];
}

export function proyectarFlujo(e: EntradaFlujo): Record<EscenarioFlujo, ProyeccionFlujo> {
  if (!Number.isSafeInteger(e.dias) || e.dias < 1 || e.dias > DIAS_MAXIMOS_FLUJO) {
    throw new ErrorDominio('dias_invalidos', `el pronóstico va de 1 a ${DIAS_MAXIMOS_FLUJO} días`);
  }
  const inicial = exigirCentavos(e.saldo, 'saldo', CON_SIGNO);
  const colchon = exigirCentavos(e.colchon, 'colchon');
  const proyectar = (escenario: EscenarioFlujo): ProyeccionFlujo => {
    const gasto = exigirCentavos(e.gasto_diario[escenario], 'gasto_diario');
    const cambios = new Array<number>(e.dias + 1).fill(-gasto);
    for (const ev of e.eventos) {
      const monto = exigirCentavos(ev.monto, 'evento.monto', CON_SIGNO);
      if (escenario === 'conservador' && monto > 0 && ev.certeza === 'estimado') continue;
      const i = Math.max(0, diferenciaDias(e.hoy, ev.fecha));
      if (i <= e.dias) cambios[i] = (cambios[i] ?? 0) + monto;
    }
    let saldo = inicial;
    let minimo = Number.MAX_SAFE_INTEGER;
    let diaMinimo = 0;
    let negativo: number | null = null;
    let bajoColchon: number | null = null;
    const serie = cambios.map((c, i) => {
      saldo = exigirCentavos(saldo + c, 'saldo', CON_SIGNO);
      if (saldo < minimo) {
        minimo = saldo;
        diaMinimo = i;
      }
      if (saldo < 0) negativo ??= i;
      if (saldo < colchon) bajoColchon ??= i;
      return saldo;
    });
    const fecha = (i: number | null) => (i === null ? null : sumarDias(e.hoy, i));
    return {
      saldo_final: saldo,
      minimo,
      fecha_minimo: sumarDias(e.hoy, diaMinimo),
      primer_negativo: fecha(negativo),
      primer_bajo_colchon: fecha(bajoColchon),
      serie,
    };
  };
  return {
    conservador: proyectar('conservador'),
    base: proyectar('base'),
    optimista: proyectar('optimista'),
  };
}
