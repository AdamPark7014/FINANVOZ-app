import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { tomarPrellenado } from '../../src/asistente/flujos';
import { FormularioTarjetaNueva } from '../../src/pantallas/tarjetas';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../../src/pantallas/navegacion/PlacaDetalle';
import { Pantalla } from '../../src/ui';
import { BarraNativa } from '../../src/ui/navegacion';

const TITULO_NUEVA_TARJETA = 'Tarjeta de crédito';
const BAJADA_NUEVA_TARJETA = 'Con sus fechas te digo cuándo corta y cuánto pagar para no generar intereses.';

/**
 * Cuentas → "Agregar tarjeta": el mismo formulario del onboarding (O4); al guardar abre su detalle. Desde una
 * compra a meses sin tarjetas (`volver=1`) regresa a la compra, que ya la muestra para elegirla. Desde el flujo
 * conversacional de tarjeta («Cambiar algo») llega con lo ya dicho, en memoria (regla 9).
 */
export default function NuevaTarjetaRuta() {
  const router = useRouter();
  const { volver } = useLocalSearchParams<{ volver?: string }>();
  const [prellenado] = useState(() => tomarPrellenado('tarjeta'));
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/cuentas'));
  return (
    <>
      <BarraNativa salida="/cuentas" placa />
      <Pantalla
        testID="pantalla-tarjeta-nueva"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <PlacaDetalle titulo={TITULO_NUEVA_TARJETA} bajada={BAJADA_NUEVA_TARJETA} />
        <FormularioTarjetaNueva
          prellenado={prellenado}
          alGuardar={(t) =>
            volver === '1' && router.canGoBack()
              ? router.back()
              : router.replace({ pathname: '/tarjetas/[id]', params: { id: t.cuentaId } })
          }
          alCancelar={salir}
        />
      </Pantalla>
    </>
  );
}
