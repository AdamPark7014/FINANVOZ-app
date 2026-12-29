import { createContext, useContext } from 'react';

/**
 * La cortina de bloqueo está puesta. Lo provee la raíz; sin proveedor, `false`. Lo lee quien puede hacer algo detrás de
 * la cortina sin que se vea, como abrir el micrófono.
 */
export const ContextoBloqueo = createContext(false);

export function useAppBloqueada(): boolean {
  return useContext(ContextoBloqueo);
}
