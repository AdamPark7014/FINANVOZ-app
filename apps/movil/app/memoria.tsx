import { PantallaMemoria } from '../src/pantallas/memoria/PantallaMemoria';
import { BarraNativa } from '../src/ui/navegacion';

/** Tú → Lo que recuerdo de ti. */
export default function Memoria() {
  return (
    <>
      <BarraNativa salida="/tu" placa />
      <PantallaMemoria />
    </>
  );
}
