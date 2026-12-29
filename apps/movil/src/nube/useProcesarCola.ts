import { useEffect } from 'react';
import { AppState } from 'react-native';
import { contarEsperandoConexion, procesarPorInterpretar } from '../servicios';
import { useSesion } from '../sesion/ProveedorSesion';

/**
 * CA-M3-05: al abrir la app, cada vez que vuelve internet y cada vez que la app regresa a primer plano, interpreta
 * las frases guardadas en orden y refresca las vistas si algo cambió. Sin nube no hace nada. Los errores se
 * callan: la frase sigue en la cola (regla 9: nada del texto llega a logs).
 *
 * Volver a primer plano cuenta porque «lo intento más tarde» también se dice cuando hay red y el servicio falló:
 * ahí la red no «vuelve» y, sin esto, la frase esperaba hasta cerrar y abrir la app.
 */
export function useProcesarCola(): void {
  const { ctx, nube, refrescar } = useSesion();
  useEffect(() => {
    if (!nube) return;
    let vigente = true;
    let corriendo = false;
    const correr = () => {
      // Una corrida a la vez: reconectar y volver a primer plano suelen llegar juntos.
      if (corriendo || contarEsperandoConexion(ctx) === 0) return;
      corriendo = true;
      procesarPorInterpretar(ctx, nube)
        .then((r) => {
          if (vigente && r.aplicadas + r.porRevisar > 0) refrescar();
        })
        .catch(() => {
          // Sin consentimiento o base cerrada: se intenta otra vez al reconectar.
        })
        .finally(() => {
          corriendo = false;
        });
    };
    correr();
    const dejar = nube.conectividad.alReconectar(correr);
    const alVolver = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') correr();
    });
    return () => {
      vigente = false;
      dejar();
      alVolver.remove();
    };
  }, [ctx, nube, refrescar]);
}
