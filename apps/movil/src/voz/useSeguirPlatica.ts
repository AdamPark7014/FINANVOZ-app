import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { NavigationContext } from 'expo-router/react-navigation';

/**
 * «Seguir la plática» (Ajustes › Voz, apagado por omisión): al terminar de contestar en voz se vuelve a abrir el
 * micrófono para la siguiente frase, sin tocar nada. Se detiene sola si nadie habla, si un toque cortó la voz, con un
 * «gracias» o al salir de la pantalla; nunca se abre con la app en segundo plano.
 */
export function useSeguirPlatica({
  activa,
  iniciar,
  cancelar,
}: {
  activa: boolean;
  iniciar: () => Promise<void>;
  cancelar: () => void;
}): { readonly seguir: () => void; readonly automatico: boolean; readonly soltar: () => void } {
  const navegacion = useContext(NavigationContext);
  const [automatico, setAutomatico] = useState(false);
  const autoRef = useRef(false);
  // La voz puede terminar de contestar cuando la pantalla ya no existe: entonces no se abre el micrófono.
  const montada = useRef(false);
  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
    };
  }, []);
  const fijar = useCallback((v: boolean) => {
    autoRef.current = v;
    setAutomatico(v);
  }, []);

  const seguir = useCallback(() => {
    if (!montada.current) return;
    const app = AppState.currentState;
    if (!activa || app === 'background' || app === 'inactive') return;
    if (navegacion?.isFocused() === false) return;
    fijar(true);
    iniciar().catch(() => fijar(false));
  }, [activa, fijar, iniciar, navegacion]);
  const soltar = useCallback(() => fijar(false), [fijar]);

  useEffect(() => {
    const callar = () => {
      if (!autoRef.current) return;
      fijar(false);
      cancelar();
    };
    const quitarSalida = navegacion?.addListener('blur', callar);
    const estado = AppState.addEventListener('change', (e) => {
      if (e !== 'active') callar();
    });
    return () => {
      quitarSalida?.();
      estado?.remove();
    };
  }, [cancelar, fijar, navegacion]);

  return { seguir, automatico, soltar };
}
