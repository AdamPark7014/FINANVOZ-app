import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

interface Estilos {
  resources: { style: { $: Record<string, string>; item: { $: { name: string }; _: string }[] }[] };
}

const plugin = createRequire(import.meta.url)('./arranque.js') as {
  FONDO: string;
  conservarTema(codigo: string): string;
  estilos(m: Estilos): Estilos;
  pintarStoryboard(xml: string): string;
  seguirHastaPintar(codigo: string): string;
};
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const STORYBOARD = `<imageView image="SplashScreen"/>
<color key="backgroundColor" systemColor="systemBackgroundColor"/>
<image name="SplashScreenLogo" width="100" height="90.333335876464844"/>`;
const APP_DELEGATE = `    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif`;

describe('arranque', () => {
  it('pinta el storyboard del iPhone con el fondo de las placas', () => {
    const xml = plugin.pintarStoryboard(STORYBOARD);
    expect(xml).toContain('red="0.0784" green="0.1294" blue="0.1137"');
    expect(xml).not.toContain('systemBackgroundColor');
    expect(xml).toContain('<image name="SplashScreen" width="288" height="288"/>');
    expect(plugin.pintarStoryboard(xml)).toBe(xml);
  });

  it('deja la imagen puesta hasta que React pinta, una sola vez', () => {
    const codigo = plugin.seguirHastaPintar(APP_DELEGATE);
    expect(codigo.indexOf('activityIndicatorViewFactory')).toBeGreaterThan(
      codigo.indexOf('startReactNative'),
    );
    expect(plugin.seguirHastaPintar(codigo)).toBe(codigo);
  });

  it('Android conserva el tema de arranque en la actividad y en los estilos', () => {
    const codigo = plugin.conservarTema('    setTheme(R.style.AppTheme);\n    super.onCreate(null)');
    expect(codigo).toContain('setTheme(R.style.Theme_App_SplashScreen)');
    expect(plugin.conservarTema(codigo)).toBe(codigo);
    const e = plugin.estilos({
      resources: {
        style: [
          {
            $: { name: 'Theme.App.SplashScreen', parent: 'AppTheme' },
            item: [{ $: { name: 'android:windowBackground' }, _: '@drawable/splashscreen_logo' }],
          },
        ],
      },
    });
    expect(e.resources.style).toHaveLength(1);
    expect(e.resources.style[0]?.item).toEqual([
      { $: { name: 'android:windowBackground' }, _: '@drawable/arranque' },
    ]);
  });

  it('avisa si la plantilla de Expo cambia', () => {
    expect(() => plugin.pintarStoryboard('<document/>')).toThrow(/plantilla/);
    expect(() => plugin.seguirHastaPintar('')).toThrow(/plantilla/);
    expect(() => plugin.conservarTema('')).toThrow(/plantilla/);
  });

  it('está registrado, con su imagen y el mismo verde que las placas', () => {
    const app = JSON.parse(leer('../app.json')) as {
      expo: { plugins: unknown[]; ios: { backgroundColor?: string } };
    };
    expect(app.expo.plugins).toContain('./plugins/arranque.js');
    expect(app.expo.ios.backgroundColor).toBe(plugin.FONDO);
    expect(leer('../src/ui/tokens.ts')).toContain(`fondo: '${plugin.FONDO}'`);
    expect(existsSync(new URL('../assets/arranque.png', import.meta.url))).toBe(true);
  });
});
