import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { archivoGoogle } from '../app.config';

interface Manifiesto {
  manifest: {
    application: { $: Record<string, string>; 'meta-data'?: { $: Record<string, string> }[] }[];
  };
}
const plugin = createRequire(import.meta.url)('./push-a-pedido.js') as {
  apagarAltaAutomatica(m: Manifiesto): Manifiesto;
};
const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')) as {
  expo: { plugins: unknown[]; android: Record<string, unknown> };
};

describe('push-a-pedido', () => {
  it('Firebase no crea el identificador al abrir la app; correrlo dos veces no lo repite', () => {
    const m: Manifiesto = { manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } };
    plugin.apagarAltaAutomatica(plugin.apagarAltaAutomatica(m));
    expect(m.manifest.application[0]?.['meta-data']).toEqual([
      { $: { 'android:name': 'firebase_messaging_auto_init_enabled', 'android:value': 'false' } },
    ]);
  });

  it('está en app.json junto con los avisos de producción de Apple', () => {
    expect(app.expo.plugins).toContain('./plugins/push-a-pedido.js');
    expect(app.expo.plugins).toContainEqual(['expo-notifications', { color: '#0A6B57', mode: 'production' }]);
  });

  it('el archivo de Google llega solo por variable, nunca desde app.json', () => {
    expect(app.expo.android).not.toHaveProperty('googleServicesFile');
    expect(archivoGoogle(undefined)).toEqual({});
    expect(archivoGoogle(' ')).toEqual({});
    expect(archivoGoogle('/tmp/google-services.json')).toEqual({
      googleServicesFile: '/tmp/google-services.json',
    });
  });
});
