import { Text, View } from 'react-native';
import { barraDinero, type VistaHoy } from '../../servicios';
import {
  BarraApilada,
  cifraEnPalabras,
  coloresDinero,
  espacio,
  FUENTE,
  formatearCentavos,
  useTema,
} from '../../ui';
import { ETIQUETA_PARTE_DINERO, textoDeTus } from './textos';

/**
 * Tu dinero en una barra (dirección B+, D1 y D7): «De tus $5,249», la barra apartado · colchón · libre y su leyenda
 * con cada cifra. Si lo apartado y el colchón no caben en lo que tienes, la barra pinta lo cubierto y el faltante en
 * rojo («Faltan $700»). Se abre con «Cómo lo calculé» (`boton-desglose`, en la placa), sobre el desglose. El reparto
 * sale de `barraDinero` (el desglose de E4 en `VistaHoy`, regla 4): aquí solo se dibuja a lo ancho.
 */
export function BarraDinero({ vista }: { vista: VistaHoy }) {
  const { c, esquema } = useTema();
  const dinero = coloresDinero[esquema];
  const color = (clave: 'apartado' | 'colchon' | 'libre' | 'faltante') =>
    clave === 'faltante' ? c.faltante : dinero[clave];
  const { total, tramos, leyenda } = barraDinero(vista);
  const deTus = textoDeTus(formatearCentavos(total, 'pesos'));
  return (
    <View testID="barra-dinero" style={{ gap: espacio.m }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: espacio.s,
        }}
      >
        <Text
          testID="barra-dinero-total"
          accessibilityRole="header"
          accessibilityLabel={`De tus ${cifraEnPalabras(total, 'pesos')}`}
          style={{
            fontFamily: FUENTE,
            fontSize: 15,
            lineHeight: 20,
            fontWeight: '600',
            color: c.textoSecundario,
          }}
        >
          {deTus}
        </Text>
      </View>
      <BarraApilada
        testID="barra-dinero-barra"
        alto={6}
        partes={tramos.map((p) => ({ clave: p.clave, valor: p.centavos, color: color(p.clave) }))}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: espacio.s }}>
        {leyenda.map((p) => (
          <View
            key={p.clave}
            accessible
            accessibilityLabel={`${ETIQUETA_PARTE_DINERO[p.clave]}: ${cifraEnPalabras(p.centavos, p.clave === 'faltante' ? 'auto' : 'pesos')}`}
            testID={`barra-dinero-${p.clave}`}
            style={{ flexGrow: 1, flexBasis: '30%', gap: 2 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color(p.clave) }} />
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 15,
                  lineHeight: 20,
                  fontWeight: p.clave === 'faltante' ? '700' : '400',
                  color: p.clave === 'faltante' ? c.faltante : c.textoSecundario,
                }}
              >
                {ETIQUETA_PARTE_DINERO[p.clave]}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: FUENTE,
                fontSize: 22,
                lineHeight: 28,
                fontWeight: '300',
                color: p.clave === 'libre' ? c.acentoTexto : p.clave === 'faltante' ? c.faltante : c.texto,
                fontVariant: ['tabular-nums'],
              }}
            >
              {/* El faltante con sus centavos, como en «Te faltan…» de arriba: nunca se redondea hacia abajo. */}
              {formatearCentavos(p.centavos, p.clave === 'faltante' ? 'auto' : 'pesos')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
