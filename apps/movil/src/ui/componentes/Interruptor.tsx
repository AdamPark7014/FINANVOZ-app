import { Pressable, View } from 'react-native';
import { etiquetaHablada } from '../formato';
import { espacio, OBJETIVO_TACTIL_MIN } from '../tokens';
import { Palanca } from './Palanca';
import { Texto } from './Texto';

export interface InterruptorProps {
  etiqueta: string;
  /** Explica el efecto: "Lo que le debes no cuenta como libre". */
  descripcion?: string;
  /** TalkBack cuando conviene no repetir la descripción visible (`02 §15`). */
  pista?: string;
  valor: boolean;
  alCambiar: (valor: boolean) => void;
  deshabilitado?: boolean;
  testID?: string;
}

/** Fila completa tocable con etiqueta; el estado se anuncia como activado o desactivado. */
export function Interruptor({
  etiqueta,
  descripcion,
  pista,
  valor,
  alCambiar,
  deshabilitado = false,
  testID,
}: InterruptorProps) {
  return (
    <Pressable
      testID={testID}
      onPress={() => alCambiar(!valor)}
      disabled={deshabilitado}
      accessibilityRole="switch"
      accessibilityLabel={etiquetaHablada(etiqueta)}
      accessibilityHint={pista ?? descripcion}
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      style={{
        minHeight: OBJETIVO_TACTIL_MIN,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        paddingVertical: espacio.s,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1, gap: espacio.xs }}
      >
        <Texto variante="cuerpo">{etiqueta}</Texto>
        {descripcion ? (
          <Texto variante="secundario" tono="secundario">
            {descripcion}
          </Texto>
        ) : null}
      </View>
      <Palanca valor={valor} alCambiar={alCambiar} deshabilitado={deshabilitado} />
    </Pressable>
  );
}
