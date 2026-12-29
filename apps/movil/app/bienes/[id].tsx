import { useLocalSearchParams, useRouter } from 'expo-router';
import { dejarConfirmacion } from '../../src/pantallas/ajustes/confirmacion';
import { PantallaBien } from '../../src/pantallas/bienes/PantallaBien';
import { BarraNativa } from '../../src/ui/navegacion';

/** Detalle de un bien, inversión o crédito. Solo el id viaja en la ruta (regla 9). */
export default function BienRuta() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <BarraNativa salida="/cuentas" placa />
      <PantallaBien
        key={id}
        partidaId={String(id)}
        alComparar={() => router.push('/deudas')}
        alQuitado={(confirmacion) => {
          dejarConfirmacion(confirmacion);
          if (router.canGoBack()) router.back();
          else router.replace('/cuentas');
        }}
      />
    </>
  );
}
