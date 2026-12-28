import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deBase64 } from '@cartera/respaldo';
import { agregarFoto, mensajeError, PESO_FOTO } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import { Boton, espacio, FUENTE, Pantalla, radio, Texto, useTema } from '../../ui';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { borrarCopia } from '../estados-cuenta/expo';
import { useAvisoRegistro } from '../principal/useAvisoRegistro';
import {
  BTN_ABRIR_AJUSTES,
  BTN_CANCELAR,
  BTN_PERMITIR_CAMARA,
  BTN_TOMAR,
  CAMARA_BLOQUEADA,
  ERROR_CAMARA,
  INSTRUCCION_CAMARA,
  MENSAJE_FOTO,
  PERMISO_CAMARA,
  TITULO_CAMARA,
  TOMANDO,
} from './textos';

/** Un ticket se lee bien con unos 1.9 millones de puntos; más solo pesa. */
const PUNTOS = 1_920_000;
/** Si la foto sale pesada se vuelve a tomar con más compresión. */
const CALIDADES = [0.5, 0.25, 0.1] as const;

/** La medida más grande que no pasa de `PUNTOS`; si todas pasan, la más chica. `undefined` = la que diga el teléfono. */
export function medidaDeFoto(medidas: readonly string[]): string | undefined {
  const leidas = medidas
    .flatMap((texto) => {
      const m = /^(\d+)x(\d+)$/.exec(texto);
      return m ? [{ texto, puntos: Number(m[1]) * Number(m[2]) }] : [];
    })
    .sort((a, b) => a.puntos - b.puntos);
  return (leidas.filter((m) => m.puntos <= PUNTOS).at(-1) ?? leidas[0])?.texto;
}

/** La cámara para la foto del ticket. La foto va cifrada a la base y la copia temporal se borra. */
export function CamaraTicket({ transaccionId, alCerrar }: { transaccionId: string; alCerrar: () => void }) {
  const { ctx } = useSesion();
  const { c } = useTema();
  const avisar = useAvisoRegistro();
  const [permiso, pedirPermiso, revisarPermiso] = useCameraPermissions();
  const camara = useRef<CameraView>(null);
  const viva = useRef(true);
  const [medida, setMedida] = useState<string | undefined>(undefined);
  const [lista, setLista] = useState(false);
  const [tomando, setTomando] = useState(false);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const bloqueada = permiso !== null && !permiso.granted && !permiso.canAskAgain;

  useEffect(() => {
    viva.current = true;
    return () => {
      viva.current = false;
    };
  }, []);
  // Al volver de Ajustes se relee el permiso para seguir sin salir.
  useEffect(() => {
    if (!bloqueada) return;
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') revisarPermiso().catch(() => {});
    });
    return () => sub.remove();
  }, [bloqueada, revisarPermiso]);

  const preparar = async () => {
    try {
      setMedida(medidaDeFoto((await camara.current?.getAvailablePictureSizesAsync()) ?? []));
    } catch {
      // Sin medidas, la cámara usa la suya y la compresión hace el resto.
    }
    if (viva.current) setLista(true);
  };

  const tomar = async () => {
    setErrorBase(null);
    setTomando(true);
    try {
      let bytes: Uint8Array | null = null;
      for (const quality of CALIDADES) {
        const foto = await camara.current?.takePictureAsync({ quality, base64: true, exif: false });
        if (foto?.uri) borrarCopia(foto.uri);
        bytes = foto?.base64 ? deBase64(foto.base64) : null;
        if (bytes === null || bytes.length <= PESO_FOTO) break;
      }
      // Si se cerró mientras tanto, no se guarda.
      if (!viva.current) return;
      if (bytes === null) return setError(ERROR_CAMARA);
      let deshacer: string;
      try {
        deshacer = agregarFoto(ctx, transaccionId, bytes).deshacer;
      } catch (e) {
        return setError(mensajeError(e));
      }
      alCerrar();
      avisar(MENSAJE_FOTO, deshacer);
    } catch {
      // Falla del teléfono, sin detalle (regla 9).
      if (viva.current) setError(ERROR_CAMARA);
    } finally {
      if (viva.current) setTomando(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={alCerrar} statusBarTranslucent>
      {permiso?.granted ? (
        <SafeAreaView
          testID="camara-ticket"
          accessibilityViewIsModal
          style={{ flex: 1, backgroundColor: c.fondo, padding: espacio.l, gap: espacio.m }}
        >
          <Text
            accessibilityRole="header"
            style={{ fontFamily: FUENTE, fontSize: 22, lineHeight: 28, fontWeight: '600', color: c.texto }}
          >
            {TITULO_CAMARA}
          </Text>
          <Texto tono="secundario" accessibilityLiveRegion="polite">
            {tomando ? TOMANDO : INSTRUCCION_CAMARA}
          </Texto>
          <View style={{ flex: 1, borderRadius: radio.l, overflow: 'hidden' }}>
            <CameraView
              ref={camara}
              style={{ flex: 1 }}
              facing="back"
              mode="picture"
              animateShutter={false}
              {...(medida ? { pictureSize: medida } : {})}
              onCameraReady={() => void preparar()}
              accessibilityLabel={INSTRUCCION_CAMARA}
            />
          </View>
          <MensajeEnLinea texto={error} error testID="camara-error" />
          <Boton
            testID="camara-tomar"
            etiqueta={BTN_TOMAR}
            deshabilitado={!lista || tomando}
            alPresionar={() => void tomar()}
          />
          <Boton testID="camara-cancelar" etiqueta={BTN_CANCELAR} variante="texto" alPresionar={alCerrar} />
        </SafeAreaView>
      ) : (
        <Pantalla testID="camara-permiso">
          <Texto variante="titulo" accessibilityRole="header">
            {TITULO_CAMARA}
          </Texto>
          <Texto>{bloqueada ? CAMARA_BLOQUEADA : PERMISO_CAMARA}</Texto>
          <Boton
            testID="camara-permitir"
            etiqueta={bloqueada ? BTN_ABRIR_AJUSTES : BTN_PERMITIR_CAMARA}
            alPresionar={() => {
              if (bloqueada) Linking.openSettings().catch(() => {});
              else pedirPermiso().catch(() => {});
            }}
          />
          <Boton testID="camara-cancelar" etiqueta={BTN_CANCELAR} variante="texto" alPresionar={alCerrar} />
        </Pantalla>
      )}
    </Modal>
  );
}
