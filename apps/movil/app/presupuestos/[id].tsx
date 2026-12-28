import { useLocalSearchParams, useRouter } from 'expo-router';
import { dejarConfirmacion } from '../../src/pantallas/ajustes/confirmacion';
import { PantallaPresupuesto } from '../../src/pantallas/planear/PantallaPresupuesto';
import { BarraNativa } from '../../src/ui/navegacion';

/** Detalle de un presupuesto. Solo el id viaja en la ruta (regla 9). */
export default function PresupuestoRuta() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaPresupuesto
        key={id}
        presupuestoId={String(id)}
        alQuitado={(confirmacion) => {
          dejarConfirmacion(confirmacion);
          if (router.canGoBack()) router.back();
          else router.replace('/planear');
        }}
      />
    </>
  );
}
