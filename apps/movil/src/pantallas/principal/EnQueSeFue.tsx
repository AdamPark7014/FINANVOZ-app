import { StyleSheet, Text, View } from 'react-native';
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
  radio,
  useTema,
} from '../../ui';
import { RuedaPartes } from '../../ui/componentes/RuedaPartes';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { LEYENDA_RUEDA_SALIO, textoParteMayor, TITULO_EN_QUE_SE_FUE, TITULO_PARTE_MAYOR } from './textos';

/**
 * «En qué se fue»: lo que salió en el mes por categoría, de mayor a menor. El largo de cada barra compara contra la mayor;
 * el nombre y la cifra van siempre escritos (el color nunca va solo). Los datos vienen de `enQueSeFue` y suman lo mismo
 * que «En octubre salieron…» (regla 4); aquí solo se acomodan.
 */
export function EnQueSeFue({ datos }: { datos: DatosEnQueSeFue }) {
  const { c, esquema } = useTema();
  const mayor = Math.max(1, ...datos.categorias.map((g) => g.monto));
  const colorDe = (slug: string | null) =>
    coloresCategoria[esquema][slug === null ? 'otros' : familiaDeCategoria(slug)].barra;
  const primera = datos.categorias[0];
  return (
    <SeccionAbierta titulo={TITULO_EN_QUE_SE_FUE} testID="en-que-se-fue">
      {/* La rueda reparte lo que salió entre las categorías; abajo va cada una escrita con su cifra. */}
      {primera && datos.categorias.length > 1 ? (
        <View
          testID="en-que-se-fue-rueda"
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: espacio.l,
            padding: espacio.l,
            borderRadius: radio.l,
            backgroundColor: c.superficie,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.borde,
          }}
        >
          <RuedaPartes
            partes={datos.categorias.map((g) => ({
              clave: g.slug ?? 'otros',
              valor: g.monto,
              color: colorDe(g.slug),
            }))}
            cifra={formatearCentavos(datos.total, 'pesos')}
            leyenda={LEYENDA_RUEDA_SALIO}
            riel={c.iconoFondo}
            tinta={c.texto}
            tintaSecundaria={c.textoSecundario}
          />
          <View
            accessible
            accessibilityLabel={`${TITULO_PARTE_MAYOR}: ${etiquetaHablada(primera.nombre)}. ${textoParteMayor(primera.monto, datos.total)}`}
            style={{ flex: 1, minWidth: 120, gap: 2 }}
          >
            <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: c.textoSecundario }}>
              {TITULO_PARTE_MAYOR}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
              <View
                style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorDe(primera.slug) }}
              />
              <Text
                style={{
                  fontFamily: FUENTE,
                  flexShrink: 1,
                  fontSize: 20,
                  lineHeight: 26,
                  fontWeight: '600',
                  letterSpacing: -0.3,
                  color: c.texto,
                }}
              >
                {primera.nombre}
              </Text>
            </View>
            <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: c.textoSecundario }}>
              {textoParteMayor(primera.monto, datos.total)}
            </Text>
          </View>
        </View>
      ) : null}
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
