/** Avisos del servidor con `expo-notifications`: el identificador de Google (Android) o Apple (iPhone). */
import { Platform } from 'react-native';
import { almacenExpo } from '../db/expo';
import { quitarAvisoPush, type PuertoPush } from './avisar-push';
import { dependenciasCompartidoExpo } from './expo';

type ModuloExpo = typeof import('expo-notifications');

/** Los mismos nombres que usa el servidor (`services/proxy/supabase/functions/_shared/push/envio.ts`). */
const CANAL = 'compartido';
const CANAL_SILENCIO = 'compartido-silencio';
const RUTA = '/compartido';
const ESPERA_MS = 20_000;
/** «Borrar todo» no se queda esperando al servidor. */
const ESPERA_BORRAR_MS = 4_000;

function conLimite<T>(trabajo: Promise<T>, ms: number): Promise<T | null> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<null>((r) => {
    reloj = setTimeout(() => r(null), ms);
  });
  return Promise.race([trabajo, limite]).finally(() => clearTimeout(reloj));
}

export function crearPuertoPush(N: ModuloExpo): PuertoPush {
  return {
    token: async () => {
      try {
        if (Platform.OS === 'android') {
          await N.setNotificationChannelAsync(CANAL, {
            name: 'Gastos compartidos',
            importance: N.AndroidImportance.DEFAULT,
          });
          await N.setNotificationChannelAsync(CANAL_SILENCIO, {
            name: 'Gastos compartidos en horario silencioso',
            importance: N.AndroidImportance.LOW,
          });
        }
        // Una build sin `google-services.json` rechaza aquí: ese teléfono sigue sin estos avisos.
        const t = await conLimite(N.getDevicePushTokenAsync(), ESPERA_MS);
        if (!t || typeof t.data !== 'string' || (t.type !== 'android' && t.type !== 'ios')) return null;
        return { plataforma: t.type, token: t.data };
      } catch {
        return null;
      }
    },
    olvidar: () => N.unregisterForNotificationsAsync(),
    alRecibir: (f) => {
      const s = N.addNotificationReceivedListener((n) => {
        if (n.request.content.data?.ruta === RUTA) f();
      });
      return () => s.remove();
    },
  };
}

/** «Borrar todo»: este teléfono deja de recibir avisos antes de perder la sesión con la que se dio de alta. */
export async function olvidarPushApp(): Promise<void> {
  try {
    const { cliente } = dependenciasCompartidoExpo();
    if (!cliente) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- carga perezosa del módulo nativo
    const N = require('expo-notifications') as ModuloExpo;
    await conLimite(
      quitarAvisoPush({ push: crearPuertoPush(N), cliente, almacen: almacenExpo }),
      ESPERA_BORRAR_MS,
    );
  } catch {
    // Borrar todo nunca se detiene por esto.
  }
}
