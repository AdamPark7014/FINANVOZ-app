import { exigirCentavos, type Centavos } from './dinero';
import { multiplicarDividir } from './enteros';

/** E21 · Patrimonio: lo que tienes menos lo que debes. */
export interface EntradaPatrimonio {
  readonly activos: readonly { readonly tipo: string; readonly monto: Centavos; readonly liquido: boolean }[];
  readonly pasivos: readonly { readonly tipo: string; readonly monto: Centavos }[];
}

export interface ResultadoPatrimonio {
  readonly activos: Centavos;
  readonly liquido: Centavos;
  readonly pasivos: Centavos;
  /** Puede ser negativo. */
  readonly neto: Centavos;
}

const sumar = (montos: readonly Centavos[], campo: string): Centavos =>
  exigirCentavos(
    montos.reduce((s, m) => s + exigirCentavos(m, campo), 0),
    campo,
  );

export function patrimonio(e: EntradaPatrimonio): ResultadoPatrimonio {
  const activos = sumar(
    e.activos.map((a) => a.monto),
    'activos',
  );
  const liquido = sumar(
    e.activos.filter((a) => a.liquido).map((a) => a.monto),
    'liquido',
  );
  const pasivos = sumar(
    e.pasivos.map((p) => p.monto),
    'pasivos',
  );
  return { activos, liquido, pasivos, neto: activos - pasivos };
}

export interface EntradaAutonomia {
  readonly liquido: Centavos;
  /** Lo que hay que pagar ya (tarjetas, personas): se descuenta antes de contar días. */
  readonly deudas_exigibles: Centavos;
  readonly gasto_mensual: Centavos;
  readonly gasto_mensual_esencial: Centavos;
}

export interface ResultadoAutonomia {
  readonly disponible: Centavos;
  /** Días que alcanza sin ingresos; `null` = no se conoce el gasto. */
  readonly dias: number | null;
  readonly dias_esencial: number | null;
}

/** E21 · «¿Cuánto tiempo podría vivir sin ingresos?», con meses de 30 días y hacia abajo. */
export function autonomia(e: EntradaAutonomia): ResultadoAutonomia {
  const disponible = Math.max(
    0,
    exigirCentavos(e.liquido, 'liquido', { minimo: Number.MIN_SAFE_INTEGER }) -
      exigirCentavos(e.deudas_exigibles, 'deudas_exigibles'),
  );
  const dias = (gasto: Centavos) =>
    exigirCentavos(gasto, 'gasto_mensual') > 0 ? multiplicarDividir(disponible, 30, gasto) : null;
  return { disponible, dias: dias(e.gasto_mensual), dias_esencial: dias(e.gasto_mensual_esencial) };
}
