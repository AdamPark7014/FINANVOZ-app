import { Redirect, useLocalSearchParams } from 'expo-router';
import { Platform } from 'react-native';
import { esClaveSeccion, SECCIONES, type ClaveSeccion } from '../../src/pantallas/ajustes/secciones';
import { SeccionAvisos } from '../../src/pantallas/ajustes/SeccionAvisos';
import { SeccionBloqueo } from '../../src/pantallas/ajustes/SeccionBloqueo';
import { SeccionCaptura } from '../../src/pantallas/ajustes/SeccionCaptura';
import { SeccionVoz } from '../../src/pantallas/ajustes/SeccionVoz';
import { SeccionWidget } from '../../src/pantallas/ajustes/SeccionWidget';
import { PlacaSeccion } from '../../src/pantallas/navegacion/PlacaSeccion';
import { espacio, Pantalla } from '../../src/ui';
import { BarraNativa } from '../../src/ui/navegacion';

const CONTENIDO: Readonly<Record<ClaveSeccion, () => React.ReactNode>> = {
  voz: () => <SeccionVoz />,
  avisos: () => <SeccionAvisos />,
  captura: () => <SeccionCaptura />,
  widget: () => <SeccionWidget />,
  bloqueo: () => <SeccionBloqueo />,
};

/** Una parte de Ajustes en su propia pantalla: voz, avisos, captura, widget o bloqueo. */
export default function AjustesSeccion() {
  const { seccion } = useLocalSearchParams<{ seccion: string }>();
  if (!esClaveSeccion(seccion)) return <Redirect href="/ajustes" />;
  const s = SECCIONES[seccion];
  if (s.soloAndroid && Platform.OS === 'ios') return <Redirect href="/ajustes" />;
  return (
    <>
      <BarraNativa salida="/ajustes" placa />
      <Pantalla
        testID={`ajustes-pantalla-${seccion}`}
        bordes={['left', 'right', 'bottom']}
        contenidoStyle={{ gap: espacio.xl, paddingTop: 0 }}
      >
        <PlacaSeccion partes={s.frase} testIDTitulo="ajustes-seccion-frase" />
        {CONTENIDO[seccion]()}
      </Pantalla>
    </>
  );
}
