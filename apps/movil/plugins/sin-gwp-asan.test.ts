import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

interface Manifiesto {
  manifest: { application: { $: Record<string, string> }[] };
}

const plugin = createRequire(import.meta.url)('./sin-gwp-asan.js') as {
  apagarGwpAsan(m: Manifiesto): Manifiesto;
};

describe('sin-gwp-asan', () => {
  it('apaga GWP-ASan en la aplicación principal y conserva lo demás', () => {
    const m = plugin.apagarGwpAsan({
      manifest: {
        application: [{ $: { 'android:name': '.MainApplication', 'android:allowBackup': 'false' } }],
      },
    });
    expect(m.manifest.application[0]?.$).toEqual({
      'android:name': '.MainApplication',
      'android:allowBackup': 'false',
      'android:gwpAsanMode': 'never',
    });
  });

  it('está registrado en app.json', () => {
    const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')) as {
      expo: { plugins: unknown[] };
    };
    expect(app.expo.plugins).toContain('./plugins/sin-gwp-asan.js');
  });
});
