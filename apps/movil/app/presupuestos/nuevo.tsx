import { useRouter } from 'expo-router';
import { dejarConfirmacion } from '../../src/pantallas/ajustes/confirmacion';
import { PantallaNuevoPresupuesto } from '../../src/pantallas/planear/PantallaPresupuesto';
import { BarraNativa } from '../../src/ui/navegacion';

/** Plan › Nuevo presupuesto: al guardar regresa a Plan con «Listo: …». */
export default function NuevoPresupuestoRuta() {
  const router = useRouter();
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaNuevoPresupuesto
        alGuardar={(confirmacion) => {
          dejarConfirmacion(confirmacion);
          if (router.canGoBack()) router.back();
          else router.replace('/planear');
        }}
      />
    </>
  );
}
