import type { NavegacionPlanear } from '../PantallaPlanear';

/** Las salidas de Plan sin efecto, con las que interesen a la prueba. */
export function navegacionPlan(propias: Partial<NavegacionPlanear> = {}): NavegacionPlanear {
  const nada = () => {};
  return {
    alAbrirMeta: nada,
    alNuevaMeta: nada,
    alAbrirPresupuesto: nada,
    alNuevoPresupuesto: nada,
    alAbrirPagoFijo: nada,
    alVerPagosFijos: nada,
    alAbrirAutomatizaciones: nada,
    alAbrirSimulador: nada,
    alAbrirCalendario: nada,
    alAbrirDeudas: nada,
    alAbrirTandas: nada,
    alAbrirSuscripciones: nada,
    ...propias,
  };
}
