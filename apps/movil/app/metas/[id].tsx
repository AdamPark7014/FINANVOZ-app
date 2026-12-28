import { useLocalSearchParams, useRouter } from 'expo-router';
import { dejarConfirmacion } from '../../src/pantallas/ajustes/confirmacion';
import { PantallaMeta } from '../../src/pantallas/planear/PantallaMeta';
import { BarraNativa } from '../../src/ui/navegacion';

/** Detalle de una meta. Solo el id viaja en la ruta (regla 9). */
export default function MetaRuta() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaMeta
        key={id}
        apartadoId={String(id)}
        alCerrada={(confirmacion) => {
          dejarConfirmacion(confirmacion);
          if (router.canGoBack()) router.back();
          else router.replace('/planear');
        }}
      />
    </>
  );
}
