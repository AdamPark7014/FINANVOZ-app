import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  BTN_DOCK_BUSCAR,
  ETIQUETA_CERRAR_BUSQUEDA,
  PISTA_DOCK_BUSCAR,
} from '../../src/pantallas/asistente/textos';
import { CabeceraSeccion } from '../../src/pantallas/navegacion/CabeceraSeccion';
import {
  detalleDeParams,
  filtroDeParams,
  PantallaMovimientos,
  type ParamsMovimientos,
} from '../../src/pantallas/principal';
import { ETIQUETA_PESTANA, propsContenedorPestana } from '../../src/rutas/pestanas-textos';

/**
 * Análisis (`02 §10`; la ruta sigue siendo `movimientos`): filtro y detalle solo vía parámetros de ruta (regla 9).
 * «Buscar» va en la cabecera.
 */
export default function Movimientos() {
  const router = useRouter();
  const params = useLocalSearchParams<ParamsMovimientos>();
  const filtro = filtroDeParams(params);
  const detalle = detalleDeParams(params);
  const [buscando, setBuscando] = useState(false);
  return (
    <View style={{ flex: 1 }} {...propsContenedorPestana('movimientos')}>
      <CabeceraSeccion
        titulo={ETIQUETA_PESTANA.movimientos}
        alAbrirTu={() => router.navigate('/tu')}
        accion={{
          etiqueta: BTN_DOCK_BUSCAR,
          icono: 'buscar',
          alPresionar: () => setBuscando((b) => !b),
          testID: 'boton-buscar',
          etiquetaAccesible: buscando ? ETIQUETA_CERRAR_BUSQUEDA : BTN_DOCK_BUSCAR,
          ...(buscando ? {} : { pista: PISTA_DOCK_BUSCAR }),
          abierto: buscando,
        }}
      />
      <PantallaMovimientos
        filtro={filtro}
        detalleInicial={detalle}
        buscando={buscando}
        {...(filtro
          ? {
              alQuitarFiltro: () => {
                router.setParams({
                  desde: undefined,
                  hasta: undefined,
                  categorias: undefined,
                  cuenta: undefined,
                  gastos: undefined,
                  detalle: undefined,
                });
              },
            }
          : {})}
        alRegistrar={() => router.navigate('/registrar')}
        alAbrirReporte={() => router.push('/reporte')}
        alImportar={() => router.push('/importar')}
        alRevisar={(id) => router.navigate({ pathname: '/registrar', params: { frase: id } })}
        alAbrirPersona={(id) => router.push({ pathname: '/persona/[id]', params: { id } })}
      />
    </View>
  );
}
