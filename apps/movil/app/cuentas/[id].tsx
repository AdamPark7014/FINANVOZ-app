import { useLocalSearchParams, useRouter } from 'expo-router';
import { abrirArqueo } from '../../src/pantallas/arqueo';
import { PantallaDetalleCuenta } from '../../src/pantallas/cuentas';
import { paramsDeDetalle, paramsDeFiltro } from '../../src/pantallas/principal';
import { BarraNativa } from '../../src/ui/navegacion';

/** Detalle de una cuenta de Tienes (`02 §11`). Solo el id viaja en la ruta (regla 9). */
export default function DetalleCuentaRuta() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <BarraNativa salida="/cuentas" placa />
      <PantallaDetalleCuenta
        key={id}
        cuentaId={String(id)}
        alVerMovimientos={(cuentaId) =>
          router.navigate({ pathname: '/movimientos', params: paramsDeFiltro({ cuentaId }) })
        }
        alVerMovimiento={(m) => router.navigate({ pathname: '/movimientos', params: paramsDeDetalle(m) })}
        alImportar={(cuentaId) => router.push({ pathname: '/importar', params: { cuenta: cuentaId } })}
        alContarEfectivo={(cuentaId) => abrirArqueo(router, { cuentaId })}
      />
    </>
  );
}
