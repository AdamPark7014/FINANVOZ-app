import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useConfirmacionAlVolver } from '../../src/pantallas/ajustes/confirmacion';
import { ETIQUETA_BUSCAR, PISTA_BUSCAR } from '../../src/pantallas/buscar/textos';
import { abrirMeAlcanza } from '../../src/pantallas/me-alcanza';
import { CabeceraSeccion } from '../../src/pantallas/navegacion/CabeceraSeccion';
import { PantallaPlanear, type NavegacionPlanear } from '../../src/pantallas/planear/PantallaPlanear';
import { useMostrarAviso } from '../../src/pantallas/principal';
import { ETIQUETA_PESTANA, propsContenedorPestana } from '../../src/rutas/pestanas-textos';
import { funcionesPlan } from '../../src/servicios';
import { useSesion, useVista } from '../../src/sesion/ProveedorSesion';
import { usePlanTienda } from '../../src/suscripciones/ProveedorPlan';

type Router = ReturnType<typeof useRouter>;

/** Qué tiene a dónde llevar en esta build: sin entrada que termine en una pantalla sin salida. */
export interface DisponiblesPlanear {
  /** Gastos compartidos necesitan el proxy (Supabase). */
  compartidos: boolean;
  /** Deducciones es de Plus: solo si ya lo tiene o hay tienda para contratarlo. */
  deducciones: boolean;
  meAlcanza: boolean;
}

export function navegacionDesdePlanear(router: Router, disponibles: DisponiblesPlanear): NavegacionPlanear {
  return {
    ...(disponibles.meAlcanza ? { alMeAlcanza: () => abrirMeAlcanza(router) } : {}),
    alAbrirMeta: (id) => router.push({ pathname: '/metas/[id]', params: { id } }),
    alNuevaMeta: () => router.push('/metas/nueva'),
    alAbrirPresupuesto: (id) => router.push({ pathname: '/presupuestos/[id]', params: { id } }),
    alNuevoPresupuesto: () => router.push('/presupuestos/nuevo'),
    alAbrirPagoFijo: (id) => router.push({ pathname: '/pagos-fijos/[id]', params: { id } }),
    alVerPagosFijos: () => router.push('/pagos-fijos'),
    alAbrirAutomatizaciones: () => router.push('/automatizaciones'),
    alAbrirSimulador: () => router.push('/simulador'),
    alAbrirCalendario: () => router.push('/calendario'),
    alAbrirDeudas: () => router.push('/deudas'),
    alAbrirTandas: () => router.push('/tandas'),
    alAbrirSuscripciones: () => router.push('/suscripciones'),
    ...(disponibles.compartidos ? { alAbrirCompartidos: () => router.push('/compartido') } : {}),
    ...(disponibles.deducciones ? { alAbrirDeducciones: () => router.push('/deducciones') } : {}),
  };
}

/** Plan: la ruta es `planear` porque `/plan` es la pantalla de la suscripción. */
export default function Planear() {
  const router = useRouter();
  const mostrar = useMostrarAviso();
  useConfirmacionAlVolver((mensaje) => mostrar({ mensaje }));
  const { nube } = useSesion();
  const { compras } = usePlanTienda();
  const plus = useVista(funcionesPlan);
  const hayTienda = compras !== null;
  return (
    <View style={{ flex: 1 }} {...propsContenedorPestana('planear')}>
      <CabeceraSeccion
        titulo={ETIQUETA_PESTANA.planear}
        alAbrirTu={() => router.navigate('/tu')}
        accion={{
          etiqueta: ETIQUETA_BUSCAR,
          pista: PISTA_BUSCAR,
          icono: 'buscar',
          alPresionar: () => router.push('/buscar'),
          testID: 'boton-buscar-todo',
        }}
      />
      <PantallaPlanear
        {...navegacionDesdePlanear(router, {
          compartidos: nube !== null,
          deducciones: plus.deducciones || hayTienda,
          meAlcanza: plus.meAlcanza || hayTienda,
        })}
      />
    </View>
  );
}
