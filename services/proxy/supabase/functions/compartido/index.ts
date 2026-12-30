// Edge Function `compartido` = `POST /compartido/grupos|codigo|unirse|salir|eventos|dispositivo` y `GET /compartido/eventos`
// (docs/03-ARQUITECTURA.md §5.10 y §6, M16). URL: https://<ref>.supabase.co/functions/v1/compartido/<ruta>.
// Se despliega con la verificación de JWT del gateway activa (sesión anónima o de correo de la app).
// Variables (las inyecta Supabase; nunca en el repositorio, regla 8): SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
// Opcionales, para avisar al teléfono de la otra persona: PUSH_FCM_B64 (cuenta de servicio de Firebase) y
// PUSH_APNS_P8_B64, PUSH_APNS_ID y PUSH_APNS_EQUIPO (llave de Apple). Sin ellas nadie recibe avisos.
// El servidor solo guarda eventos cifrados en el teléfono (E17); nunca ve la llave del grupo.
// Privacidad (regla 9): solo se registran ruta y código (`_shared/compartido/manejador.ts`).
import { createClient } from '@supabase/supabase-js';
import { crearManejadorCompartido } from '../_shared/compartido/manejador.ts';
import { registrarEnConsola } from '../_shared/nlu/registro.ts';
import { crearEnvioPush, leerLlaveApns, leerLlaveFcm } from '../_shared/push/envio.ts';

declare const EdgeRuntime: { waitUntil(trabajo: Promise<unknown>): void } | undefined;

const env = (nombre: string) => Deno.env.get(nombre)?.trim() || undefined;
const url = env('SUPABASE_URL');
const llave = env('SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(url ?? '', llave ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

const manejador = crearManejadorCompartido({
  configurado: url !== undefined && llave !== undefined,
  async verificarUsuario(jwt) {
    const { data, error } = await supabase.auth.getUser(jwt);
    return error || !data.user ? null : data.user.id;
  },
  async llamar(funcion, parametros) {
    const { data, error } = await supabase.rpc(funcion, parametros);
    if (error) throw new Error('rpc');
    return data;
  },
  aleatorio: (n) => crypto.getRandomValues(new Uint8Array(n)),
  ahora: () => Date.now(),
  registrar: registrarEnConsola,
  enviarPush: crearEnvioPush({
    fcm: leerLlaveFcm(env('PUSH_FCM_B64')),
    apns: leerLlaveApns({
      llaveB64: env('PUSH_APNS_P8_B64'),
      idLlave: env('PUSH_APNS_ID'),
      equipo: env('PUSH_APNS_EQUIPO'),
      tema: 'com.finanvoz.app',
    }),
    fetch: (u, init) => fetch(u, init),
    ahora: () => Date.now(),
  }),
  despues(trabajo) {
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  },
});

Deno.serve(manejador);
