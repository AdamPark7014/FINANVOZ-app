import { afterEach, describe, expect, it, vi } from 'vitest';
import { respaldoNubeEncendido } from './config';

describe('respaldo en la nube por build', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('está apagado si la build no lo enciende con un 1', () => {
    for (const valor of [undefined, '', '0', 'true']) {
      vi.stubEnv('EXPO_PUBLIC_RESPALDO_NUBE', valor);
      expect(respaldoNubeEncendido()).toBe(false);
    }
    vi.stubEnv('EXPO_PUBLIC_RESPALDO_NUBE', '1');
    expect(respaldoNubeEncendido()).toBe(true);
  });
});
