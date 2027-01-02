// Config plugin: la imagen con la que abre Finanvoz (la F sobre el verde casi negro de las placas).
//
// Sin él, los dos teléfonos abren en blanco hasta que JavaScript pinta. Aquí el arranque del sistema lleva la marca y
// se queda puesto hasta que aparece la primera pantalla:
// - Android: el tema de arranque (y su versión de Android 12 en adelante) usa `drawable/arranque`, y la actividad
//   conserva ese tema en vez de cambiar a uno de fondo blanco.
// - iPhone: el storyboard cambia de color y de imagen, y la vista raíz de React lo enseña mientras carga.
//
// Hecho en casa para no sumar `expo-splash-screen` solo por esto. Si la plantilla de Expo cambia, truena el prebuild en
// vez de dejar el arranque en blanco sin avisar.
const fs = require('node:fs');
const path = require('node:path');
const {
  AndroidConfig,
  IOSConfig,
  withAndroidStyles,
  withAppDelegate,
  withDangerousMod,
  withMainActivity,
} = require('expo/config-plugins');

/** `heroeDia.claro.fondo` de `src/ui/tokens.ts`. */
const FONDO = '#14211D';
const IMAGEN = 'assets/arranque.png';
/** Puntos (iPhone) y dp (Android): la imagen mide el triple en pixeles. */
const LADO = 288;

const TEMA = 'Theme.App.SplashScreen';

const DIBUJO_ANDROID = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item>
    <shape android:shape="rectangle">
      <solid android:color="${FONDO}" />
    </shape>
  </item>
  <item android:gravity="center" android:width="${LADO}dp" android:height="${LADO}dp" android:drawable="@drawable/arranque_logo" />
</layer-list>
`;

/** Android 12 en adelante pone su propia pantalla de arranque: mismo fondo y misma imagen. */
const ESTILO_ANDROID_12 = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="${TEMA}" parent="AppTheme">
    <item name="android:windowBackground">@drawable/arranque</item>
    <item name="android:windowSplashScreenBackground">${FONDO}</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/arranque_logo</item>
  </style>
</resources>
`;

function cambiar(texto, buscado, nuevo, donde) {
  if (!texto.includes(buscado)) throw new Error(`arranque: la plantilla de Expo cambió (${donde}).`);
  return texto.replace(buscado, () => nuevo);
}

/** La actividad se queda con el tema de arranque (hereda de AppTheme) y no pasa por un fondo blanco. */
function conservarTema(codigo) {
  return /setTheme\(R\.style\.AppTheme\);?/.test(codigo)
    ? codigo.replace(/setTheme\(R\.style\.AppTheme\);?/, 'setTheme(R.style.Theme_App_SplashScreen)')
    : cambiar(
        codigo,
        'setTheme(R.style.Theme_App_SplashScreen)',
        'setTheme(R.style.Theme_App_SplashScreen)',
        'MainActivity',
      );
}

const canal = (i) => (parseInt(FONDO.slice(i, i + 2), 16) / 255).toFixed(4);

function pintarStoryboard(xml) {
  if (xml.includes('finanvoz-arranque')) return xml;
  const conFondo = cambiar(
    xml,
    '<color key="backgroundColor" systemColor="systemBackgroundColor"/>',
    `<!-- finanvoz-arranque --><color key="backgroundColor" red="${canal(1)}" green="${canal(3)}" blue="${canal(5)}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>`,
    'SplashScreen.storyboard',
  );
  return conFondo.replace(
    /<image name="SplashScreenLogo"[^>]*\/>/,
    `<image name="SplashScreen" width="${LADO}" height="${LADO}"/>`,
  );
}

const MARCA_IOS = '// finanvoz-arranque';

/** La vista raíz de React enseña el storyboard hasta su primera pantalla. */
function seguirHastaPintar(codigo) {
  if (codigo.includes(MARCA_IOS)) return codigo;
  const llamada =
    /factory\.startReactNative\(\s*withModuleName: "main",\s*in: window,\s*launchOptions: launchOptions\)/;
  const hallada = llamada.exec(codigo)?.[0];
  if (!hallada) throw new Error('arranque: la plantilla de Expo cambió (AppDelegate.swift).');
  return codigo.replace(
    hallada,
    () => `${hallada}

    ${MARCA_IOS}: la imagen del arranque sigue hasta que aparece la primera pantalla.
    if let raiz = window?.rootViewController?.view as? RCTSurfaceHostingView {
      raiz.activityIndicatorViewFactory = {
        UIStoryboard(name: "SplashScreen", bundle: nil).instantiateInitialViewController()?.view
      }
    }`,
  );
}

function estilos(modResults) {
  return AndroidConfig.Styles.assignStylesValue(modResults, {
    add: true,
    parent: { name: TEMA, parent: 'AppTheme' },
    name: 'android:windowBackground',
    value: '@drawable/arranque',
  });
}

function escribir(ruta, contenido) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, contenido);
}

module.exports = function arranque(config) {
  let c = withAndroidStyles(config, (m) => {
    m.modResults = estilos(m.modResults);
    return m;
  });
  c = withMainActivity(c, (m) => {
    m.modResults.contents = conservarTema(m.modResults.contents);
    return m;
  });
  c = withDangerousMod(c, [
    'android',
    (m) => {
      const res = path.join(m.modRequest.platformProjectRoot, 'app/src/main/res');
      escribir(path.join(res, 'drawable/arranque.xml'), DIBUJO_ANDROID);
      escribir(path.join(res, 'values-v31/arranque.xml'), ESTILO_ANDROID_12);
      escribir(
        path.join(res, 'drawable-xxhdpi/arranque_logo.png'),
        fs.readFileSync(path.join(m.modRequest.projectRoot, IMAGEN)),
      );
      return m;
    },
  ]);
  c = withAppDelegate(c, (m) => {
    m.modResults.contents = seguirHastaPintar(m.modResults.contents);
    return m;
  });
  return withDangerousMod(c, [
    'ios',
    (m) => {
      const raiz = IOSConfig.Paths.getSourceRoot(m.modRequest.projectRoot);
      const storyboard = path.join(raiz, 'SplashScreen.storyboard');
      fs.writeFileSync(storyboard, pintarStoryboard(fs.readFileSync(storyboard, 'utf8')));
      const imagen = path.join(raiz, 'Images.xcassets/SplashScreen.imageset');
      escribir(
        path.join(imagen, 'Contents.json'),
        JSON.stringify(
          {
            images: [{ idiom: 'universal', filename: 'arranque.png', scale: '3x' }],
            info: { author: 'xcode', version: 1 },
          },
          null,
          2,
        ),
      );
      escribir(
        path.join(imagen, 'arranque.png'),
        fs.readFileSync(path.join(m.modRequest.projectRoot, IMAGEN)),
      );
      return m;
    },
  ]);
};
Object.assign(module.exports, { FONDO, conservarTema, estilos, pintarStoryboard, seguirHastaPintar });
