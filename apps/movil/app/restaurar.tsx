import { CONTENIDO_CON_PLACA } from '../src/pantallas/navegacion/PlacaDetalle';
import { Restaurar } from '../src/pantallas/respaldo/Restaurar';
import { Pantalla } from '../src/ui';
import { BarraNativa } from '../src/ui/navegacion';

/** Restaurar un respaldo `.cartera` (M9, `02 §19`): privacidad, respaldo o bienvenida en teléfono nuevo. */
export default function RestaurarRespaldo() {
  return (
    <>
      <BarraNativa salida="/" placa />
      <Pantalla
        testID="restaurar"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <Restaurar />
      </Pantalla>
    </>
  );
}
