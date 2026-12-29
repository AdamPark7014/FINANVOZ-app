// Config plugin: apaga GWP-ASan en Android (`android:gwpAsanMode="never"` en <application>).
//
// GWP-ASan es un detector de errores de memoria que Android enciende al azar en algunos arranques. En x86_64
// (emuladores) se cae él mismo al recorrer la pila de las fibras de Hermes y se lleva la app al abrir:
// SIGSEGV en android_unsafe_frame_pointer_chase ← GuardedPoolAllocator::deallocate ← libhermesvm.so.
// Falla abierta en Hermes: https://github.com/facebook/hermes/issues/2225. Quitar este plugin cuando la
// versión de Hermes que traiga React Native la tenga corregida.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

function apagarGwpAsan(manifiesto) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifiesto);
  app.$['android:gwpAsanMode'] = 'never';
  return manifiesto;
}

module.exports = function sinGwpAsan(config) {
  return withAndroidManifest(config, (c) => {
    c.modResults = apagarGwpAsan(c.modResults);
    return c;
  });
};
module.exports.apagarGwpAsan = apagarGwpAsan;
