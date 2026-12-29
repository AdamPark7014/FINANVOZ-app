import { PantallaCalendario } from '../src/pantallas/calendario/PantallaCalendario';
import { BarraNativa } from '../src/ui/navegacion';

/** Plan › Calendario: lo que entra, lo que sale y el saldo estimado de cada día. */
export default function CalendarioRuta() {
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaCalendario />
    </>
  );
}
