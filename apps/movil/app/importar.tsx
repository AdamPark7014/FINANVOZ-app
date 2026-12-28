import { useLocalSearchParams, useRouter } from 'expo-router';
import { elegirArchivoBanco } from '../src/pantallas/importar/expo';
import { PantallaImportar } from '../src/pantallas/importar/PantallaImportar';
import { paramsDeFiltro } from '../src/pantallas/principal';
import { BarraNativa } from '../src/ui/navegacion';

/** Análisis o una cuenta → Importar del banco. Solo el id viaja en la ruta (regla 9). */
export default function ImportarRuta() {
  const router = useRouter();
  const { cuenta } = useLocalSearchParams<{ cuenta?: string }>();
  return (
    <>
      <BarraNativa salida="/movimientos" placa />
      <PantallaImportar
        cuentaInicial={cuenta ? String(cuenta) : undefined}
        elegirArchivo={elegirArchivoBanco}
        alAgregarCuenta={() => router.push('/cuentas/nueva')}
        alVerMovimientos={(cuentaId) =>
          router.navigate({ pathname: '/movimientos', params: paramsDeFiltro({ cuentaId }) })
        }
      />
    </>
  );
}
