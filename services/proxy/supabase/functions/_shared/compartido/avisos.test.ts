// Aviso al teléfono de la otra persona al publicar en un grupo (migración `…_avisos_push.sql` en PGlite): a quién,
// cuándo, con qué horario y qué queda guardado. El envío a Google y Apple se prueba en `../push/envio.test.ts`.
import { randomBytes, randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lineaRegistro } from '../nlu/registro.ts';
import { abrirServidor, peticion, type ServidorPrueba } from './__pruebas__/servidor.ts';
import { crearManejadorCompartido } from './manejador.ts';

let s: ServidorPrueba;
let A: string;
let B: string;
let grupo: string;

afterEach(() => s.db.close());
beforeEach(async () => {
  s = await abrirServidor();
  [A, B] = [await s.usuario(), await s.usuario()];
  const creado = await llamar(A, 'grupos');
  grupo = creado.cuerpo.grupo_id as string;
  await llamar(B, 'unirse', { grupo_id: grupo, codigo_union: creado.cuerpo.codigo_union });
});

async function llamar(usuario: string | null, ruta: string, cuerpo?: unknown) {
  const r = await s.manejador(peticion(usuario, ruta, cuerpo));
  return { estado: r.status, cuerpo: (await r.json()) as Record<string, unknown> };
}
const evento = () => ({ id: randomUUID(), blob: randomBytes(120).toString('base64') });
const publicar = (quien: string, eventos = [evento()]) =>
  llamar(quien, 'eventos', { grupo_id: grupo, eventos });
const tokenIos = () => randomBytes(32).toString('hex');
const tokenAndroid = () =>
  `${randomBytes(11).toString('base64url')}:${randomBytes(100).toString('base64url')}`;
const alta = (quien: string | null, token: string, mas: Record<string, unknown> = {}) =>
  llamar(quien, 'dispositivo', {
    accion: 'alta',
    token,
    plataforma: /^[0-9a-f]{64}$/.test(token) ? 'ios' : 'android',
    silencio: null,
    desfase_min: -360,
    ...mas,
  });
const guardados = async () =>
  (await s.db.query<{ token: string; usuario: string }>('select token, usuario from dispositivos_push')).rows;
const olvidarFreno = () => s.db.exec(`update dispositivos_push set avisado_en = null`);

describe('a quién se avisa', () => {
  it('al publicar avisa a los teléfonos de la otra persona, nunca a los propios', async () => {
    const [deA, deB, deB2] = [tokenIos(), tokenAndroid(), tokenIos()];
    expect(await alta(A, deA)).toEqual({ estado: 200, cuerpo: { ok: true } });
    await alta(B, deB);
    await alta(B, deB2);
    expect((await publicar(A)).estado).toBe(200);
    expect(s.avisos).toHaveLength(1);
    expect(s.avisos[0]).toHaveLength(2);
    expect(s.avisos[0]).toEqual(
      expect.arrayContaining([
        { token: deB, plataforma: 'android', silencio: false },
        { token: deB2, plataforma: 'ios', silencio: false },
      ]),
    );
  });

  it('una persona de otro grupo no recibe nada', async () => {
    const C = await s.usuario();
    await alta(C, tokenIos());
    await publicar(A);
    expect(s.avisos).toEqual([]);
  });

  it('varias publicaciones seguidas avisan una vez; a los 5 minutos vuelve a avisar', async () => {
    await alta(B, tokenIos());
    await publicar(A);
    await publicar(A);
    expect(s.avisos).toHaveLength(1);
    await s.db.exec(`update dispositivos_push set avisado_en = now() - interval '6 minutes'`);
    await publicar(A);
    expect(s.avisos).toHaveLength(2);
  });

  it('repetir una publicación vieja, un grupo cerrado o un error no avisan', async () => {
    await alta(B, tokenIos());
    const e = evento();
    await publicar(A, [e]);
    await olvidarFreno();
    await s.db.exec(`update eventos_compartidos set recibido_en = recibido_en - interval '10 minutes'`);
    expect((await publicar(A, [e])).estado).toBe(200);
    expect((await publicar(A, [{ ...evento(), id: e.id }])).estado).toBe(409);
    await llamar(B, 'salir', { grupo_id: grupo });
    expect((await publicar(A)).estado).toBe(403);
    expect(s.avisos).toHaveLength(1);
  });
});

describe('horario silencioso', () => {
  it('dentro del horario del teléfono (también si cruza la medianoche) el aviso va sin sonido', async () => {
    const ahora = Math.floor(Date.now() / 60_000) % 1440;
    const m = (x: number) => (((ahora - 360 + x) % 1440) + 1440) % 1440;
    const casos: [{ inicio: number; fin: number } | null, boolean][] = [
      [{ inicio: m(-30), fin: m(30) }, true],
      [{ inicio: m(-720), fin: m(30) }, true],
      [{ inicio: m(30), fin: m(90) }, false],
      [{ inicio: m(30), fin: m(-30) }, false],
      [{ inicio: m(0), fin: m(0) }, false],
      [null, false],
    ];
    const t = tokenIos();
    for (const [silencio, esperado] of casos) {
      await alta(B, t, { silencio });
      await olvidarFreno();
      await publicar(A);
      expect(s.avisos.at(-1), JSON.stringify(silencio)).toEqual([
        { token: t, plataforma: 'ios', silencio: esperado },
      ]);
    }
  });
});

describe('alta y baja', () => {
  it('volver a dar de alta actualiza; otra sesión en el mismo teléfono se queda con él', async () => {
    const t = tokenAndroid();
    await alta(A, t);
    await alta(A, t, { silencio: { inicio: 1320, fin: 480 } });
    expect(await guardados()).toEqual([{ token: t, usuario: A }]);
    await alta(B, t);
    expect(await guardados()).toEqual([{ token: t, usuario: B }]);
  });

  it('la baja es idempotente y solo quita los propios', async () => {
    const t = tokenIos();
    await alta(B, t);
    await llamar(A, 'dispositivo', { accion: 'baja', token: t });
    expect(await guardados()).toHaveLength(1);
    for (let i = 0; i < 2; i++) {
      expect((await llamar(B, 'dispositivo', { accion: 'baja', token: t })).estado).toBe(200);
    }
    expect(await guardados()).toEqual([]);
  });

  it('guarda cinco teléfonos por persona: sale el que lleva más sin abrirse, nunca el nuevo', async () => {
    const tokens = Array.from({ length: 6 }, tokenIos);
    for (const [i, t] of tokens.entries()) {
      await alta(B, t);
      await s.db.query(
        `update dispositivos_push set actualizado_en = now() - $2::int * interval '1 hour' where token = $1`,
        [t, 10 - i],
      );
    }
    expect((await guardados()).map((f) => f.token).sort()).toEqual(tokens.slice(1).sort());
  });

  it('borrar la cuenta borra sus teléfonos', async () => {
    await alta(B, tokenIos());
    await s.db.query('delete from auth.users where id = $1', [B]);
    expect(await guardados()).toEqual([]);
  });

  it('rechaza sin sesión y lo que no cumple el contrato', async () => {
    const t = tokenIos();
    expect((await alta(null, t)).estado).toBe(401);
    for (const mal of [
      { token: 'corto' },
      { token: `${'a'.repeat(63)}/` },
      { token: tokenAndroid(), plataforma: 'ios' },
      { plataforma: 'web' },
      { silencio: { inicio: 0, fin: 1440 } },
      { desfase_min: 900 },
      { nombre: 'mi teléfono' },
    ]) {
      expect((await alta(A, t, mal)).estado, JSON.stringify(mal)).toBe(400);
    }
    expect(await guardados()).toEqual([]);
  });

  it('ninguna sesión lee ni escribe la tabla directo', async () => {
    await alta(B, tokenIos());
    for (const quien of [null, A, B]) {
      await expect(s.como(quien, 'select * from dispositivos_push')).rejects.toThrow(/permission denied/);
      await expect(s.como(quien, `select public.compartido_avisar('${A}', '${grupo}')`)).rejects.toThrow(
        /permission denied/,
      );
    }
  });
});

describe('si el aviso falla', () => {
  it('borra los identificadores que ya no existen y conserva los demás', async () => {
    const [vivo, muerto] = [tokenIos(), tokenIos()];
    await alta(B, vivo);
    await alta(B, muerto);
    s.responderPush(async () => ({ enviados: 1, fallidos: 0, invalidos: [muerto] }));
    await publicar(A);
    expect((await guardados()).map((f) => f.token)).toEqual([vivo]);
  });

  it('publicar contesta igual aunque el envío truene, y el registro no lleva datos', async () => {
    const t = tokenIos();
    await alta(B, t);
    s.responderPush(async () => {
      throw new Error(t);
    });
    expect((await publicar(A)).estado).toBe(200);
    const lineas = s.registros.map(lineaRegistro).join('\n');
    expect(s.registros.at(-1)).toMatchObject({ endpoint: '/compartido/aviso', codigo: 'aviso_fallido' });
    for (const dato of [A, B, grupo, t]) expect(lineas).not.toContain(dato);
  });

  it('publicar no espera al aviso, y sin llaves ni siquiera busca teléfonos', async () => {
    const base = {
      configurado: true,
      verificarUsuario: async () => A,
      aleatorio: (k: number) => new Uint8Array(k),
      ahora: () => 0,
      registrar: () => {},
    };
    const llamadas: string[] = [];
    const llamarBase = async (f: string) => {
      llamadas.push(f);
      return f === 'compartido_avisar'
        ? { codigo: 'ok', destinos: [{ token: 't', plataforma: 'ios', silencio: false }] }
        : { codigo: 'ok', eventos: [] };
    };
    const cuerpo = () => peticion(A, 'eventos', { grupo_id: grupo, eventos: [evento()] });
    const pendientes: Promise<void>[] = [];
    const lento = crearManejadorCompartido({
      ...base,
      llamar: llamarBase,
      enviarPush: () => new Promise(() => {}),
      despues: (t) => pendientes.push(t),
    });
    expect((await lento(cuerpo())).status).toBe(200);
    expect(pendientes).toHaveLength(1);
    llamadas.length = 0;
    const sinLlaves = crearManejadorCompartido({
      ...base,
      llamar: llamarBase,
      enviarPush: null,
      despues: () => {},
    });
    expect((await sinLlaves(cuerpo())).status).toBe(200);
    expect(llamadas).toEqual(['compartido_publicar']);
  });
});
