import { configure } from '@testing-library/react-native';
import { Animated } from 'react-native';

// Los botones y avisos esconden su texto interno a TalkBack (lo anuncia la etiqueta del contenedor);
// las pruebas siguen buscando ese texto visible, así que las consultas incluyen elementos ocultos.
configure({ defaultIncludeHiddenElements: true });

// Node 26 trae `ErrorEvent` global. Aquí `window` es el propio global (sin `dispatchEvent`) y React 19, al ver
// `window.ErrorEvent`, quiere despachar los errores no atrapados y truena con «window.dispatchEvent is not a function».
// Sin `ErrorEvent`, React los reporta por consola, igual que con Node 22.
if (typeof (globalThis as { dispatchEvent?: unknown }).dispatchEvent !== 'function') {
  delete (globalThis as { ErrorEvent?: unknown }).ErrorEvent;
}

// La Esfera de «Te escucho» dibuja con Skia y Reanimated, que no existen en las pruebas: aquí es una vista que sí pide el
// volumen, como la real.
jest.mock('./src/ui/componentes/EsferaVoz', () => {
  const { createElement, useEffect } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    EsferaVoz: ({
      testID,
      suscribirVolumen,
    }: {
      testID?: string;
      suscribirVolumen: ((alNivel: (n: number) => void) => () => void) | null;
    }) => {
      useEffect(() => suscribirVolumen?.(() => undefined), [suscribirVolumen]);
      return createElement(View, { testID });
    },
  };
});

// La Esfera de Inicio también dibuja con Skia: en las pruebas es una vista; su cifra, su fecha y sus días son texto real.
jest.mock('./src/ui/componentes/Esfera', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Esfera: () => createElement(View, { testID: 'esfera' }) };
});

// Las animaciones infinitas (el orbe que respira, sus ondas, la onda de voz y «pensando») no corren en las pruebas:
// solo gastarían CPU en cada pantalla del asistente y nada las mide. Las finitas (entrada de turnos, la barra del día)
// sí corren. Se asigna sin `jest.spyOn` para que `restoreAllMocks` de una prueba no las vuelva a encender.
Animated.loop = (() => ({
  start: () => {},
  stop: () => {},
  reset: () => {},
})) as unknown as typeof Animated.loop;
