import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useReducirMovimiento } from '../movimiento';
import { gradosDe, GRADOS_ARO, MAX_INDICES, SKSL_ESFERA } from './esfera-sksl';
import { EsferaPlana } from './EsferaPlana';
import { alturasDeVoz, empujarNivel, SIN_VOZ } from './esfera-voz';

const EFECTO = Skia.RuntimeEffect.Make(SKSL_ESFERA);
const PASO = GRADOS_ARO / (MAX_INDICES - 1);
const MITAD = (MAX_INDICES - 1) / 2;
/** La luz recorre despacio un arco arriba de la pieza: dice «sigo aquí» sin aparentar que oye algo. */
const VAIVEN_S = 7;

export interface EsferaVozProps {
  readonly ancho: number;
  readonly alto: number;
  readonly centro: { readonly x: number; readonly y: number };
  readonly radio: number;
  readonly suscribirVolumen: ((alNivel: (nivel: number) => void) => () => void) | null;
  readonly testID?: string;
}

/**
 * La Esfera mientras escucha: la misma pieza de Inicio, con cada índice como un instante de tu voz. Lo último que dijiste
 * nace arriba y baja por los dos lados. Solo se mueve con el volumen que da el reconocedor: si no lo da, los índices se
 * quedan en su punto y nada finge oír. Decorativa. Con «Reducir movimiento» se queda quieta.
 */
export function EsferaVoz({ ancho, alto, centro, radio, suscribirVolumen, testID }: EsferaVozProps) {
  const reducir = useReducirMovimiento();
  const historia = useRef<readonly number[]>(SIN_VOZ);
  const entrada = useSharedValue(0);
  const cambio = useSharedValue(1);
  const antes = useSharedValue(alturasDeVoz(SIN_VOZ));
  const ahora = useSharedValue(alturasDeVoz(SIN_VOZ));
  const t = useSharedValue(0);

  useEffect(() => {
    entrada.value = reducir ? 1 : withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [reducir, entrada]);
  useEffect(() => {
    if (!suscribirVolumen || reducir) return;
    return suscribirVolumen((nivel) => {
      historia.current = empujarNivel(historia.current, nivel);
      antes.value = ahora.value;
      ahora.value = alturasDeVoz(historia.current);
      cambio.value = 0;
      cambio.value = withTiming(1, { duration: 90, easing: Easing.linear });
    });
  }, [suscribirVolumen, reducir, antes, ahora, cambio]);
  useFrameCallback((cuadro) => {
    'worklet';
    // A 30 por segundo alcanza para la luz y gasta la mitad.
    const s = cuadro.timeSinceFirstFrame / 1000;
    if (s - t.value > 0.03) t.value = s;
  }, !reducir);

  const { x, y } = centro;
  const densidad = PixelRatio.get();
  const inicio = gradosDe(0, MAX_INDICES);
  const uniforms = useDerivedValue(() => {
    const k = cambio.value;
    const a = 0.63 + 0.75 * Math.sin((t.value * 2 * Math.PI) / VAIVEN_S);
    return {
      lienzo: [ancho, alto],
      centro: [x, y],
      luz: [Math.sin(a) * 0.93, Math.cos(a) * 0.93],
      radio,
      densidad,
      cuantos: MAX_INDICES,
      paso: PASO,
      angulo: ((inicio + MITAD * PASO) * Math.PI) / 180,
      elegido: MITAD,
      // Ninguno es «hoy» ni está por venir: todos van en plata.
      hoy: MAX_INDICES + 1,
      entrada: entrada.value,
      alturas: ahora.value.map((v, i) => (antes.value[i] ?? 0) + (v - (antes.value[i] ?? 0)) * k),
    };
  }, [ancho, alto, x, y, radio, densidad, inicio]);

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {EFECTO ? (
        <Canvas style={{ width: ancho, height: alto }}>
          <Fill>
            <Shader source={EFECTO} uniforms={uniforms} />
          </Fill>
        </Canvas>
      ) : (
        <EsferaPlana
          ancho={ancho}
          alto={alto}
          centro={centro}
          radio={radio}
          alturas={alturasDeVoz(SIN_VOZ)}
          indiceHoy={MAX_INDICES + 1}
          elegido={MITAD}
          luz={{ x: 0, y: 1 }}
        />
      )}
    </View>
  );
}
