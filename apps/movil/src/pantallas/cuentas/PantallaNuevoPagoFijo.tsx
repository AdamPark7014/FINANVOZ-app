import { View } from 'react-native';
import { Boton, espacio, Pantalla } from '../../ui';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { useFormularioPagoFijo } from '../pagos-fijos/FormularioPagoFijo';
import { Encabezado, MensajeEnLinea } from './Encabezado';
import { confirmacionPagoAgregado, PISTA_GUARDAR_PAGO, TITULO_NUEVO_PAGO } from './textos';

/**
 * Cuentas › Compromisos › Agregar pago fijo (`02 §11`): el formulario de O5 (`useFormularioPagoFijo`, con «O
 * dímelo») en su propia pantalla, con «Agregar …» en el pie para que el teclado del iPhone no lo tape. Al guardar
 * regresa a Cuentas con «Listo: agregué renta. Ya lo aparto.».
 */
export function PantallaNuevoPagoFijo({
  alVolver,
  alGuardar,
}: {
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  /** Recibe la confirmación ya redactada («Listo: agregué renta. Ya lo aparto.»). */
  alGuardar: (confirmacion: string) => void;
}) {
  const f = useFormularioPagoFijo({
    testID: 'pago-nuevo',
    alAgregado: (pago) => alGuardar(confirmacionPagoAgregado(pago.conceptoGuardado)),
  });
  return (
    <Pantalla
      testID="pago-nuevo"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      {...(f.clave !== null
        ? {
            pie: (
              <Boton
                testID="pago-nuevo-guardar"
                etiqueta={f.etiquetaAgregar}
                pista={PISTA_GUARDAR_PAGO}
                alPresionar={f.agregar}
              />
            ),
          }
        : {})}
    >
      <Encabezado placa titulo={TITULO_NUEVO_PAGO} {...(alVolver ? { alVolver } : {})} testID="pago-nuevo" />
      {f.encabezado}
      {f.clave !== null ? (
        <View key={f.llave} testID="pago-nuevo-formulario" style={{ gap: espacio.xl }}>
          {f.campos}
        </View>
      ) : null}
      <MensajeEnLinea texto={f.error} error testID="pago-nuevo-error" />
    </Pantalla>
  );
}
