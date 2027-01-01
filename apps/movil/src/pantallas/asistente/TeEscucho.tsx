import { StatusBar } from 'expo-status-bar';
import { useContext } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { LoEntendido } from '../../servicios';
import {
  cabeceraSeccion,
  coloresEscucha,
  espacio,
  formatearCentavos,
  FUENTE,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  oro,
  useTema,
} from '../../ui';
import { EsferaVoz } from '../../ui/componentes/EsferaVoz';
import { ETIQUETA_ESCUCHANDO, PISTA_ESCUCHANDO, type BotonHablar } from '../../voz';
import { useMedidasDock } from '../navegacion/DockVoz';
import { CENTRO_ESFERA, tamanoCifraEsfera } from './HeroeEsfera';
import {
  BTN_CANCELAR_ESCUCHA,
  BTN_LISTO_ESCUCHA,
  ETIQUETA_TE_ESCUCHO,
  etiquetaLoEntendido,
  INVITACION_ESCUCHA,
  PISTA_CANCELAR_ESCUCHA,
  PISTA_ESCUCHA_MANTENIENDO,
  PISTA_ESCUCHA_TOCANDO,
  TEXTO_VOY_ENTENDIENDO,
  ultimoTramo,
  CHIP_ME_ALCANZA_ENTENDIDO,
} from './textos';

/** La Esfera nunca pasa de esta parte del alto: abajo caben la frase y «Listo» también en un teléfono chico. */
const PARTE_ALTO = { normal: 0.4, grande: 0.24 } as const;
const LETRA_FRASE = { normal: 28, grande: 22 } as const;

/**
 * «Te escucho» (rediseño del 28-12-2026): la Esfera de Inicio a pantalla completa, con cada índice siguiendo tu voz
 * (`EsferaVoz`). Al centro aparece lo que ya entendió de la frase a medias (nivel 0: categoría, cifra y cuenta; la que
 * todavía no termina va con «…»); debajo, la frase en vivo; abajo «Listo», que termina al soltarlo (mantener) o al
 * tocarlo. La X cancela. Nada de esto va a logs (regla 9).
 */
export function TeEscucho({
  parcial,
  entendido,
  manteniendo,
  boton,
  alCancelar,
  suscribirVolumen,
}: {
  parcial: string;
  entendido: LoEntendido;
  /** El dedo sigue en el micrófono del dock: soltar registra y deslizar cancela. */
  manteniendo: boolean;
  boton: BotonHablar;
  alCancelar: () => void;
  suscribirVolumen: ((alNivel: (nivel: number) => void) => () => void) | null;
}) {
  const { esquema } = useTema();
  const e = coloresEscucha[esquema];
  const { width, height, fontScale } = useWindowDimensions();
  // Sin `SafeAreaProvider` (una pantalla suelta en pruebas) cuenta como 0.
  const margenes = useContext(SafeAreaInsetsContext);
  const arriba = margenes?.top ?? 0;
  const dock = useMedidasDock().abajo;
  // En Android la barra de gestos ocupa más que el margen del dock y se encimaba al renglón de abajo.
  const abajo = Platform.OS === 'android' ? Math.max(dock, (margenes?.bottom ?? 0) + espacio.xs) : dock;
  const frase = ultimoTramo(parcial);
  // Con la letra grande del teléfono lo entendido no cabe en el centro: va debajo de la Esfera (`02 §15`).
  const grande = fontScale > 1.3;
  const tamano = grande ? 'grande' : 'normal';
  const diametro = Math.min(width - margenPantalla * 2, 372, height * PARTE_ALTO[tamano]);
  const radio = diametro / 2;
  const anchoCentro = diametro * CENTRO_ESFERA;
  const letra = LETRA_FRASE[tamano];
  const loEntendido = (
    <LoQueVoyEntendiendo entendido={entendido} ancho={grande ? width - margenPantalla * 2 : anchoCentro} />
  );
  return (
    <View
      testID="hoja-escuchando"
      accessibilityViewIsModal
      style={{ flex: 1, backgroundColor: e.fondo, paddingTop: arriba, paddingBottom: abajo }}
    >
      <StatusBar style="light" />
      <View testID="onda-voz" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <EsferaVoz
          testID="orbe-escucha"
          ancho={width}
          alto={height}
          centro={{ x: width / 2, y: arriba + cabeceraSeccion.alto + espacio.s + radio }}
          radio={radio}
          suscribirVolumen={suscribirVolumen}
        />
      </View>
      <View
        style={{
          minHeight: cabeceraSeccion.alto,
          paddingHorizontal: margenPantalla,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text
          accessibilityRole="header"
          style={{ fontFamily: FUENTE, fontSize: 20, lineHeight: 26, fontWeight: '500', color: e.texto }}
        >
          {ETIQUETA_TE_ESCUCHO}
        </Text>
        <Pressable
          testID="boton-cancelar-escucha"
          onPress={alCancelar}
          accessibilityRole="button"
          accessibilityLabel={BTN_CANCELAR_ESCUCHA}
          accessibilityHint={PISTA_CANCELAR_ESCUCHA}
          style={({ pressed }) => ({
            width: OBJETIVO_TACTIL_MIN,
            height: OBJETIVO_TACTIL_MIN,
            borderRadius: OBJETIVO_TACTIL_MIN / 2,
            borderWidth: 1,
            borderColor: e.linea,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Icono nombre="cerrar" color={e.texto} tamano={18} grosor={1.8} />
        </Pressable>
      </View>

      <View
        style={{
          height: diametro,
          marginTop: espacio.s,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {grande ? null : loEntendido}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: margenPantalla,
          paddingTop: espacio.xl,
          paddingBottom: espacio.m,
          gap: espacio.l,
          alignItems: 'center',
        }}
      >
        <Text
          accessibilityLiveRegion="polite"
          accessibilityLabel={parcial === '' ? ETIQUETA_ESCUCHANDO : parcial}
          style={{
            fontFamily: FUENTE,
            fontSize: letra,
            lineHeight: Math.round(letra * 1.28),
            letterSpacing: -0.4,
            textAlign: 'center',
            maxWidth: grande ? 420 : 310,
            color: e.texto,
          }}
        >
          <Text testID="transcripcion-en-vivo">{frase}</Text>
          {/* La frase sigue creciendo. */}
          {parcial === '' ? null : (
            <Text style={{ fontFamily: FUENTE, fontWeight: '300', color: oro.sobreOscuro }}>|</Text>
          )}
          {/* Sin palabras todavía, una invitación tenue en lugar de la pantalla vacía. */}
          {parcial === '' ? (
            <Text testID="invitacion-escucha" style={{ fontFamily: FUENTE, color: e.textoSecundario }}>
              {INVITACION_ESCUCHA}
            </Text>
          ) : null}
        </Text>
        {grande ? loEntendido : null}
      </ScrollView>

      {/* Con un toque se termina de escuchar aquí; mientras se mantiene, manda el micrófono de la barra (debajo). */}
      <Pressable
        testID="boton-terminar-escucha"
        onPressIn={boton.alPresionarDentro}
        onPressOut={boton.alSoltar}
        accessibilityRole="button"
        accessibilityLabel={ETIQUETA_ESCUCHANDO}
        accessibilityHint={PISTA_ESCUCHANDO}
        style={({ pressed }) => ({
          minHeight: 56,
          borderRadius: 28,
          marginHorizontal: margenPantalla,
          width: Math.min(width - margenPantalla * 2, 420),
          alignSelf: 'center',
          backgroundColor: e.texto,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}
      >
        <Text
          importantForAccessibility="no"
          style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 24, fontWeight: '600', color: e.fondo }}
        >
          {BTN_LISTO_ESCUCHA}
        </Text>
      </Pressable>
      <Text
        testID="pista-escucha"
        style={{
          fontFamily: FUENTE,
          fontSize: 15,
          lineHeight: 20,
          textAlign: 'center',
          paddingTop: espacio.m,
          paddingHorizontal: margenPantalla,
          color: e.textoSecundario,
        }}
      >
        {manteniendo ? PISTA_ESCUCHA_MANTENIENDO : PISTA_ESCUCHA_TOCANDO}
      </Text>
    </View>
  );
}

/** Al centro de la Esfera: la categoría, la cifra y la cuenta que ya salen de la frase a medias (nivel 0, sin red). */
function LoQueVoyEntendiendo({ entendido, ancho }: { entendido: LoEntendido; ancho: number }) {
  const { esquema } = useTema();
  const { fontScale } = useWindowDimensions();
  const e = coloresEscucha[esquema];
  const hay = entendido.monto !== null || entendido.categoria !== null || entendido.cuenta !== null;
  const nombre: { testID: string; texto: string } | null = entendido.meAlcanza
    ? { testID: 'entendido-me-alcanza', texto: CHIP_ME_ALCANZA_ENTENDIDO }
    : entendido.categoria
      ? { testID: 'entendido-categoria', texto: entendido.categoria.nombre }
      : null;
  const cifra = entendido.monto === null ? null : formatearCentavos(entendido.monto);
  const letra = cifra === null ? 0 : tamanoCifraEsfera(cifra, ancho, fontScale);
  const chica = { fontFamily: FUENTE, fontSize: 15, lineHeight: 20, textAlign: 'center' } as const;
  return (
    <View
      testID="voy-entendiendo"
      accessible={hay}
      {...(hay ? { accessibilityLabel: etiquetaLoEntendido(entendido) } : {})}
      style={{ width: ancho, alignItems: 'center', gap: 2 }}
    >
      {hay ? (
        <>
          <Text
            {...(nombre ? { testID: nombre.testID } : {})}
            style={{ ...chica, color: nombre ? e.texto : e.textoSecundario, maxWidth: ancho * 0.84 }}
          >
            {nombre ? nombre.texto : TEXTO_VOY_ENTENDIENDO}
          </Text>
          {cifra !== null ? (
            <Text
              testID="entendido-monto"
              style={{
                fontFamily: FUENTE,
                fontSize: letra,
                lineHeight: Math.round(letra * 1.14),
                letterSpacing: -letra * 0.045,
                color: e.texto,
                fontVariant: ['tabular-nums'],
              }}
            >
              {cifra}
            </Text>
          ) : null}
          {entendido.cuenta ? (
            <Text
              testID="entendido-cuenta"
              style={{
                ...chica,
                color: entendido.cuenta.seguro ? e.textoSecundario : e.filoTentativo,
                maxWidth: ancho * 0.8,
              }}
            >
              {entendido.cuenta.seguro ? entendido.cuenta.nombre : `${entendido.cuenta.nombre} …`}
            </Text>
          ) : null}
        </>
      ) : (
        <Icono nombre="microfono" color={oro.sobreOscuro} tamano={34} grosor={1.6} />
      )}
    </View>
  );
}
