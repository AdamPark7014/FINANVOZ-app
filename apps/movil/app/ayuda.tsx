import { CONTENIDO_CON_PLACA } from '../src/pantallas/navegacion/PlacaDetalle';
import { PantallaAyuda } from '../src/pantallas/ayuda';
import { Pantalla } from '../src/ui';
import { BarraNativa } from '../src/ui/navegacion';

/** Ayuda (CA-M13-04): preguntas frecuentes y correo de contacto, desde Ajustes. */
export default function Ayuda() {
  return (
    <>
      <BarraNativa salida="/hoy" placa />
      <Pantalla
        testID="ayuda"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <PantallaAyuda />
      </Pantalla>
    </>
  );
}
