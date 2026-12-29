import { describe, expect, it } from 'vitest';
import { leerCuerpo } from './cuerpo.ts';

/** Petición con el cuerpo en trozos (sin `Content-Length`), que cuenta cuántos se pidieron. */
function enTrozos(trozos: Uint8Array[]) {
  const estado = { pedidos: 0, cancelado: false };
  const body = new ReadableStream<Uint8Array>(
    {
      pull(c) {
        const t = trozos[estado.pedidos];
        if (t === undefined) return c.close();
        estado.pedidos++;
        c.enqueue(t);
      },
      cancel() {
        estado.cancelado = true;
      },
    },
    { highWaterMark: 0 },
  );
  const init = { method: 'POST', body, duplex: 'half' } as unknown as RequestInit;
  return { req: new Request('https://x.test/', init), estado };
}

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request('https://x.test/', { method: 'POST', body, headers });

describe('leerCuerpo', () => {
  it('devuelve el texto exacto hasta el límite y null un byte después', async () => {
    expect(await leerCuerpo(post('12345'), 5)).toBe('12345');
    expect(await leerCuerpo(post('123456'), 5)).toBeNull();
  });

  it('cuenta bytes, no letras', async () => {
    expect(await leerCuerpo(post('ñññ'), 6)).toBe('ñññ');
    expect(await leerCuerpo(post('ñññ'), 5)).toBeNull();
  });

  it('una letra partida entre dos trozos se arma bien', async () => {
    const bytes = new TextEncoder().encode('año');
    const { req } = enTrozos([bytes.slice(0, 2), bytes.slice(2)]);
    expect(await leerCuerpo(req, 10)).toBe('año');
  });

  it('sin cuerpo es texto vacío', async () => {
    expect(await leerCuerpo(new Request('https://x.test/', { method: 'POST' }), 10)).toBe('');
  });

  it('deja de leer en cuanto se pasa, sin pedir el resto', async () => {
    const { req, estado } = enTrozos(Array.from({ length: 1000 }, () => new Uint8Array(1024)));
    expect(await leerCuerpo(req, 2048)).toBeNull();
    expect(estado).toEqual({ pedidos: 3, cancelado: true });
  });

  it('si el tamaño declarado ya se pasa, no lee nada', async () => {
    const { req, estado } = enTrozos([new Uint8Array(10)]);
    req.headers.set('content-length', '999999');
    expect(await leerCuerpo(req, 100)).toBeNull();
    expect(estado.pedidos).toBe(0);
  });
});
