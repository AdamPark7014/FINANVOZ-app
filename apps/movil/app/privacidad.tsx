import { CONTENIDO_CON_PLACA } from '../src/pantallas/navegacion/PlacaDetalle';
import { useRouter } from 'expo-router';
import { CentroPrivacidad, TIP_SOLO_LECTURA } from '../src/pantallas/privacidad';
import { enSoloLectura } from '../src/servicios';
import { useControlApp } from '../src/sesion/ControlApp';
import { useVista } from '../src/sesion/ProveedorSesion';
import { Pantalla, Texto } from '../src/ui';
import { BarraNativa } from '../src/ui/navegacion';

/** Centro de privacidad (RF-PRI-03), desde Ajustes. */
export default function Privacidad() {
  const router = useRouter();
  const control = useControlApp();
  const soloLectura = useVista(enSoloLectura);
  return (
    <>
      <BarraNativa salida="/hoy" placa />
      <Pantalla
        testID="privacidad"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <CentroPrivacidad
          aviso={
            soloLectura ? (
              <Texto
                testID="privacidad-solo-lectura-tip"
                variante="secundario"
                tono="faltante"
                accessibilityRole="alert"
              >
                {TIP_SOLO_LECTURA}
              </Texto>
            ) : null
          }
          alLeerAviso={() => router.push('/aviso-privacidad')}
          alLeerTerminos={() => router.push('/terminos')}
          alBorrarTodo={() => control.borrarTodo()}
          alRestaurar={() => router.push('/restaurar')}
        />
      </Pantalla>
    </>
  );
}
