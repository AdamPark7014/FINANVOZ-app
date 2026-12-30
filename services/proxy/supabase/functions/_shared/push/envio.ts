// Envío del aviso de gastos compartidos: Android por Firebase (FCM HTTP v1) y iPhone directo a Apple (APNs). El texto
// es fijo y genérico: Google y Apple nunca reciben nombres, montos ni de qué grupo se trata.
// Privacidad (regla 9): esto no registra nada; devuelve solo cuántos salieron y qué identificadores ya no existen.

export const TITULO_AVISO = 'Gastos compartidos';
export const CUERPO_AVISO = 'Hay algo nuevo en un gasto compartido. Ábrelo para verlo.';
export const RUTA_AVISO = '/compartido';
/** Un aviso nuevo reemplaza al anterior en vez de acumularse. */
export const ETIQUETA_AVISO = 'compartido';
/** Canales de Android que crea la app (`apps/movil/src/pantallas/avisos/expo.ts`). */
export const CANAL_AVISO = 'compartido';
export const CANAL_AVISO_SILENCIO = 'compartido-silencio';
/** Si el teléfono está apagado más de un día, el aviso ya no llega. */
export const VIGENCIA_S = 24 * 60 * 60;
const TIEMPO_MS = 10_000;
const ALCANCE_FCM = 'https://www.googleapis.com/auth/firebase.messaging';
const URL_TOKEN = 'https://oauth2.googleapis.com/token';

export interface DestinoPush {
  token: string;
  plataforma: 'android' | 'ios';
  silencio: boolean;
}

export interface LlaveFcm {
  proyecto: string;
  correo: string;
  /** PKCS#8 en PEM. */
  llave: string;
}

export interface LlaveApns {
  /** Archivo `.p8` en PEM. */
  llave: string;
  idLlave: string;
  equipo: string;
  /** Identificador de la app en la App Store. */
  tema: string;
}

export interface OpcionesEnvio {
  fcm: LlaveFcm | null;
  apns: LlaveApns | null;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  ahora: () => number;
}

export interface ResultadoEnvio {
  enviados: number;
  fallidos: number;
  /** Identificadores que ya no existen y hay que borrar. */
  invalidos: string[];
}

type Entrega = 'enviado' | 'fallido' | 'invalido';

const utf8 = new TextEncoder();

function base64Url(datos: Uint8Array): string {
  let s = '';
  for (const b of datos) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const crudo = atob(texto);
  const salida = new Uint8Array(new ArrayBuffer(crudo.length));
  for (let i = 0; i < crudo.length; i++) salida[i] = crudo.charCodeAt(i);
  return salida;
}

const dePem = (pem: string) => deBase64(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));

async function firmarJwt(
  tipo: 'RS256' | 'ES256',
  pem: string,
  cabecera: Record<string, string>,
  cuerpo: Record<string, string | number>,
): Promise<string> {
  const importar =
    tipo === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' };
  const firmar = tipo === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'ECDSA', hash: 'SHA-256' };
  const llave = await crypto.subtle.importKey('pkcs8', dePem(pem), importar, false, ['sign']);
  const parte = (v: unknown) => base64Url(utf8.encode(JSON.stringify(v)));
  const base = `${parte({ alg: tipo, ...cabecera })}.${parte(cuerpo)}`;
  const firma = await crypto.subtle.sign(firmar, llave, utf8.encode(base));
  return `${base}.${base64Url(new Uint8Array(firma))}`;
}

/** Mensaje de FCM. `data.body` es JSON porque así lo lee `expo-notifications` al tocar el aviso. */
export function mensajeFcm(d: DestinoPush) {
  return {
    message: {
      token: d.token,
      notification: { title: TITULO_AVISO, body: CUERPO_AVISO },
      data: { body: JSON.stringify({ ruta: RUTA_AVISO }) },
      android: {
        priority: d.silencio ? 'NORMAL' : 'HIGH',
        ttl: `${VIGENCIA_S}s`,
        collapse_key: ETIQUETA_AVISO,
        notification: {
          channel_id: d.silencio ? CANAL_AVISO_SILENCIO : CANAL_AVISO,
          tag: ETIQUETA_AVISO,
          visibility: 'PRIVATE',
        },
      },
    },
  };
}

/** Cuerpo para Apple. `body` fuera de `aps` son los datos que lee `expo-notifications` al tocar el aviso. */
export function mensajeApns(d: DestinoPush) {
  return {
    aps: {
      alert: { title: TITULO_AVISO, body: CUERPO_AVISO },
      'thread-id': ETIQUETA_AVISO,
      'interruption-level': d.silencio ? 'passive' : 'active',
      ...(d.silencio ? {} : { sound: 'default' }),
    },
    body: { ruta: RUTA_AVISO },
  };
}

/** Prepara el envío; `null` si no hay ninguna llave (los avisos quedan apagados y lo demás sigue igual). */
export function crearEnvioPush(
  o: OpcionesEnvio,
): ((destinos: readonly DestinoPush[]) => Promise<ResultadoEnvio>) | null {
  if (!o.fcm && !o.apns) return null;
  let accesoFcm: { valor: string; vence: number } | null = null;
  let accesoApns: { valor: string; emitido: number } | null = null;

  async function pedir(
    url: string,
    init: RequestInit,
  ): Promise<{ ok: boolean; status: number; texto: string }> {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), TIEMPO_MS);
    try {
      const r = await o.fetch(url, { ...init, method: 'POST', signal: corte.signal });
      return { ok: r.ok, status: r.status, texto: await r.text() };
    } finally {
      clearTimeout(reloj);
    }
  }

  async function tokenFcm(k: LlaveFcm): Promise<string> {
    const s = Math.floor(o.ahora() / 1000);
    if (accesoFcm && accesoFcm.vence > s + 60) return accesoFcm.valor;
    const jwt = await firmarJwt(
      'RS256',
      k.llave,
      { typ: 'JWT' },
      { iss: k.correo, scope: ALCANCE_FCM, aud: URL_TOKEN, iat: s, exp: s + 3600 },
    );
    const r = await pedir(URL_TOKEN, {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt,
      }).toString(),
    });
    if (!r.ok) throw new Error('fcm');
    const datos = JSON.parse(r.texto) as { access_token?: unknown; expires_in?: unknown };
    if (typeof datos.access_token !== 'string') throw new Error('fcm');
    accesoFcm = { valor: datos.access_token, vence: s + (Number(datos.expires_in) || 0) };
    return accesoFcm.valor;
  }

  /** Apple pide el mismo token entre 20 y 60 minutos: se renueva por bloques de 30. */
  async function tokenApns(k: LlaveApns): Promise<string> {
    const emitido = Math.floor(o.ahora() / 1_800_000) * 1800;
    if (accesoApns?.emitido !== emitido) {
      accesoApns = {
        emitido,
        valor: await firmarJwt('ES256', k.llave, { kid: k.idLlave }, { iss: k.equipo, iat: emitido }),
      };
    }
    return accesoApns.valor;
  }

  async function porFcm(k: LlaveFcm, d: DestinoPush): Promise<Entrega> {
    const r = await pedir(`https://fcm.googleapis.com/v1/projects/${k.proyecto}/messages:send`, {
      headers: { authorization: `Bearer ${await tokenFcm(k)}`, 'content-type': 'application/json' },
      body: JSON.stringify(mensajeFcm(d)),
    });
    if (r.ok) return 'enviado';
    if (r.status === 404 && r.texto.includes('UNREGISTERED')) return 'invalido';
    if (r.status === 400 && r.texto.includes('"message.token"')) return 'invalido';
    return 'fallido';
  }

  async function porApns(k: LlaveApns, d: DestinoPush): Promise<Entrega> {
    const r = await pedir(`https://api.push.apple.com/3/device/${d.token}`, {
      headers: {
        authorization: `bearer ${await tokenApns(k)}`,
        'apns-topic': k.tema,
        'apns-push-type': 'alert',
        'apns-priority': d.silencio ? '5' : '10',
        'apns-collapse-id': ETIQUETA_AVISO,
        'apns-expiration': String(Math.floor(o.ahora() / 1000) + VIGENCIA_S),
        'content-type': 'application/json',
      },
      body: JSON.stringify(mensajeApns(d)),
    });
    if (r.ok) return 'enviado';
    if (r.status === 410 || /BadDeviceToken|DeviceTokenNotForTopic/.test(r.texto)) return 'invalido';
    return 'fallido';
  }

  return async (destinos) => {
    const entregas = await Promise.all(
      destinos.map(async (d): Promise<Entrega> => {
        try {
          if (d.plataforma === 'android') return o.fcm ? await porFcm(o.fcm, d) : 'fallido';
          return o.apns ? await porApns(o.apns, d) : 'fallido';
        } catch {
          return 'fallido';
        }
      }),
    );
    return {
      enviados: entregas.filter((e) => e === 'enviado').length,
      fallidos: entregas.filter((e) => e === 'fallido').length,
      invalidos: destinos.filter((_, i) => entregas[i] === 'invalido').map((d) => d.token),
    };
  };
}

/** Cuenta de servicio de Firebase (JSON en base64). `null` si falta o no se entiende: Android queda sin avisos. */
export function leerLlaveFcm(b64: string | undefined): LlaveFcm | null {
  if (!b64) return null;
  try {
    const j = JSON.parse(new TextDecoder().decode(deBase64(b64))) as Record<string, unknown>;
    const { project_id: proyecto, client_email: correo, private_key: llave } = j;
    if (typeof proyecto !== 'string' || typeof correo !== 'string' || typeof llave !== 'string') return null;
    return { proyecto, correo, llave };
  } catch {
    return null;
  }
}

/** Llave `.p8` de Apple (en base64) con su id y equipo. `null` si falta algo: iPhone queda sin avisos. */
export function leerLlaveApns(v: {
  llaveB64: string | undefined;
  idLlave: string | undefined;
  equipo: string | undefined;
  tema: string;
}): LlaveApns | null {
  if (!v.llaveB64 || !v.idLlave || !v.equipo) return null;
  try {
    const llave = new TextDecoder().decode(deBase64(v.llaveB64));
    if (!llave.includes('PRIVATE KEY')) return null;
    return { llave, idLlave: v.idLlave, equipo: v.equipo, tema: v.tema };
  } catch {
    return null;
  }
}
