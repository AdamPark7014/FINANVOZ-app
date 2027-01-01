import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Switch, View } from 'react-native';
import { useReducirMovimiento } from '../movimiento';
import { useTema } from '../tema';

const ANCHO = 52;
const ALTO = 32;
const BOLITA = 26;
const MARGEN = (ALTO - BOLITA) / 2;

/**
 * La palanca de un interruptor. En iPhone es la del sistema; en Android se dibuja aquí, porque la de React Native sale
 * con el estilo viejo (bolita más grande que el riel). Siempre va dentro de una fila que ya se anuncia como
 * interruptor, así que el lector de pantalla no la lee aparte.
 */
export function Palanca({
  valor,
  alCambiar,
  deshabilitado = false,
}: {
  valor: boolean;
  alCambiar: (valor: boolean) => void;
  deshabilitado?: boolean;
}) {
  const { c, esquema } = useTema();
  // En oscuro la bolita va clara: con el color de la tarjeta no se veía.
  const bolita = esquema === 'oscuro' ? c.texto : c.superficie;
  if (Platform.OS === 'ios') {
    return (
      <Switch
        value={valor}
        onValueChange={alCambiar}
        disabled={deshabilitado}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        trackColor={{ true: c.acento, false: c.bordeControl }}
        thumbColor={bolita}
        ios_backgroundColor={c.bordeControl}
      />
    );
  }
  return (
    <PalancaDibujada
      valor={valor}
      deshabilitado={deshabilitado}
      encendido={c.acento}
      apagado={c.bordeControl}
      bolita={valor ? c.sobreAcento : bolita}
    />
  );
}

/** Sin toque propio: la fila completa es el botón. */
function PalancaDibujada({
  valor,
  deshabilitado,
  encendido,
  apagado,
  bolita,
}: {
  valor: boolean;
  deshabilitado: boolean;
  encendido: string;
  apagado: string;
  bolita: string;
}) {
  const reducir = useReducirMovimiento();
  const [x] = useState(() => new Animated.Value(valor ? 1 : 0));
  useEffect(() => {
    const a = Animated.timing(x, {
      toValue: valor ? 1 : 0,
      duration: reducir ? 0 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [x, valor, reducir]);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: ANCHO,
        height: ALTO,
        borderRadius: ALTO / 2,
        padding: MARGEN,
        backgroundColor: valor ? encendido : apagado,
        opacity: deshabilitado ? 0.5 : 1,
      }}
    >
      <Animated.View
        style={{
          width: BOLITA,
          height: BOLITA,
          borderRadius: BOLITA / 2,
          backgroundColor: bolita,
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, ANCHO - ALTO] }) }],
        }}
      />
    </View>
  );
}
