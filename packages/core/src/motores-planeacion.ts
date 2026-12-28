// E18 · Apartados y E23 · Reglas de ingreso
export {
  aplicarReglasIngreso,
  estadoApartado,
  type AccionReglaIngreso,
  type EjecucionRegla,
  type EntradaApartado,
  type EstadoEjecucion,
  type EstadoMeta,
  type ReglaIngreso,
  type ResultadoApartado,
} from './apartados';
// E19 · Presupuestos
export {
  estadoPresupuesto,
  periodoPresupuesto,
  UMBRAL_POR_AGOTARSE,
  type EntradaPresupuesto,
  type EstadoPresupuesto,
  type PeriodoPresupuesto,
  type ResultadoPresupuesto,
} from './presupuesto';
// E20 · Pronóstico de flujo
export {
  DIAS_MAXIMOS_FLUJO,
  ESCENARIOS_FLUJO,
  gastoDiarioEscenarios,
  proyectarFlujo,
  SEMANAS_MINIMAS_FLUJO,
  type EntradaFlujo,
  type EscenarioFlujo,
  type EventoFlujo,
  type GastoDiario,
  type ProyeccionFlujo,
} from './flujo';
// E21 · Patrimonio y autonomía
export {
  autonomia,
  patrimonio,
  type EntradaAutonomia,
  type EntradaPatrimonio,
  type ResultadoAutonomia,
  type ResultadoPatrimonio,
} from './patrimonio';
// E22 · Plan de deudas
export {
  interesDelMes,
  mensualidadCredito,
  planDeudas,
  type DeudaPlan,
  type EntradaPlanDeudas,
  type EstrategiaDeudas,
  type ResultadoPlanDeudas,
  type Mensualidad,
} from './plan-deudas';
