import { View } from 'react-native';
import { Boton, espacio, Pantalla } from '../../ui';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { Encabezado, MensajeEnLinea } from './Encabezado';
import { useFormularioCuenta } from './FormularioCuenta';
import {
  BTN_GUARDAR_CUENTA,
  confirmacionCuentaAgregada,
  INTRO_NUEVA_CUENTA,
  PISTA_GUARDAR_CUENTA,
  TITULO_NUEVA_CUENTA,
} from './textos';

/**
 * Cuentas › Tienes › Agregar cuenta (`02 §11`): el formulario de O4 (`useFormularioCuenta`) en su propia pantalla,
 * con «Guardar cuenta» en el pie para que el teclado del iPhone no lo tape. El saldo se guarda como saldo inicial
 * de hoy.
 */
export function PantallaNuevaCuenta({
  alVolver,
  alGuardar,
}: {
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  /** Recibe la confirmación ya redactada («Listo: agregué BBVA.»). */
  alGuardar: (confirmacion: string) => void;
}) {
  const f = useFormularioCuenta({
    testID: 'cuenta-nueva',
    saldoAparte: true,
    alGuardar: (_id, nombre) => alGuardar(confirmacionCuentaAgregada(nombre)),
  });
  return (
    <Pantalla
      testID="cuenta-nueva"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      pie={
        <Boton
          testID="cuenta-nueva-guardar"
          etiqueta={BTN_GUARDAR_CUENTA}
          pista={PISTA_GUARDAR_CUENTA}
          alPresionar={f.guardar}
        />
      }
    >
      <Encabezado
        placa={{ bajada: INTRO_NUEVA_CUENTA }}
        titulo={TITULO_NUEVA_CUENTA}
        {...(alVolver ? { alVolver } : {})}
        testID="cuenta-nueva"
      >
        {f.saldo}
      </Encabezado>
      <View testID="cuenta-nueva-formulario" style={{ gap: espacio.xl }}>
        {f.campos}
      </View>
      <MensajeEnLinea texto={f.error} error testID="cuenta-nueva-error" />
    </Pantalla>
  );
}
