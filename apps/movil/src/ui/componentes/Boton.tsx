import { ActivityIndicator, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { etiquetaHablada } from '../formato';
import { vibrar } from '../haptica';
import { useTema } from '../tema';
import { espacio, hitSlopTactil, OBJETIVO_TACTIL_MIN, radio, tipo } from '../tokens';

export type VarianteBoton = 'primario' | 'secundario' | 'texto';

export interface BotonProps {
  /** Verbo primero: "Guardar", "Ver qué viene" (02-UX §14). */
  etiqueta: string;
  alPresionar: () => void;
  variante?: VarianteBoton;
  deshabilitado?: boolean;
  cargando?: boolean;
  /** Etiqueta de TalkBack si el texto visible no basta. */
  etiquetaAccesible?: string;
  /** Qué pasa al tocarlo, leído por TalkBack después de la etiqueta. */
  pista?: string | undefined;
  ancho?: 'completo' | 'contenido';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Botón táctil ≥ 48 dp; etiqueta hablada con cifras en palabras; `accessibilityState` refleja deshabilitado y carga. */
export function Boton({
  etiqueta,
  alPresionar,
  variante = 'primario',
  deshabilitado = false,
  cargando = false,
  etiquetaAccesible,
  pista,
  ancho = 'completo',
  style,
  testID,
}: BotonProps) {
  const { c } = useTema();
  const inactivo = deshabilitado || cargando;
  const fondo =
    variante === 'primario'
      ? inactivo
        ? c.superficieAlterna
        : c.acento
      : variante === 'secundario'
        ? c.superficie
        : 'transparent';
  const colorTexto = inactivo
    ? c.textoDeshabilitado
    : variante === 'primario'
      ? c.sobreAcento
      : c.acentoTexto;
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        if (variante === 'primario') vibrar('ligero');
        alPresionar();
      }}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible ?? etiquetaHablada(etiqueta)}
      accessibilityHint={
        pista ?? (cargando ? 'Espera, termina de cargar' : deshabilitado ? 'No disponible' : undefined)
      }
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      hitSlop={variante === 'texto' || ancho === 'contenido' ? hitSlopTactil : undefined}
      style={({ pressed }) => [
        {
          minHeight: OBJETIVO_TACTIL_MIN,
          minWidth: OBJETIVO_TACTIL_MIN,
          paddingHorizontal: variante === 'texto' ? espacio.s : espacio.xl,
          // «Guardar» y los demás de ancho completo pesan más que una acción suelta.
          paddingVertical: ancho === 'completo' && variante !== 'texto' ? 15 : espacio.m,
          borderRadius: radio.l,
          backgroundColor: fondo,
          borderWidth: variante === 'secundario' ? 1.5 : 0,
          borderColor: c.borde,
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: ancho === 'completo' ? 'stretch' : 'flex-start',
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed && !inactivo ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}
      >
        {cargando ? <ActivityIndicator color={colorTexto} /> : null}
        <Text
          style={[
            tipo.etiqueta,
            {
              fontSize: 17,
              lineHeight: 24,
              fontWeight: '600',
              letterSpacing: -0.2,
              color: colorTexto,
              textAlign: 'center',
            },
          ]}
        >
          {etiqueta}
        </Text>
      </View>
    </Pressable>
  );
}
