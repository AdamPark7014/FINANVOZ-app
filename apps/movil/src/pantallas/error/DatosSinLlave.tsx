import { useState } from 'react';
import { View } from 'react-native';
import { Boton, espacio, Texto } from '../../ui';
import { BTN_REINTENTAR_PANTALLA } from './PantallaError';

export const TITULO_SIN_LLAVE = 'Tus datos no se abren en este teléfono';
export const TEXTO_SIN_LLAVE =
  'La llave que los protege se queda en el teléfono donde los guardaste.\n\nSi cambiaste de teléfono, empieza aquí y recupera tu respaldo. Si es el mismo de siempre, reinícialo e intenta de nuevo.';
export const BTN_EMPEZAR_AQUI = 'Empezar en este teléfono';
export const TEXTO_CONFIRMAR_EMPEZAR =
  'Se borra la copia que no abre. Tus movimientos solo vuelven si tienes un respaldo de Finanvoz.';
export const BTN_CONFIRMAR_EMPEZAR = 'Borrar la copia y empezar';
export const BTN_NO_EMPEZAR = 'Todavía no';

/**
 * La base está pero su llave no (teléfono nuevo restaurado desde el anterior). Antes solo decía «reinicia el teléfono» y
 * no había salida. Borrar pide una segunda confirmación: si la llave solo tardó, reintentar basta.
 */
export function DatosSinLlave({
  alReintentar,
  alEmpezar,
}: {
  alReintentar: () => void;
  alEmpezar: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  return (
    <View style={{ gap: espacio.l }} testID="datos-sin-llave">
      <Texto variante="titulo" accessibilityRole="header">
        {TITULO_SIN_LLAVE}
      </Texto>
      <Texto variante="cuerpo" tono="secundario">
        {confirmando ? TEXTO_CONFIRMAR_EMPEZAR : TEXTO_SIN_LLAVE}
      </Texto>
      {confirmando ? (
        <>
          <Boton etiqueta={BTN_NO_EMPEZAR} alPresionar={() => setConfirmando(false)} />
          <Boton
            etiqueta={BTN_CONFIRMAR_EMPEZAR}
            variante="secundario"
            alPresionar={alEmpezar}
            testID="sin-llave-confirmar"
          />
        </>
      ) : (
        <>
          <Boton etiqueta={BTN_REINTENTAR_PANTALLA} alPresionar={alReintentar} />
          <Boton
            etiqueta={BTN_EMPEZAR_AQUI}
            variante="secundario"
            alPresionar={() => setConfirmando(true)}
            testID="sin-llave-empezar"
          />
        </>
      )}
    </View>
  );
}
