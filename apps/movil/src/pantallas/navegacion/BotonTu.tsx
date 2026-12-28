import { Pressable, Text } from 'react-native';
import { cabeceraSeccion, FUENTE, heroeDia, useTema } from '../../ui';
import {
  ETIQUETA_ACCESIBILIDAD_TU,
  PISTA_CIRCULO_TU,
  TEST_ID_CIRCULO_TU,
  TEXTO_CIRCULO_TU,
} from '../../rutas/pestanas-textos';

/** El círculo de Tú (`boton-ajustes`): va a la derecha de la cabecera de cada pestaña. */
export function BotonTu({
  alPresionar,
  sobrePlaca = false,
}: {
  alPresionar: () => void;
  sobrePlaca?: boolean;
}) {
  const { c, esquema } = useTema();
  const h = heroeDia[esquema];
  return (
    <Pressable
      testID={TEST_ID_CIRCULO_TU}
      onPress={alPresionar}
      accessibilityRole="button"
      accessibilityLabel={ETIQUETA_ACCESIBILIDAD_TU}
      accessibilityHint={PISTA_CIRCULO_TU}
      hitSlop={4}
      style={({ pressed }) => ({
        width: cabeceraSeccion.circulo,
        height: cabeceraSeccion.circulo,
        borderRadius: cabeceraSeccion.circulo / 2,
        borderWidth: 1,
        borderColor: sobrePlaca ? h.linea : c.borde,
        backgroundColor: sobrePlaca ? 'transparent' : c.superficie,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        importantForAccessibility="no"
        style={{
          fontFamily: FUENTE,
          fontSize: 15,
          lineHeight: 20,
          fontWeight: '500',
          color: sobrePlaca ? h.texto : c.texto,
        }}
      >
        {TEXTO_CIRCULO_TU}
      </Text>
    </Pressable>
  );
}
