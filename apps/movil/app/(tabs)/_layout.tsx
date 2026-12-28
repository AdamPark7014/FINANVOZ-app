import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';
import { AnfitrionCapa } from '../../src/pantallas/navegacion/CapaPantalla';
import { BarraInferior } from '../../src/pantallas/navegacion/BarraInferior';
import { ProveedorMicrofonoBarra } from '../../src/pantallas/navegacion/MicrofonoBarra';
import { ProveedorTonoNavegacion } from '../../src/pantallas/navegacion/TonoNavegacion';
import { ProveedorAvisos } from '../../src/pantallas/principal';
import { useTema } from '../../src/ui';
import {
  ETIQUETA_ACCESIBILIDAD_PESTANA,
  ETIQUETA_PESTANA,
  type RutaPestanaVisible,
} from '../../src/rutas/pestanas-textos';

export { ETIQUETA_ACCESIBILIDAD_PESTANA } from '../../src/rutas/pestanas-textos';

function opcionesPestana(ruta: RutaPestanaVisible): BottomTabNavigationOptions {
  return { title: ETIQUETA_PESTANA[ruta], tabBarAccessibilityLabel: ETIQUETA_ACCESIBILIDAD_PESTANA[ruta] };
}

/**
 * La navegación (`02 §2`): abajo, `BarraInferior` con Inicio · Análisis · micrófono · Cuentas · Plan; Tú no lleva botón en
 * la barra, se abre desde el círculo de la cabecera. Registrar no es pestaña: `/registrar` es la hoja modal R2
 * (`app/registrar.tsx`). El aviso con "Deshacer" vive aquí para sobrevivir al cambio de pantalla; la barra le reserva su
 * espacio (`useReservarEspacioAviso`).
 */
export default function LayoutPestanas() {
  const { c } = useTema();
  return (
    <ProveedorAvisos>
      {/* B+ (D2): «Te escucho» tapa también la barra de abajo. */}
      <AnfitrionCapa>
        <ProveedorTonoNavegacion>
          <ProveedorMicrofonoBarra>
            <Tabs
              backBehavior="history"
              tabBar={(props) => <BarraInferior {...props} />}
              screenOptions={{
                headerShown: false,
                sceneStyle: { backgroundColor: c.fondo },
              }}
            >
              <Tabs.Screen name="hoy" options={opcionesPestana('hoy')} />
              <Tabs.Screen name="movimientos" options={opcionesPestana('movimientos')} />
              <Tabs.Screen name="cuentas" options={opcionesPestana('cuentas')} />
              <Tabs.Screen name="planear" options={opcionesPestana('planear')} />
              <Tabs.Screen name="tu" options={opcionesPestana('tu')} />
            </Tabs>
          </ProveedorMicrofonoBarra>
        </ProveedorTonoNavegacion>
      </AnfitrionCapa>
    </ProveedorAvisos>
  );
}
