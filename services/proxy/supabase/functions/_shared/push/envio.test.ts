// Envío a Google y Apple con llaves de mentira: firma válida, encabezados, texto sin datos y qué hacer con cada error.
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  crearEnvioPush,
  CUERPO_AVISO,
  leerLlaveApns,
  leerLlaveFcm,
  mensajeApns,
  mensajeFcm,
  type DestinoPush,
} from './envio.ts';

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = (k: typeof rsa.privateKey) => k.export({ type: 'pkcs8', format: 'pem' }).toString();
const b64 = (t: string) => Buffer.from(t).toString('base64');

const fcm = leerLlaveFcm(
  b64(
    JSON.stringify({ project_id: 'proy', client_email: 'x@proy.example', private_key: pem(rsa.privateKey) }),
  ),
);
const apns = leerLlaveApns({
  llaveB64: b64(pem(ec.privateKey)),
  idLlave: 'KID',
  equipo: 'EQUIPO',
  tema: 'com.app',
});

const android: DestinoPush = { token: 'tok-android', plataforma: 'android', silencio: false };
const ios: DestinoPush = { token: 'ab'.repeat(32), plataforma: 'ios', silencio: false };

function red(responder: (url: string) => Response | Promise<Response> = () => new Response('{}')) {
  const pedidos: { url: string; init: RequestInit; cabeceras: Record<string, string> }[] = [];
  return {
    pedidos,
    fetch: async (url: string, init: RequestInit) => {
      pedidos.push({ url, init, cabeceras: init.headers as Record<string, string> });
      if (url.includes('oauth2')) return Response.json({ access_token: 'acceso', expires_in: 3600 });
      return responder(url);
    },
  };
}
const jwtDe = (jwt: string) => {
  const [c = '', p = '', f = ''] = jwt.split('.');
  const json = (x: string) => JSON.parse(Buffer.from(x, 'base64url').toString()) as Record<string, unknown>;
  return {
    cabecera: json(c),
    cuerpo: json(p),
    base: Buffer.from(`${c}.${p}`),
    firma: Buffer.from(f, 'base64url'),
  };
};

describe('texto', () => {
  it('lleva solo un aviso genérico y la pantalla que abre', () => {
    expect(JSON.parse(mensajeFcm(android).message.data.body)).toEqual({ ruta: '/compartido' });
    expect(mensajeApns(ios).body).toEqual({ ruta: '/compartido' });
    expect(CUERPO_AVISO).not.toMatch(/[\d$]/);
  });

  it('en horario silencioso va sin sonido y sin urgencia', () => {
    expect(mensajeApns({ ...ios, silencio: true }).aps).toMatchObject({ 'interruption-level': 'passive' });
    expect(mensajeApns({ ...ios, silencio: true }).aps).not.toHaveProperty('sound');
    expect(mensajeFcm({ ...android, silencio: true }).message.android).toMatchObject({
      priority: 'NORMAL',
      notification: { channel_id: 'compartido-silencio' },
    });
  });
});

describe('envío', () => {
  it('Android: cambia la llave por un acceso (firma RS256 válida) y lo reutiliza', async () => {
    const r = red();
    const enviar = crearEnvioPush({ fcm, apns, fetch: r.fetch, ahora: () => 1_800_000_000_000 });
    expect(await enviar?.([android])).toEqual({ enviados: 1, fallidos: 0, invalidos: [] });
    await enviar?.([android]);
    expect(r.pedidos.map((p) => new URL(p.url).host)).toEqual([
      'oauth2.googleapis.com',
      'fcm.googleapis.com',
      'fcm.googleapis.com',
    ]);
    const j = jwtDe(new URLSearchParams(r.pedidos[0]?.init.body as string).get('assertion') ?? '');
    expect(j.cuerpo).toMatchObject({
      iss: 'x@proy.example',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
    });
    expect(verify('sha256', j.base, rsa.publicKey, j.firma)).toBe(true);
    expect(r.pedidos[1]?.url).toBe('https://fcm.googleapis.com/v1/projects/proy/messages:send');
    expect(r.pedidos[1]?.cabeceras.authorization).toBe('Bearer acceso');
  });

  it('iPhone: va directo a Apple con firma ES256 válida, y el token dura un bloque de 30 minutos', async () => {
    let t = 1_800_000_000_000;
    const r = red();
    const enviar = crearEnvioPush({ fcm: null, apns, fetch: r.fetch, ahora: () => t });
    await enviar?.([ios]);
    t += 60_000;
    await enviar?.([ios]);
    t += 30 * 60_000;
    await enviar?.([ios]);
    const [uno, dos, tres] = r.pedidos;
    expect(uno?.url).toBe(`https://api.push.apple.com/3/device/${ios.token}`);
    expect(uno?.cabeceras).toMatchObject({
      'apns-topic': 'com.app',
      'apns-push-type': 'alert',
      'apns-priority': '10',
    });
    expect(dos?.cabeceras.authorization).toBe(uno?.cabeceras.authorization);
    expect(tres?.cabeceras.authorization).not.toBe(uno?.cabeceras.authorization);
    const j = jwtDe((uno?.cabeceras.authorization ?? '').replace('bearer ', ''));
    expect(j.cabecera).toEqual({ alg: 'ES256', kid: 'KID' });
    expect(j.cuerpo).toEqual({ iss: 'EQUIPO', iat: 1_800_000_000 });
    const llave = { key: createPublicKey(ec.privateKey), dsaEncoding: 'ieee-p1363' as const };
    expect(verify('sha256', j.base, llave, j.firma)).toBe(true);
  });

  it('distingue un teléfono que ya no existe de una falla pasajera', async () => {
    const casos: [DestinoPush, number, string, 'invalido' | 'fallido'][] = [
      [android, 404, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}', 'invalido'],
      [android, 400, '{"error":{"details":[{"fieldViolations":[{"field":"message.token"}]}]}}', 'invalido'],
      [android, 400, '{"error":{"status":"INVALID_ARGUMENT"}}', 'fallido'],
      [android, 503, '', 'fallido'],
      [ios, 410, '{"reason":"Unregistered"}', 'invalido'],
      [ios, 400, '{"reason":"BadDeviceToken"}', 'invalido'],
      [ios, 403, '{"reason":"InvalidProviderToken"}', 'fallido'],
      [ios, 429, '{"reason":"TooManyProviderTokenUpdates"}', 'fallido'],
    ];
    for (const [d, status, cuerpo, esperado] of casos) {
      const r = red(() => new Response(cuerpo, { status }));
      const enviar = crearEnvioPush({ fcm, apns, fetch: r.fetch, ahora: () => 0 });
      expect(await enviar?.([d]), cuerpo).toEqual({
        enviados: 0,
        fallidos: esperado === 'fallido' ? 1 : 0,
        invalidos: esperado === 'invalido' ? [d.token] : [],
      });
    }
  });

  it('un teléfono que falla no detiene a los demás, y sin la llave de su sistema cuenta como fallido', async () => {
    const r = red((url) => {
      if (url.includes('apple')) throw new Error('sin red');
      return new Response('{}');
    });
    const enviar = crearEnvioPush({ fcm, apns, fetch: r.fetch, ahora: () => 0 });
    expect(await enviar?.([ios, android])).toEqual({ enviados: 1, fallidos: 1, invalidos: [] });
    const soloApple = crearEnvioPush({ fcm: null, apns, fetch: red().fetch, ahora: () => 0 });
    expect(await soloApple?.([ios, android])).toEqual({ enviados: 1, fallidos: 1, invalidos: [] });
  });
});

describe('llaves', () => {
  it('si faltan o están mal, los avisos quedan apagados', () => {
    expect(leerLlaveFcm(undefined)).toBeNull();
    expect(leerLlaveFcm('###')).toBeNull();
    expect(leerLlaveFcm(b64('{"project_id":"x"}'))).toBeNull();
    const datos = { idLlave: 'K', equipo: 'E', tema: 't' };
    expect(leerLlaveApns({ ...datos, llaveB64: undefined })).toBeNull();
    expect(leerLlaveApns({ ...datos, llaveB64: b64('otra cosa') })).toBeNull();
    expect(leerLlaveApns({ ...datos, idLlave: undefined, llaveB64: b64(pem(ec.privateKey)) })).toBeNull();
    expect(crearEnvioPush({ fcm: null, apns: null, fetch: red().fetch, ahora: () => 0 })).toBeNull();
  });
});
