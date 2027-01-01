import { useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PrellenadoR2 } from '../../asistente/registro';
import { descartarPorInterpretar } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  Boton,
  EsquemaFijo,
  espacio,
  heroeDia,
  margenPantalla,
  oro,
  Pantalla,
  Texto,
  useTema,
} from '../../ui';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { FormularioMovimiento, type MovimientoGuardado } from '../principal/FormularioMovimiento';
import { ProveedorAvisos } from '../principal/ProveedorAvisos';
import { ACCESIBILIDAD_CERRAR_R2, BTN_CERRAR_R2, PISTA_CERRAR_R2, textoEstoOiR2, TITULO_R2 } from './textos';

/**
 * R2 «formulario corto» (maqueta Registrar R2): lo que abre «Cambiar» en la tarjeta «Entendí» o la reparación de
 * «No entendí», con lo dicho ya puesto. Es una hoja modal (`/registrar`); al guardar vuelve al asistente, que
 * muestra «Registré…» con Deshacer. Lo dicho llega en memoria, nunca en la ruta (regla 9).
 */
export function PantallaR2({
  prellenado,
  alCerrar,
  alGuardado,
}: {
  prellenado: PrellenadoR2 | null;
  alCerrar: () => void;
  /** Lo guardado, para el asistente (`avisarGuardadoR2`). */
  alGuardado: (g: MovimientoGuardado) => void;
}) {
  const { ctx } = useSesion();
  const h = heroeDia[useTema().esquema];
  const [inicial] = useState(prellenado);
  const { oido, porInterpretarId, ...datos } = inicial ?? {};
  return (
    // Fuera de las pestañas: el aviso de errores del formulario vive aquí mismo.
    <ProveedorAvisos>
      {/* En iPhone es una hoja: ya empieza debajo de la hora, y el área segura de arriba dejaba un hueco. */}
      <SafeAreaView
        edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}
        style={{ backgroundColor: h.fondo, ...(Platform.OS === 'ios' ? { paddingTop: espacio.l } : {}) }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espacio.m,
            paddingHorizontal: margenPantalla,
            paddingVertical: espacio.xs,
          }}
        >
          <EsquemaFijo.Provider value="oscuro">
            <Boton
              etiqueta={BTN_CERRAR_R2}
              variante="texto"
              ancho="contenido"
              alPresionar={alCerrar}
              etiquetaAccesible={ACCESIBILIDAD_CERRAR_R2}
              pista={PISTA_CERRAR_R2}
              testID="boton-cerrar-registrar"
              style={{ marginLeft: -espacio.s }}
            />
          </EsquemaFijo.Provider>
          <Texto
            variante="subtitulo"
            testID="registrar-titulo"
            accessibilityRole="header"
            style={{ color: h.texto }}
          >
            {TITULO_R2}
          </Texto>
          <View style={{ width: 64 }} />
        </View>
      </SafeAreaView>
      <Pantalla
        testID="pantalla-registrar"
        bordes={['left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <FormularioMovimiento
          enPlaca
          cabecera={
            oido ? (
              <View
                testID="r2-esto-oi"
                accessible
                accessibilityRole="text"
                accessibilityLabel={textoEstoOiR2(oido)}
                style={{ gap: espacio.xs, paddingBottom: espacio.xs }}
              >
                <Texto variante="etiqueta" accessible={false} style={{ color: oro.medio }}>
                  Esto oí
                </Texto>
                <Texto variante="subtitulo" accessible={false} style={{ color: h.texto }}>
                  «{oido}»
                </Texto>
                <Texto variante="secundario" accessible={false} style={{ color: h.textoSecundario }}>
                  Revisa y registra.
                </Texto>
              </View>
            ) : null
          }
          prellenado={datos}
          alRegistrado={(g) => {
            if (porInterpretarId) {
              try {
                descartarPorInterpretar(ctx, porInterpretarId);
              } catch {
                // Ya no estaba en «Por revisar».
              }
            }
            alGuardado(g);
          }}
          // Después de guardar (también la cuenta dividida) se vuelve al asistente.
          alGuardar={alCerrar}
        />
        <View style={{ height: espacio.xxxl }} />
      </Pantalla>
    </ProveedorAvisos>
  );
}
