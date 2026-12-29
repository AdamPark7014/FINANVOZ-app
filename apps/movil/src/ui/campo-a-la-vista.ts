import { useCallback, useEffect, useRef, type RefObject } from 'react';
import {
  Keyboard,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type View,
} from 'react-native';
import { useReducirMovimiento } from './movimiento';
import { espacio } from './tokens';

export interface Tramo {
  readonly y: number;
  readonly alto: number;
}

/**
 * Cuánto hay que desplazar (positivo: el contenido sube) para que el campo quede completo dentro de lo visible, con
 * aire alrededor; 0 si ya se ve. Si no cabe, manda su parte de arriba.
 */
export function desplazamientoParaVer(campo: Tramo, visible: Tramo, aire: number = espacio.xl): number {
  const sobraArriba = campo.y - aire - visible.y;
  if (sobraArriba < 0) return sobraArriba;
  const faltaAbajo = campo.y + campo.alto + aire - (visible.y + visible.alto);
  return faltaAbajo > 0 ? Math.min(faltaAbajo, sobraArriba) : 0;
}

/**
 * En iPhone, `KeyboardAvoidingView` encoge el área desplazable pero no mueve el contenido: el campo recién tocado
 * podía quedar detrás del pie («Continuar») y se escribía a ciegas. Al terminar de abrirse el teclado, lo trae a la
 * vista. En Android lo hace el propio `ScrollView`.
 */
export function useCampoALaVista(
  activo: boolean,
  marco: RefObject<View | null>,
  desplazable: RefObject<ScrollView | null>,
): (e: NativeSyntheticEvent<NativeScrollEvent>) => void {
  const desplazado = useRef(0);
  const reducir = useReducirMovimiento();
  useEffect(() => {
    if (!activo) return;
    const oyente = Keyboard.addListener('keyboardDidShow', () => {
      const campo = TextInput.State.currentlyFocusedInput();
      if (!campo) return;
      marco.current?.measureInWindow((_mx, my, _mancho, malto) => {
        campo.measureInWindow((_x, y, _ancho, alto) => {
          const mover = desplazamientoParaVer({ y, alto }, { y: my, alto: malto });
          if (!Number.isFinite(mover) || mover === 0) return;
          desplazable.current?.scrollTo({ y: Math.max(0, desplazado.current + mover), animated: !reducir });
        });
      });
    });
    return () => oyente.remove();
  }, [activo, marco, desplazable, reducir]);
  return useCallback((e) => {
    desplazado.current = e.nativeEvent.contentOffset.y;
  }, []);
}
