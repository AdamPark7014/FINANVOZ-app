import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useCaptura } from '../../captura/ProveedorCaptura';
import { desactivarCaptura, fijarModoAvisoCaptura, obtenerEstadoCaptura } from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, espacio, Icono, Texto, useTema } from '../../ui';
import { ActivarCaptura } from '../captura/ActivarCaptura';
import { GrupoChips, OCULTAR_ETIQUETA_VISIBLE } from '../principal/Chip';
import {
  BTN_ACTIVAR_CAPTURA,
  BTN_DESACTIVAR_CAPTURA,
  DESC_AVISO_AL_CAPTURAR,
  ETIQUETA_AVISO_AL_CAPTURAR,
  ETIQUETA_BLOQUE_AVISO_CAPTURAR,
  ETIQUETA_CAPTURA_APAGADA,
  ETIQUETA_CAPTURA_NO_DISPONIBLE,
  ESTADO_APAGADA,
  ESTADO_NO_DISPONIBLE,
  etiquetaCapturaActiva,
  OPCIONES_MODO_AVISO,
  PISTA_ACTIVAR_CAPTURA,
  PISTA_DESACTIVAR_CAPTURA,
  PREGUNTA_MODO_AVISO,
  SECCION_CAPTURA,
  textoCapturaActiva,
} from './captura-textos';
import { CeldaGrupo, Grupo } from '../../ui/componentes/Lista';

/**
 * Ajustes → Captura automática (`08 §3.1`: "Puedes desactivarlo cuando quieras en Ajustes"). Desactivar vacía
 * la lista blanca nativa: desde ese momento toda notificación se descarta sin guardarse (regla 10). Solo Android:
 * en iPhone no se muestra.
 */
export function SeccionCaptura() {
  // En iPhone no hay captura de notificaciones (`02 §25`): sin sección que solo diga «no disponible».
  if (Platform.OS === 'ios') return null;
  return <SeccionCapturaAndroid />;
}

function SeccionCapturaAndroid() {
  const { ctx, refrescar } = useSesion();
  const { c } = useTema();
  const { puente } = useCaptura();
  const estado = useVista(obtenerEstadoCaptura);
  const [activando, setActivando] = useState(false);
  // iOS no deja que una app lea los avisos de otras: en iPhone la sección solo diría «No disponible».
  if (Platform.OS === 'ios') return null;
  return (
    <Grupo testID="ajustes-captura" titulo={SECCION_CAPTURA} testIDTitulo="ajustes-captura-titulo">
      <CeldaGrupo>
        {activando ? (
          <ActivarCaptura testID="ajustes-captura" alTerminar={() => setActivando(false)} />
        ) : estado.activada ? (
          <>
            <Texto
              variante="cuerpo"
              testID="ajustes-captura-estado"
              accessibilityLabel={etiquetaCapturaActiva(estado.apps.length)}
            >
              {textoCapturaActiva(estado.apps.length)}
            </Texto>
            <Texto
              variante="etiqueta"
              testID="ajustes-captura-aviso-titulo"
              accessibilityRole="header"
              accessibilityLabel={ETIQUETA_BLOQUE_AVISO_CAPTURAR}
            >
              {ETIQUETA_AVISO_AL_CAPTURAR}
            </Texto>
            <Texto
              variante="secundario"
              tono="secundario"
              testID="ajustes-captura-aviso-desc"
              {...OCULTAR_ETIQUETA_VISIBLE}
            >
              {DESC_AVISO_AL_CAPTURAR}
            </Texto>
            <Texto
              variante="secundario"
              testID="ajustes-captura-aviso-pregunta"
              {...OCULTAR_ETIQUETA_VISIBLE}
            >
              {PREGUNTA_MODO_AVISO}
            </Texto>
            <GrupoChips
              prefijoTestID="ajustes-captura-aviso"
              etiqueta={PREGUNTA_MODO_AVISO}
              opciones={OPCIONES_MODO_AVISO}
              valor={estado.modoAviso}
              alCambiar={(modo) => {
                fijarModoAvisoCaptura(ctx, modo);
                refrescar();
              }}
            />
            <Boton
              etiqueta={BTN_DESACTIVAR_CAPTURA}
              variante="secundario"
              alPresionar={() => {
                desactivarCaptura(ctx);
                void puente?.fijarListaBlanca([]);
                refrescar();
              }}
              testID="ajustes-captura-desactivar"
              pista={PISTA_DESACTIVAR_CAPTURA}
              style={{ marginTop: espacio.s }}
            />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: c.superficieAlterna,
                }}
              >
                <Icono nombre="campana" color={c.textoSecundario} tamano={20} grosor={1.9} />
              </View>
              <Texto
                variante="cuerpo"
                tono="secundario"
                testID="ajustes-captura-estado"
                accessibilityLabel={puente ? ETIQUETA_CAPTURA_APAGADA : ETIQUETA_CAPTURA_NO_DISPONIBLE}
                style={{ flex: 1 }}
              >
                {puente ? ESTADO_APAGADA : ESTADO_NO_DISPONIBLE}
              </Texto>
            </View>
            {puente ? (
              <Boton
                etiqueta={BTN_ACTIVAR_CAPTURA}
                alPresionar={() => setActivando(true)}
                testID="ajustes-captura-activar"
                pista={PISTA_ACTIVAR_CAPTURA}
              />
            ) : null}
          </>
        )}
      </CeldaGrupo>
    </Grupo>
  );
}
