import { Fragment, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { espacio, etiquetaHablada, FUENTE, heroeDia, margenPantalla, useTema } from '../../ui';

/**
 * La placa de Análisis, Cuentas y Plan (rediseño del 28-12-2026): sigue el verde casi negro de la cabecera, dice lo
 * importante en una frase con sus cifras y lleva el instrumento de la sección. Va a sangre dentro de `Pantalla`.
 */
export function PlacaSeccion({
  partes,
  testIDTitulo,
  titulo,
  testIDNombre,
  children,
  sangrada = true,
}: {
  /** La frase en partes: las impares son cifras. */
  partes: readonly string[];
  testIDTitulo: string;
  /** El nombre de la pantalla, en chico arriba de la frase, si la barra de arriba no lo dice. */
  titulo?: string;
  testIDNombre?: string;
  children?: ReactNode;
  /** `false` si quien la contiene no tiene margen lateral. */
  sangrada?: boolean;
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  return (
    <View
      testID="placa-seccion"
      style={{
        marginHorizontal: sangrada ? -margenPantalla : 0,
        paddingHorizontal: margenPantalla,
        paddingTop: espacio.s,
        paddingBottom: espacio.xl,
        gap: espacio.l,
        backgroundColor: h.fondo,
      }}
    >
      {/* Al jalar la lista hacia abajo sigue la placa. */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 601, backgroundColor: h.fondo }}
      />
      {titulo ? (
        <Text
          testID={testIDNombre}
          accessibilityRole="header"
          style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, fontWeight: '600', color: h.texto }}
        >
          {titulo}
        </Text>
      ) : null}
      <Text
        testID={testIDTitulo}
        accessibilityRole="header"
        accessibilityLabel={etiquetaHablada(partes.join(''))}
        style={{
          fontFamily: FUENTE,
          fontSize: 26,
          lineHeight: 34,
          fontWeight: '400',
          letterSpacing: -0.5,
          color: h.textoSecundario,
        }}
      >
        {partes.map((parte, i) =>
          i % 2 === 1 ? (
            <Text
              key={i}
              style={{
                fontFamily: FUENTE,
                fontWeight: '600',
                // Lo que entró, en verde; la palabra ya lo dice.
                color: partes[i - 1]?.endsWith('entraron ') ? h.entra : h.texto,
                fontVariant: ['tabular-nums'],
              }}
            >
              {parte}
            </Text>
          ) : (
            <Fragment key={i}>{parte}</Fragment>
          ),
        )}
      </Text>
      {children}
    </View>
  );
}

/** El renglón que lee la gráfica: qué día es y su cifra. */
export function LecturaPlaca({
  texto,
  cifra,
  hablado,
  testID,
}: {
  texto: string;
  cifra?: string;
  hablado: string;
  testID?: string;
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  return (
    <Text
      {...(testID ? { testID } : {})}
      accessibilityLabel={hablado}
      style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.textoSecundario }}
    >
      {texto}
      {cifra ? (
        <Text
          style={{ fontFamily: FUENTE, fontWeight: '600', color: h.texto, fontVariant: ['tabular-nums'] }}
        >{` ${cifra}`}</Text>
      ) : null}
    </Text>
  );
}

/** Qué es cada línea de la gráfica: el trazo y su nombre. */
export function LeyendaPlaca({
  items,
}: {
  items: readonly { readonly texto: string; readonly tipo: 'hecho' | 'referencia' | 'estimado' | 'franja' }[];
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espacio.l, rowGap: espacio.xs }}>
      {items.map((i) => (
        <View key={i.texto} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          {i.tipo === 'estimado' ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {[0, 1, 2].map((n) => (
                <View key={n} style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: h.entra }} />
              ))}
            </View>
          ) : (
            <View
              style={{
                width: 16,
                height: i.tipo === 'franja' ? 10 : i.tipo === 'hecho' ? 3 : 2,
                borderRadius: i.tipo === 'franja' ? 3 : 2,
                backgroundColor: i.tipo === 'hecho' ? h.entra : h.textoSecundario,
                opacity: i.tipo === 'franja' ? 0.3 : i.tipo === 'referencia' ? 0.6 : 1,
              }}
            />
          )}
          <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}>
            {i.texto}
          </Text>
        </View>
      ))}
    </View>
  );
}
