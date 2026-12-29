import { useState, type ComponentProps } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useConfirmacionAlVolver } from '../../src/pantallas/ajustes/confirmacion';
import { abrirArqueo } from '../../src/pantallas/arqueo';
import {
  BTN_DOCK_AGREGAR,
  ETIQUETA_CERRAR_AGREGAR,
  PISTA_DOCK_AGREGAR,
} from '../../src/pantallas/asistente/textos';
import { MenuAgregar } from '../../src/pantallas/cuentas/MenuAgregar';
import { CabeceraSeccion, useAltoCabecera } from '../../src/pantallas/navegacion/CabeceraSeccion';
import { PantallaCuentas, useMostrarAviso } from '../../src/pantallas/principal';
import { ETIQUETA_PESTANA, propsContenedorPestana } from '../../src/rutas/pestanas-textos';

type Router = ReturnType<typeof useRouter>;

/** Callbacks de la pantalla Cuentas hacia el stack (`02 §11`). */
export function navegacionDesdeCuentas(
  router: Router,
): ComponentProps<typeof PantallaCuentas> & { alAgregarPagoFijo: () => void } {
  return {
    alAbrirTarjeta: (id) => router.push({ pathname: '/tarjetas/[id]', params: { id } }),
    alPagarTarjeta: (id) => router.push({ pathname: '/tarjetas/[id]', params: { id, pagar: '1' } }),
    alAgregarTarjeta: () => router.push('/tarjetas/nueva'),
    alAbrirPersona: (id) => router.push({ pathname: '/persona/[id]', params: { id } }),
    alContarEfectivo: (cuentaId) => abrirArqueo(router, { cuentaId }),
    alAgregarCuenta: () => router.push('/cuentas/nueva'),
    alAbrirCuenta: (id) => router.push({ pathname: '/cuentas/[id]', params: { id } }),
    alAgregarPagoFijo: () => router.push('/pagos-fijos/nuevo'),
    alAgregarBien: () => router.push('/bienes/nuevo'),
    alAbrirBien: (id) => router.push({ pathname: '/bienes/[id]', params: { id } }),
    alCompararDeudas: () => router.push('/deudas'),
    alVerPersonas: () => router.push('/personas'),
  };
}

/**
 * Cuentas (`02 §11`): Tienes · Debes · Te deben. Sin datos, `PantallaCuentas` muestra `TEXTO_CUENTAS_*_VACIO`
 * (`cuentas-tienes-vacio`, `cuentas-debes-vacio`). En la cabecera, «Agregar»
 * (cuenta, tarjeta de crédito o pago fijo). Al volver de agregar una cuenta o un pago fijo (o de quitarlo)
 * muestra «Listo: …» en el aviso inferior.
 */
export default function Cuentas() {
  const router = useRouter();
  const mostrar = useMostrarAviso();
  useConfirmacionAlVolver((mensaje) => mostrar({ mensaje }));
  const { alAgregarPagoFijo, ...navegacion } = navegacionDesdeCuentas(router);
  const [agregando, setAgregando] = useState(false);
  const altoCabecera = useAltoCabecera();
  return (
    <View style={{ flex: 1 }} {...propsContenedorPestana('cuentas')}>
      <CabeceraSeccion
        titulo={ETIQUETA_PESTANA.cuentas}
        alAbrirTu={() => router.navigate('/tu')}
        accion={{
          etiqueta: BTN_DOCK_AGREGAR,
          icono: 'mas',
          alPresionar: () => setAgregando((a) => !a),
          testID: 'boton-agregar',
          etiquetaAccesible: agregando ? ETIQUETA_CERRAR_AGREGAR : BTN_DOCK_AGREGAR,
          ...(agregando ? {} : { pista: PISTA_DOCK_AGREGAR }),
          abierto: agregando,
        }}
      />
      <PantallaCuentas {...navegacion} />
      {agregando ? (
        <MenuAgregar
          arriba={altoCabecera}
          alCerrar={() => setAgregando(false)}
          {...(navegacion.alAgregarCuenta ? { alAgregarCuenta: navegacion.alAgregarCuenta } : {})}
          {...(navegacion.alAgregarTarjeta ? { alAgregarTarjeta: navegacion.alAgregarTarjeta } : {})}
          alAgregarPagoFijo={alAgregarPagoFijo}
          {...(navegacion.alAgregarBien ? { alAgregarBien: navegacion.alAgregarBien } : {})}
        />
      ) : null}
    </View>
  );
}
