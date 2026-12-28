import { PantallaSimulador } from '../src/pantallas/simulador/PantallaSimulador';
import { BarraNativa } from '../src/ui/navegacion';

/** Plan → «¿Qué pasa si…?»: mover un gasto, un pago o el ingreso sin guardar nada. */
export default function Simulador() {
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaSimulador />
    </>
  );
}
