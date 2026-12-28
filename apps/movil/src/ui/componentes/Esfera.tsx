import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducirMovimiento } from '../movimiento';
import { gradosDe, GRADOS_ARO, MAX_INDICES, SKSL_ESFERA } from './esfera-sksl';
import { EsferaPlana } from './EsferaPlana';

const EFECTO = Skia.RuntimeEffect.Make(SKSL_ESFERA);

export interface EsferaProps {
  /** Tamaño del lienzo en puntos: toda la placa, porque la luz y la sombra de la pieza llegan al fondo. */
  readonly ancho: number;
  readonly alto: number;
  readonly centro: { readonly x: number; readonly y: number };
  readonly radio: number;
  /** Un valor por día, de 0 a 1.12 (1 llena el índice). */
  readonly alturas: readonly number[];
  readonly indiceHoy: number;
  readonly elegido: number;
  /** De dónde viene la luz, con «y» hacia arriba. */
  readonly luz: { readonly x: number; readonly y: number };
}

const rellenar = (v: readonly number[]) => Array.from({ length: MAX_INDICES }, (_, i) => v[i] ?? 0);
const SUAVE = Easing.out(Easing.cubic);

/**
 * La Esfera de Inicio, dibujada por la GPU con Skia. Decorativa: la cifra, la fecha y el ajuste por día van encima como
 * texto y controles normales. No gasta batería en reposo: solo se vuelve a dibujar cuando algo cambia. Con «Reducir
 * movimiento» aparece armada; si el efecto no compila en el teléfono, cae a la versión plana.
 */
export function Esfera(p: EsferaProps) {
  const reducir = useReducirMovimiento();
  const n = p.alturas.length;
  const entrada = useSharedValue(0);
  const cambio = useSharedValue(1);
  const antes = useSharedValue(rellenar(p.alturas));
  const ahora = useSharedValue(rellenar(p.alturas));
  const elegido = useSharedValue(p.elegido);
  const luzX = useSharedValue(p.luz.x);
  const luzY = useSharedValue(p.luz.y);
  const firma = p.alturas.join(',');
  const alturas = useMemo(() => rellenar(firma === '' ? [] : firma.split(',').map(Number)), [firma]);

  useEffect(() => {
    entrada.value = reducir ? 1 : withTiming(1, { duration: 1500, easing: SUAVE });
  }, [reducir, entrada]);
  useEffect(() => {
    antes.value = ahora.value;
    ahora.value = alturas;
    cambio.value = 0;
    cambio.value = reducir ? 1 : withTiming(1, { duration: 520, easing: SUAVE });
  }, [alturas, reducir, antes, ahora, cambio]);
  useEffect(() => {
    elegido.value = reducir ? p.elegido : withTiming(p.elegido, { duration: 220, easing: SUAVE });
  }, [p.elegido, reducir, elegido]);
  useEffect(() => {
    if (reducir) return;
    luzX.value = withTiming(p.luz.x, { duration: 420, easing: SUAVE });
    luzY.value = withTiming(p.luz.y, { duration: 420, easing: SUAVE });
  }, [p.luz.x, p.luz.y, reducir, luzX, luzY]);

  const { ancho, alto, radio, indiceHoy } = p;
  const { x, y } = p.centro;
  const paso = n <= 1 ? GRADOS_ARO : GRADOS_ARO / (n - 1);
  const inicio = gradosDe(0, n);
  const densidad = PixelRatio.get();
  const uniforms = useDerivedValue(() => {
    const k = cambio.value;
    return {
      lienzo: [ancho, alto],
      centro: [x, y],
      luz: [luzX.value, luzY.value],
      radio,
      densidad,
      cuantos: n,
      paso,
      angulo: ((inicio + elegido.value * paso) * Math.PI) / 180,
      elegido: elegido.value,
      hoy: indiceHoy,
      entrada: entrada.value,
      alturas: ahora.value.map((v, i) => (antes.value[i] ?? 0) + (v - (antes.value[i] ?? 0)) * k),
    };
  }, [ancho, alto, x, y, radio, densidad, n, paso, inicio, indiceHoy]);

  return (
    <View
      testID="esfera"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { height: alto }]}
    >
      {EFECTO ? (
        <Canvas style={{ width: ancho, height: alto }}>
          <Fill>
            <Shader source={EFECTO} uniforms={uniforms} />
          </Fill>
        </Canvas>
      ) : (
        <EsferaPlana {...p} />
      )}
    </View>
  );
}
