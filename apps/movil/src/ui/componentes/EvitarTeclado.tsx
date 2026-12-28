import { useCallback, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

/**
 * Encoge su contenido para que el pie quede justo arriba del teclado, esté donde esté en la ventana.
 *
 * `KeyboardAvoidingView` compara el borde del teclado (medido desde arriba de la ventana) con su propia posición, que
 * solo conoce dentro de su contenedor. Con una cabecera encima de la pantalla le faltaba el alto de esa cabecera, y el
 * teclado tapaba «Continuar» en el onboarding. Aquí se mide dónde empieza de verdad y se le dice.
 */
export function EvitarTeclado({ children }: { readonly children: ReactNode }) {
  const caja = useRef<View>(null);
  const [desde, setDesde] = useState(0);
  const medir = useCallback(() => {
    caja.current?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) setDesde(Math.max(0, y));
    });
  }, []);
  return (
    <View ref={caja} onLayout={medir} collapsable={false} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={desde} style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
