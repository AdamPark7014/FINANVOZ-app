import { Text, View } from 'react-native';
import type { EnQueSeFue as DatosEnQueSeFue } from '../../servicios';
import {
  cifraEnPalabras,
  coloresCategoria,
  espacio,
  OBJETIVO_TACTIL_MIN,
  etiquetaHablada,
  familiaDeCategoria,
  formatearCentavos,
  FUENTE,
  Mosaico,
  useTema,
} from '../../ui';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { TITULO_EN_QUE_SE_FUE } from './textos';

/**
 * «En qué se fue»: lo que salió en el mes por categoría, de mayor a menor. El largo de cada barra compara contra la mayor;
 * el nombre y la cifra van siempre escritos (el color nunca va solo). Los datos vienen de `enQueSeFue` y suman lo mismo
 * que «En octubre salieron…» (regla 4); aquí solo se acomodan.
 */
export function EnQueSeFue({ datos }: { datos: DatosEnQueSeFue }) {
  const { c, esquema } = useTema();
  const mayor = Math.max(1, ...datos.categorias.map((g) => g.monto));
  return (
    <SeccionAbierta titulo={TITULO_EN_QUE_SE_FUE} testID="en-que-se-fue">
      <View accessibilityRole="list" style={{ gap: espacio.m }}>
        {datos.categorias.map((g) => {
          const clave = g.slug ?? 'otros';
          const familia = g.slug === null ? 'otros' : familiaDeCategoria(g.slug);
          return (
            <View
              key={clave}
              role="listitem"
              accessible
              accessibilityLabel={`${etiquetaHablada(g.nombre)}: ${cifraEnPalabras(g.monto, 'pesos')}`}
              testID={`en-que-se-fue-${clave}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: espacio.m,
                minHeight: OBJETIVO_TACTIL_MIN,
              }}
            >
              <Mosaico slug={g.slug} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio.s }}>
                  <Text
                    style={{
                      fontFamily: FUENTE,
                      flexShrink: 1,
                      fontSize: 17,
                      lineHeight: 22,
                      color: c.texto,
                    }}
                  >
                    {g.nombre}
                  </Text>
                  <Text
                    style={{
                      fontFamily: FUENTE,
                      fontSize: 17,
                      lineHeight: 22,
                      fontWeight: '600',
                      color: c.texto,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatearCentavos(g.monto, 'pesos')}
                  </Text>
                </View>
                <View
                  testID={`en-que-se-fue-barra-${clave}`}
                  style={{
                    width: `${Math.max(3, (g.monto / mayor) * 100)}%`,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: coloresCategoria[esquema][familia].barra,
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>
    </SeccionAbierta>
  );
}
