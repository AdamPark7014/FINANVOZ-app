import { PantallaAutomatizaciones } from '../src/pantallas/automatizaciones/PantallaAutomatizaciones';
import { ProveedorAvisos } from '../src/pantallas/principal';
import { BarraNativa } from '../src/ui/navegacion';

/** Plan → Automatizaciones: recordatorios y reglas de ingreso. */
export default function Automatizaciones() {
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <ProveedorAvisos>
        <PantallaAutomatizaciones />
      </ProveedorAvisos>
    </>
  );
}
