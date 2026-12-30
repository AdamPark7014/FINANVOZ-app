import { useEffect, useRef } from 'react';
import { useNotificaciones } from '../pantallas/avisos/notificaciones';
import { gruposAbiertos, obtenerPreferenciasAvisos, type DependenciasCompartido } from '../servicios';
import { useSesion } from '../sesion/ProveedorSesion';
import { sincronizarAvisoPush } from './avisar-push';

/** Tras una falla no se insiste con cada cambio: se espera esto o a la siguiente vez que se abra la app. */
export const ESPERA_TRAS_FALLA_MS = 5 * 60 * 1000;

/**
 * Mantiene este teléfono dado de alta (o de baja) para el aviso de gastos compartidos: al abrir la app y después de
 * cada cambio (grupo nuevo o cerrado, permiso, interruptor, horario). No pinta nada.
 */
export function RegistrarPush({
  deps,
  ahora = Date.now,
}: {
  deps: DependenciasCompartido;
  ahora?: () => number;
}) {
  const { ctx, version } = useSesion();
  const notificaciones = useNotificaciones();
  const estado = useRef({ corriendo: false, pendiente: false, falloEn: -Infinity });

  useEffect(() => {
    const push = notificaciones?.push;
    const cliente = deps.cliente;
    if (!notificaciones || !push || !cliente) return;
    const e = estado.current;
    const correr = async () => {
      if (e.corriendo) {
        e.pendiente = true;
        return;
      }
      e.corriendo = true;
      try {
        do {
          e.pendiente = false;
          if (ahora() - e.falloEn < ESPERA_TRAS_FALLA_MS) break;
          const pref = obtenerPreferenciasAvisos(ctx);
          const activo =
            pref.compartido &&
            gruposAbiertos(ctx).length > 0 &&
            (await notificaciones.permiso()) === 'concedido';
          const listo = await sincronizarAvisoPush({
            activo,
            push,
            cliente,
            almacen: deps.almacen,
            silencio: pref.silencio,
            desfaseMin: -new Date(ahora()).getTimezoneOffset(),
            ahora: ahora(),
          });
          if (!listo) e.falloEn = ahora();
        } while (e.pendiente);
      } catch {
        // Sin detalle (regla 9): se reintenta más tarde.
        e.falloEn = ahora();
      } finally {
        e.corriendo = false;
      }
    };
    void correr();
  }, [ctx, version, notificaciones, deps, ahora]);

  return null;
}
