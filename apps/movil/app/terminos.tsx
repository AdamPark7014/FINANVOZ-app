import { View } from 'react-native';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../src/pantallas/navegacion/PlacaDetalle';
import {
  etiquetaAccesibilidadVersionTerminos,
  lineaVersionTerminos,
  TERMINOS_CORTO,
  TITULO_TERMINOS,
  VERSION_TERMINOS,
} from '../src/pantallas/privacidad';
import { espacio, Pantalla, Texto } from '../src/ui';
import { BarraNativa } from '../src/ui/navegacion';

/** Términos de uso (`08 §1`, checklist §7.1), desde el centro de privacidad y Ajustes. Solo lectura. */
export default function Terminos() {
  return (
    <>
      <BarraNativa salida="/hoy" placa />
      <Pantalla
        testID="terminos"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <PlacaDetalle
          titulo={TITULO_TERMINOS}
          testIDTitulo="terminos-titulo"
          bajada={lineaVersionTerminos(VERSION_TERMINOS)}
          bajadaHablada={etiquetaAccesibilidadVersionTerminos(VERSION_TERMINOS)}
          testIDBajada="terminos-version"
        />
        {TERMINOS_CORTO.map((s) => (
          <View key={s.titulo} testID={`terminos-seccion-${s.titulo}`} style={{ gap: espacio.s }}>
            <Texto variante="subtitulo" accessibilityRole="header">
              {s.titulo}
            </Texto>
            {s.parrafos.map((p) => (
              <Texto key={p} variante="cuerpo">
                {p}
              </Texto>
            ))}
          </View>
        ))}
      </Pantalla>
    </>
  );
}
