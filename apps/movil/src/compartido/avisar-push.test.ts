import { afterEach, describe, expect, it, vi } from 'vitest';
import { almacenEnMemoria } from '../db/llave';
import type { ErrorCompartido } from '../nube/compartido-nube';
import {
  avisoCompartidoEncendido,
  CLAVE_PUSH,
  RENOVAR_MS,
  sincronizarAvisoPush,
  type PuertoPush,
  type TokenPush,
} from './avisar-push';

const T0 = 1_800_000_000_000;

function banco() {
  const estado: { token: TokenPush | null; falla: ErrorCompartido | null } = {
    token: { plataforma: 'ios', token: 'uno' },
    falla: null,
  };
  const respuesta = async () =>
    estado.falla ? { ok: false as const, error: estado.falla } : { ok: true as const };
  const push = {
    token: vi.fn(async () => estado.token),
    olvidar: vi.fn(async () => {}),
    alRecibir: () => () => {},
  } satisfies PuertoPush;
  const cliente = { registrarDispositivo: vi.fn(respuesta), quitarDispositivo: vi.fn(respuesta) };
  const almacen = almacenEnMemoria();
  const correr = (mas: Partial<Parameters<typeof sincronizarAvisoPush>[0]> = {}) =>
    sincronizarAvisoPush({
      activo: true,
      push,
      cliente,
      almacen,
      silencio: { inicio: '22:00', fin: '08:00' },
      desfaseMin: -360,
      ahora: T0,
      ...mas,
    });
  return { estado, push, cliente, almacen, correr };
}

describe('alta del aviso de gastos compartidos', () => {
  it('manda el identificador y el horario en minutos, una sola vez al día', async () => {
    const b = banco();
    expect(await b.correr()).toBe(true);
    expect(b.cliente.registrarDispositivo).toHaveBeenCalledWith({
      plataforma: 'ios',
      token: 'uno',
      silencio: { inicio: 1320, fin: 480 },
      desfaseMin: -360,
    });
    await b.correr({ ahora: T0 + RENOVAR_MS - 1 });
    expect(b.push.token).toHaveBeenCalledTimes(1);
    b.estado.token = { plataforma: 'ios', token: 'dos' };
    await b.correr({ ahora: T0 + RENOVAR_MS });
    expect(b.cliente.registrarDispositivo).toHaveBeenLastCalledWith(
      expect.objectContaining({ token: 'dos' }),
    );
  });

  it('cambiar el horario silencioso o de zona horaria lo actualiza enseguida', async () => {
    const b = banco();
    await b.correr();
    await b.correr({ silencio: { inicio: '23:00', fin: '08:00' } });
    await b.correr({ silencio: { inicio: '23:00', fin: '08:00' }, desfaseMin: 60 });
    expect(b.cliente.registrarDispositivo).toHaveBeenCalledTimes(3);
  });

  it('apagado desde el principio no pide identificador ni habla con el servidor', async () => {
    const b = banco();
    expect(await b.correr({ activo: false })).toBe(true);
    expect(b.push.token).not.toHaveBeenCalled();
    expect(b.push.olvidar).not.toHaveBeenCalled();
    expect(b.cliente.quitarDispositivo).not.toHaveBeenCalled();
  });

  it('sin identificador (build sin Google) o sin red no queda como dado de alta', async () => {
    const b = banco();
    b.estado.token = null;
    expect(await b.correr()).toBe(false);
    b.estado.token = { plataforma: 'android', token: 'x' };
    b.estado.falla = 'sin_red';
    expect(await b.correr()).toBe(false);
    expect(b.almacen.obtener(CLAVE_PUSH)).toBeNull();
    b.estado.falla = null;
    expect(await b.correr()).toBe(true);
  });
});

describe('encendido por build', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('apagado por omisión; solo 1 lo enciende', () => {
    for (const [valor, esperado] of [
      ['', false],
      ['0', false],
      ['1', true],
    ] as const) {
      vi.stubEnv('EXPO_PUBLIC_AVISOS_COMPARTIDO', valor);
      expect(avisoCompartidoEncendido()).toBe(esperado);
    }
  });
});

describe('baja', () => {
  it('al apagarlo deja de recibir, avisa al servidor y no repite', async () => {
    const b = banco();
    await b.correr();
    expect(await b.correr({ activo: false })).toBe(true);
    await b.correr({ activo: false });
    expect(b.push.olvidar).toHaveBeenCalledTimes(1);
    expect(b.cliente.quitarDispositivo.mock.calls).toEqual([['uno']]);
    expect(b.almacen.obtener(CLAVE_PUSH)).toBeNull();
  });

  it('sin red el teléfono deja de recibir y la baja se reintenta; encenderlo antes lo da de alta otra vez', async () => {
    const b = banco();
    await b.correr();
    b.estado.falla = 'sin_red';
    expect(await b.correr({ activo: false })).toBe(false);
    expect(b.push.olvidar).toHaveBeenCalledTimes(1);
    b.estado.falla = null;
    await b.correr({ ahora: T0 + 1000 });
    expect(b.cliente.registrarDispositivo).toHaveBeenCalledTimes(2);
    expect(await b.correr({ activo: false })).toBe(true);
    expect(b.almacen.obtener(CLAVE_PUSH)).toBeNull();
  });

  it('si el servidor ya no reconoce la sesión, no hay nada que quitar', async () => {
    const b = banco();
    await b.correr();
    b.estado.falla = 'sin_sesion';
    expect(await b.correr({ activo: false })).toBe(true);
  });
});
