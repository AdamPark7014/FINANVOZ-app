import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { BotonHablar } from '../../voz';

interface MicrofonoPublicado {
  readonly boton: BotonHablar;
  readonly alManteniendo: (manteniendo: boolean) => void;
}

interface Valor {
  readonly actual: RefObject<MicrofonoPublicado | null>;
  /** Cambia el botón publicado (se lee al tocar, sin volver a pintar la barra). */
  readonly publicar: (m: MicrofonoPublicado | null) => void;
  /** Qué hace «Inicio» en la barra cuando ya se está en Inicio. */
  readonly alTocarInicio: RefObject<(() => void) | null>;
  /** Hay un asistente montado que atiende el micrófono de la barra. */
  readonly listo: boolean;
  readonly escuchando: boolean;
  readonly setListo: (v: boolean) => void;
  readonly setEscuchando: (v: boolean) => void;
  /** Lo que mide la barra de abajo, para que el aviso quede encima. */
  readonly alto: number;
  readonly setAlto: (v: number) => void;
}

const Contexto = createContext<Valor | null>(null);

/**
 * El micrófono vive en la barra de abajo, pero quien escucha es el asistente de Inicio: él publica aquí su botón y la
 * barra lo usa tal cual, con mantener, deslizar para cancelar y la acción del lector.
 */
export function ProveedorMicrofonoBarra({ children }: { children: ReactNode }) {
  const actual = useRef<MicrofonoPublicado | null>(null);
  const alTocarInicio = useRef<(() => void) | null>(null);
  const [listo, setListo] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [alto, setAlto] = useState(0);
  const publicar = useCallback((m: MicrofonoPublicado | null) => {
    actual.current = m;
  }, []);
  const valor = useMemo(
    () => ({ actual, publicar, alTocarInicio, listo, escuchando, setListo, setEscuchando, alto, setAlto }),
    [publicar, listo, escuchando, alto],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useMicrofonoBarra(): Valor | null {
  return useContext(Contexto);
}

/** Alto de la barra de pestañas; 0 si la pantalla no la lleva. */
export function useAltoBarra(): number {
  return useContext(Contexto)?.alto ?? 0;
}

/** Tocar «Inicio» estando en Inicio: cierra la conversación (`null`, nada que cerrar). */
export function useAlTocarInicio(accion: (() => void) | null): void {
  const ref = useContext(Contexto)?.alTocarInicio;
  useEffect(() => {
    if (!ref) return;
    // eslint-disable-next-line react-hooks/immutability -- es un ref compartido por contexto; no se lee al pintar
    ref.current = accion;
    return () => {
      ref.current = null;
    };
  }, [ref, accion]);
}

/** Desde el asistente. Devuelve `true` si la barra lleva el micrófono (entonces la pantalla no pone otro). */
export function usePublicarMicrofono(
  activo: boolean,
  escuchando: boolean,
  boton: BotonHablar,
  alManteniendo: (manteniendo: boolean) => void,
): boolean {
  const valor = useContext(Contexto);
  const publicar = valor?.publicar;
  const setListo = valor?.setListo;
  const setEscuchando = valor?.setEscuchando;
  useLayoutEffect(() => {
    if (activo) publicar?.({ boton, alManteniendo });
  });
  useEffect(() => {
    if (!activo || !publicar || !setListo) return;
    setListo(true);
    return () => {
      publicar(null);
      setListo(false);
    };
  }, [activo, publicar, setListo]);
  useEffect(() => {
    if (activo) setEscuchando?.(escuchando);
  }, [activo, escuchando, setEscuchando]);
  return activo && valor !== null;
}
