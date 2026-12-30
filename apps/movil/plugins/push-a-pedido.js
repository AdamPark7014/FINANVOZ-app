// Config plugin: Firebase no crea el identificador del teléfono al abrir la app, solo cuando la app lo pide
// (con permiso de avisos y un grupo de gastos compartidos abierto; ver src/compartido/avisar-push.ts).
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const CLAVE = 'firebase_messaging_auto_init_enabled';

/** Escribe el `meta-data` en la aplicación principal; volver a correrlo no lo repite. */
function apagarAltaAutomatica(manifiesto) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifiesto);
  AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, CLAVE, 'false');
  return manifiesto;
}

const conPushAPedido = (config) =>
  withAndroidManifest(config, (c) => {
    c.modResults = apagarAltaAutomatica(c.modResults);
    return c;
  });

module.exports = conPushAPedido;
module.exports.apagarAltaAutomatica = apagarAltaAutomatica;
