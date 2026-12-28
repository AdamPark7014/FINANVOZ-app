import { Pressable, Text, View } from 'react-native';
import type { VistaHoy } from '../../servicios';
import {
  cabeceraSeccion,
  cifraEnPalabras,
  coloresCategoria,
  espacio,
  formatearCentavos,
  FUENTE,
  heroeDia,
  Icono,
  margenPantalla,
  oro,
  useTema,
} from '../../ui';
import { useHeroeEnNavegacion } from '../navegacion/TonoNavegacion';
import { PISTA_OCULTAR_DESGLOSE, PISTA_VER_DESGLOSE, PISTA_VER_QUE_VIENE } from '../principal/textos';
import {
  BTN_VOLVER_INICIO,
  etiquetaDeltaDia,
  etiquetaPildoraDia,
  PISTA_VOLVER_INICIO,
  textoDeltaDia,
  textoPildoraDia,
} from './textos';

/**
 * La cifra del día mientras hay conversación: la misma placa oscura de las demás secciones, con «Hoy puedes gastar · hasta
 * el vie 30», la cifra y lo que cambió. Tocarla abre y cierra el mismo desglose que «Cómo lo calculé»
 * (`boton-desglose`); la X regresa a la Esfera.
 */
export function PildoraDia({
  vista,
  abierto,
  alPresionar,
  delta = null,
  arriba = 0,
  alCerrar = null,
}: {
  vista: VistaHoy;
  abierto: boolean;
  alPresionar: () => void;
  /** B+ (D3): cuánto cambió el día con el último registro de la sesión («−$7»); `null` sin cambio. */
  delta?: number | null;
  /** Lo que mide la barra de estado. */
  arriba?: number;
  /** Cierra la conversación; `null` mientras una pregunta espera respuesta. */
  alCerrar?: (() => void) | null;
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  // La placa llega hasta arriba: la hora y la batería van en claro.
  useHeroeEnNavegacion(true);
  const negativo = vista.estado === 'libre_negativo';
  const cifra = negativo ? 0 : vista.hoyPuedesCentavos;
  const texto = textoPildoraDia(vista);
  const textoDelta = delta === null ? null : textoDeltaDia(delta);
  // Sobre la placa siempre van los colores del oscuro.
  const tonoDelta = coloresCategoria.oscuro[delta !== null && delta > 0 ? 'super' : 'comidaFuera'];
  return (
    <View
      testID="placa-dia"
      style={{
        backgroundColor: h.fondo,
        paddingTop: arriba + espacio.s,
        paddingHorizontal: margenPantalla,
        paddingBottom: espacio.m,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
      }}
    >
      <Pressable
        testID="boton-desglose"
        onPress={alPresionar}
        accessibilityRole="button"
        accessibilityLabel={`${etiquetaPildoraDia(texto, cifraEnPalabras(cifra, 'pesos'))}${
          textoDelta && delta !== null ? `. ${etiquetaDeltaDia(delta)}` : ''
        }`}
        accessibilityHint={
          abierto ? PISTA_OCULTAR_DESGLOSE : negativo ? PISTA_VER_QUE_VIENE : PISTA_VER_DESGLOSE
        }
        accessibilityState={{ expanded: abierto }}
        style={({ pressed }) => ({ flex: 1, minHeight: 64, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.xs }}>
          <Text
            importantForAccessibility="no"
            style={{
              fontFamily: FUENTE,
              flexShrink: 1,
              fontSize: 15,
              lineHeight: 20,
              color: h.textoSecundario,
            }}
          >
            {texto}
          </Text>
          <View style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}>
            <Icono nombre="chevronAbajo" color={oro.sobreOscuro} tamano={16} grosor={2} />
          </View>
        </View>
        <View
          style={{
            flexDirection: 'row-reverse',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            alignItems: 'center',
            columnGap: espacio.m,
          }}
        >
          {textoDelta ? (
            <View
              testID="pildora-delta"
              style={{
                backgroundColor: tonoDelta.mosaico,
                borderRadius: 10,
                paddingHorizontal: espacio.s,
                paddingVertical: 2,
              }}
            >
              <Text
                importantForAccessibility="no"
                style={{
                  fontFamily: FUENTE,
                  fontSize: 15,
                  lineHeight: 20,
                  fontWeight: '600',
                  color: tonoDelta.icono,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {textoDelta}
              </Text>
            </View>
          ) : null}
          <Text
            testID="hoy-puedes"
            importantForAccessibility="no"
            style={{
              fontFamily: FUENTE,
              fontSize: 36,
              lineHeight: 44,
              letterSpacing: -1.4,
              color: negativo ? h.faltante : h.texto,
              fontVariant: ['tabular-nums'],
            }}
          >
            {formatearCentavos(cifra, 'pesos')}
          </Text>
        </View>
      </Pressable>
      {alCerrar ? (
        <Pressable
          testID="boton-volver-inicio"
          onPress={alCerrar}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={BTN_VOLVER_INICIO}
          accessibilityHint={PISTA_VOLVER_INICIO}
          style={({ pressed }) => ({
            width: cabeceraSeccion.circulo,
            height: cabeceraSeccion.circulo,
            borderRadius: cabeceraSeccion.circulo / 2,
            borderWidth: 1,
            borderColor: h.linea,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icono nombre="cerrar" color={h.texto} tamano={18} grosor={1.8} />
        </Pressable>
      ) : null}
    </View>
  );
}
