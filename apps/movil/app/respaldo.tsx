import { CONTENIDO_CON_PLACA } from '../src/pantallas/navegacion/PlacaDetalle';
import { useRouter } from 'expo-router';
import { PantallaRespaldo } from '../src/pantallas/respaldo/PantallaRespaldo';
import { Pantalla } from '../src/ui';
import { BarraNativa } from '../src/ui/navegacion';

/** Ajustes → Respaldo (M9, `02 §19`). */
export default function Respaldo() {
  const router = useRouter();
  return (
    <>
      <BarraNativa salida="/hoy" placa />
      <Pantalla
        testID="respaldo"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <PantallaRespaldo alRestaurar={() => router.push('/restaurar')} />
      </Pantalla>
    </>
  );
}
