import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { diasEsfera } from '../../servicios/esfera';
import type { ChipIntencion } from '../../asistente/chips';
import { useVista } from '../../sesion/ProveedorSesion';
import {
  cabeceraSeccion,
  cifraEnPalabras,
  espacio,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  golpe,
  heroeDia,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  oro,
  useTema,
} from '../../ui';
import { Esfera } from '../../ui/componentes/Esfera';
import { indiceEnAro } from '../../ui/componentes/esfera-sksl';
import { ETIQUETA_BUSCAR, PISTA_BUSCAR } from '../buscar/textos';
import { queAparto } from '../../servicios';
import { BotonTu } from '../navegacion/BotonTu';
import { OCULTAR_ETIQUETA_VISIBLE } from '../principal/Chip';
import {
  CONTEXTO_CIFRA_HOY_PUEDES,
  CONTEXTO_CIFRA_LIBRE_NEGATIVO,
  PISTA_OCULTAR_DESGLOSE,
  PISTA_VER_DESGLOSE,
  PISTA_VER_QUE_VIENE,
  TITULO_HOY_LIBRE_NEGATIVO,
  TITULO_HOY_PUEDES_GASTAR,
} from '../principal/textos';
import {
  BTN_COMO_LO_CALCULE,
  EJEMPLO_INTENCION,
  EJEMPLO_PASTILLA_VOZ,
  ETIQUETA_DIAS_ESFERA,
  ETIQUETA_TECLADO,
  PISTA_DIAS_ESFERA,
  PISTA_TECLADO,
  pistaEjemploIntencion,
  textoDiaEsfera,
  limiteDeLoQueViene,
  textoFaltanteHoy,
  textoLibreHasta,
  TITULO_PASTILLA_VOZ,
} from './textos';
import type { Asistente } from './useAsistente';

/** La luz en reposo: de arriba a la derecha. */
const LUZ = { x: 0.55, y: 0.75 } as const;
/** Lo que se queda a la vista un día elegido antes de volver a hoy. */
const REGRESO_MS = 2600;
/** El centro liso mide 0.575 del radio; el texto usa un poco menos para no tocar el filo. */
export const CENTRO_ESFERA = 0.52;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

/** La cifra cabe siempre en el centro: entre más larga, más chica. */
export function tamanoCifraEsfera(cifra: string, anchoCentro: number, escalaTexto: number): number {
  return Math.min(anchoCentro * 0.38, anchoCentro / (cifra.length * 0.6)) / Math.max(1, escalaTexto);
}

/**
 * La placa de Inicio (rediseño del 28-12-2026): la Esfera con los días de un pago al siguiente, la cifra de hoy al centro y
 * la pastilla para decir un gasto. Girar el aro (o tocarlo) enseña qué gastaste un día o cuánto podrías gastar otro, y
 * vuelve sola a hoy. Las cifras vienen de `VistaHoy` y `diasEsfera`: aquí solo se dibujan.
 */
export function HeroeEsfera({
  a,
  arriba,
  chipGaste,
  alAbrirTu,
  alBuscar,
  alGirar,
}: {
  a: Asistente;
  /** Lo que mide la barra de estado. */
  arriba: number;
  chipGaste: ChipIntencion | null;
  alAbrirTu: (() => void) | null;
  alBuscar: (() => void) | null;
  /** Mientras se gira el aro la pantalla no se desplaza. */
  alGirar: (girando: boolean) => void;
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const { width, fontScale } = useWindowDimensions();
  const vista = a.vista;
  const esfera = useVista((ctx) => diasEsfera(ctx, vista));
  const n = esfera.dias.length;
  const [elegido, setElegido] = useState<number | null>(null);
  const [luz, setLuz] = useState<{ x: number; y: number }>(LUZ);
  const [altoTotal, setAltoTotal] = useState(0);
  const indice = elegido === null || elegido >= n ? esfera.indiceHoy : elegido;
  const dia = esfera.dias[indice];
  const enHoy = indice === esfera.indiceHoy;

  const diametro = Math.min(width - margenPantalla * 2, 372);
  const radio = diametro / 2;
  const centroY = arriba + cabeceraSeccion.alto + radio + espacio.xs;
  const alturas = useMemo(
    () => esfera.dias.map((d) => Math.min(1.12, d.monto / esfera.escala)),
    [esfera.dias, esfera.escala],
  );

  const regreso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelarRegreso = () => {
    if (regreso.current) clearTimeout(regreso.current);
    regreso.current = null;
  };
  useEffect(() => cancelarRegreso, []);
  const elegir = (i: number) => {
    if (i === indice) return;
    golpe('eleccion');
    setElegido(i);
  };
  const volverLuego = () => {
    cancelarRegreso();
    regreso.current = setTimeout(() => {
      setElegido(null);
      setLuz(LUZ);
    }, REGRESO_MS);
  };

  // El gesto lee siempre lo último sin volver a crear el reconocedor.
  const manejo = useRef({ elegir, volverLuego, cancelarRegreso, alGirar, radio, n });
  useEffect(() => {
    manejo.current = { elegir, volverLuego, cancelarRegreso, alGirar, radio, n };
  });
  // Los manejadores del gesto leen el ref al tocar, no al pintar; la regla no distingue el inicializador.
  // eslint-disable-next-line react-hooks/refs
  const [gesto] = useState(() => {
    let x0 = 0;
    let y0 = 0;
    let t0 = 0;
    let girando = false;
    const en = (x: number, y: number) => {
      const m = manejo.current;
      const px = x - m.radio;
      const py = y - m.radio;
      const r = Math.max(1, Math.hypot(px, py));
      setLuz({ x: (px / r) * 0.93, y: (-py / r) * 0.93 });
      m.elegir(indiceEnAro(px, py, m.n));
    };
    const enElAro = (x: number, y: number) => {
      const r = Math.hypot(x - manejo.current.radio, y - manejo.current.radio) / manejo.current.radio;
      return r > 0.58 && r < 1.06;
    };
    const terminar = () => {
      if (girando) manejo.current.alGirar(false);
      girando = false;
      manejo.current.volverLuego();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: (e) => enElAro(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onPanResponderGrant: (e) => {
        x0 = e.nativeEvent.locationX;
        y0 = e.nativeEvent.locationY;
        t0 = e.nativeEvent.timestamp;
        girando = false;
        manejo.current.cancelarRegreso();
      },
      onPanResponderMove: (e, g) => {
        // De lado gira de inmediato; hacia arriba o abajo, solo si el dedo se quedó un momento (si no, es desplazar).
        if (!girando) {
          const deLado = Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2;
          const sostenido = e.nativeEvent.timestamp - t0 > 180 && Math.hypot(g.dx, g.dy) > 4;
          if (!deLado && !sostenido) return;
          girando = true;
          manejo.current.alGirar(true);
        }
        en(x0 + g.dx, y0 + g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (!girando && Math.hypot(g.dx, g.dy) < 6) en(x0, y0);
        terminar();
      },
      onPanResponderTerminate: terminar,
      onPanResponderTerminationRequest: () => !girando,
    });
  });

  const negativo = vista.estado === 'libre_negativo';
  const cifra = enHoy ? (negativo ? 0 : vista.hoyPuedesCentavos) : (dia?.monto ?? 0);
  const cifraTexto = formatearCentavos(cifra, 'pesos');
  const etiqueta = enHoy
    ? negativo
      ? TITULO_HOY_LIBRE_NEGATIVO
      : TITULO_HOY_PUEDES_GASTAR
    : dia
      ? textoDiaEsfera(dia)
      : '';
  const contexto = enHoy ? (negativo ? CONTEXTO_CIFRA_LIBRE_NEGATIVO : CONTEXTO_CIFRA_HOY_PUEDES) : etiqueta;
  const anchoCentro = radio * CENTRO_ESFERA * 2;
  // Con la letra grande del teléfono, la cifra sale del centro y va debajo de la Esfera, a todo su tamaño (`02 §15`).
  const grande = fontScale > 1.3;
  const letra = tamanoCifraEsfera(cifraTexto, grande ? width - margenPantalla * 2 : anchoCentro, fontScale);
  const secundario = negativo
    ? textoFaltanteHoy(
        formatearCentavos(vista.faltante),
        queAparto(vista.desglose, vista.colchon, limiteDeLoQueViene(vista.proximoIngreso?.etiqueta)),
      )
    : (textoLibreHasta(vista, formatearCentavos(vista.libre, 'pesos')) ?? vista.mensaje);
  const fechaHoy = esfera.dias[esfera.indiceHoy];
  const textoCentro = (
    <>
      {/* La etiqueta visible no se lee aparte: la cifra ya dice «Hoy puedes gastar doscientos…» (`02 §15`). */}
      <Text
        testID={negativo && enHoy ? 'hoy-libre-negativo-etiqueta' : 'hoy-puedes-etiqueta'}
        {...OCULTAR_ETIQUETA_VISIBLE}
        style={{
          fontFamily: FUENTE,
          fontSize: 15,
          lineHeight: 20,
          color: h.textoSecundario,
          textAlign: 'center',
          maxWidth: grande ? width - margenPantalla * 2 : anchoCentro * 0.84,
        }}
      >
        {etiqueta}
      </Text>
      <Text
        testID="hoy-puedes"
        accessibilityRole="header"
        accessibilityLabel={`${contexto} ${cifraEnPalabras(cifra, 'pesos')}`}
        style={{
          fontFamily: FUENTE,
          fontWeight: '400',
          color: h.texto,
          fontVariant: ['tabular-nums'],
          fontSize: letra,
          lineHeight: Math.round(letra * 1.14),
          letterSpacing: -letra * 0.045,
        }}
      >
        {cifraTexto}
      </Text>
    </>
  );
  const mover = (paso: 1 | -1) => {
    cancelarRegreso();
    elegir(Math.max(0, Math.min(n - 1, indice + paso)));
  };

  return (
    <View
      testID="cabecera-dia"
      onLayout={(e) => setAltoTotal(Math.round(e.nativeEvent.layout.height))}
      style={{ backgroundColor: h.fondo, paddingTop: arriba, paddingBottom: espacio.xl }}
    >
      {/* Al jalar la lista hacia abajo, arriba sigue la placa y no asoma el fondo claro. */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 601, backgroundColor: h.fondo }}
      />
      <Esfera
        ancho={width}
        alto={Math.max(altoTotal, centroY + radio + 150)}
        centro={{ x: width / 2, y: centroY }}
        radio={radio}
        alturas={alturas}
        indiceHoy={esfera.indiceHoy}
        elegido={indice}
        luz={luz}
      />
      <View
        style={{
          minHeight: cabeceraSeccion.alto,
          paddingHorizontal: margenPantalla,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* El ancla de Maestro para cerrar el teclado: texto fijo arriba, nunca un botón. */}
        <Text
          testID="hoy-fecha"
          style={{ fontFamily: FUENTE, fontSize: 20, lineHeight: 26, fontWeight: '500', color: h.texto }}
        >
          {fechaHoy ? `${mayuscula(fechaHoy.nombre)} ${fechaHoy.dia}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          {alBuscar ? (
            <Pressable
              testID="boton-buscar-todo"
              onPress={alBuscar}
              accessibilityRole="button"
              accessibilityLabel={ETIQUETA_BUSCAR}
              accessibilityHint={PISTA_BUSCAR}
              style={({ pressed }) => ({
                width: OBJETIVO_TACTIL_MIN,
                height: OBJETIVO_TACTIL_MIN,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icono nombre="buscar" color={h.texto} tamano={22} />
            </Pressable>
          ) : null}
          {alAbrirTu ? <BotonTu alPresionar={alAbrirTu} sobrePlaca /> : null}
        </View>
      </View>

      <View style={{ height: diametro + espacio.xs, alignItems: 'center', paddingTop: espacio.xs }}>
        <View testID="esfera-aro" {...gesto.panHandlers} style={{ width: diametro, height: diametro }} />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: espacio.xs + radio - anchoCentro / 2,
            width: anchoCentro,
            height: anchoCentro,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {grande ? null : textoCentro}
        </View>
        {dia ? (
          <View
            testID="esfera-dia"
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={ETIQUETA_DIAS_ESFERA}
            accessibilityHint={PISTA_DIAS_ESFERA}
            accessibilityValue={{ text: `${contexto} ${cifraEnPalabras(cifra, 'pesos')}` }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => mover(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: espacio.xs + radio * 1.72 - 14,
              minWidth: 72,
              paddingHorizontal: espacio.s,
              paddingVertical: 3,
              borderRadius: 7,
              borderWidth: 1.5,
              borderColor: oro.medio,
              backgroundColor: h.ventana,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: FUENTE,
                fontSize: 15,
                lineHeight: 20,
                fontWeight: '600',
                color: oro.tinta,
                fontVariant: ['tabular-nums'],
              }}
            >
              {`${dia.dia} ${MESES[Number(dia.fecha.slice(5, 7)) - 1] ?? ''}`}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: margenPantalla, alignItems: 'center', marginTop: espacio.m }}>
        {grande ? textoCentro : null}
        {secundario ? (
          <Text
            testID="hoy-secundario"
            accessibilityLabel={etiquetaHablada(secundario)}
            style={{
              fontFamily: FUENTE,
              fontSize: 17,
              lineHeight: 24,
              textAlign: 'center',
              color: negativo ? h.faltante : h.texto,
            }}
          >
            {secundario}
          </Text>
        ) : null}
        <Pressable
          testID="boton-desglose"
          onPress={() => a.setVerDesglose((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={BTN_COMO_LO_CALCULE}
          accessibilityHint={
            a.verDesglose ? PISTA_OCULTAR_DESGLOSE : negativo ? PISTA_VER_QUE_VIENE : PISTA_VER_DESGLOSE
          }
          accessibilityState={{ expanded: a.verDesglose }}
          style={({ pressed }) => ({
            minHeight: OBJETIVO_TACTIL_MIN,
            paddingHorizontal: espacio.m,
            flexDirection: 'row',
            alignItems: 'center',
            gap: espacio.xs,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text
            importantForAccessibility="no"
            style={{
              fontFamily: FUENTE,
              fontSize: 15,
              lineHeight: 20,
              fontWeight: '500',
              color: oro.sobreOscuro,
            }}
          >
            {BTN_COMO_LO_CALCULE}
          </Text>
          <View style={{ transform: [{ rotate: a.verDesglose ? '180deg' : '0deg' }] }}>
            <Icono nombre="chevronAbajo" color={oro.sobreOscuro} tamano={16} grosor={2} />
          </View>
        </Pressable>
      </View>

      {chipGaste ? (
        <View
          style={{
            marginHorizontal: margenPantalla,
            marginTop: espacio.s,
            minHeight: 64,
            borderRadius: 32,
            borderWidth: 1,
            borderColor: h.linea,
            backgroundColor: h.pastilla,
            flexDirection: 'row',
            alignItems: 'center',
            maxWidth: 480,
            width: width - margenPantalla * 2,
            alignSelf: 'center',
          }}
        >
          <Pressable
            testID={`chip-intencion-${chipGaste.clave}`}
            onPress={() => a.tocarChip(chipGaste)}
            accessibilityRole="button"
            accessibilityLabel={`${TITULO_PASTILLA_VOZ}, por ejemplo ${EJEMPLO_INTENCION[chipGaste.clave]}`}
            accessibilityHint={pistaEjemploIntencion(chipGaste)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 62,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espacio.m,
              paddingLeft: 7,
              paddingVertical: 7,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Moneda />
            <View style={{ flex: 1 }} importantForAccessibility="no-hide-descendants">
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 17,
                  lineHeight: 22,
                  fontWeight: '500',
                  color: h.texto,
                }}
              >
                {TITULO_PASTILLA_VOZ}
              </Text>
              <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: h.textoSecundario }}>
                {EJEMPLO_PASTILLA_VOZ}
              </Text>
            </View>
          </Pressable>
          {/* Con el campo abierto, «Escribir» pasa al pie, junto al campo, para cerrarlo. */}
          {a.escribiendo ? null : (
            <Pressable
              testID="boton-escribir"
              onPress={() => a.setEscribiendo(true)}
              accessibilityRole="button"
              accessibilityLabel={ETIQUETA_TECLADO}
              accessibilityHint={PISTA_TECLADO}
              accessibilityState={{ expanded: false }}
              style={({ pressed }) => ({
                minWidth: OBJETIVO_TACTIL_MIN,
                minHeight: OBJETIVO_TACTIL_MIN,
                marginRight: espacio.s,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icono nombre="teclado" color={h.textoSecundario} tamano={24} grosor={1.6} />
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function mayuscula(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** La moneda de la pastilla: canto y cara de oro con el micrófono grabado. */
function Moneda() {
  return (
    <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={48} height={48} viewBox="0 0 48 48" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="canto" x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor={oro.claro} />
            <Stop offset="0.35" stopColor={oro.linea} />
            <Stop offset="0.6" stopColor={oro.medio} />
            <Stop offset="1" stopColor={oro.sombra} />
          </LinearGradient>
          <LinearGradient id="cara" x1="0.85" y1="0" x2="0.15" y2="1">
            <Stop offset="0" stopColor={oro.claro} />
            <Stop offset="0.5" stopColor={oro.medio} />
            <Stop offset="1" stopColor={oro.linea} />
          </LinearGradient>
        </Defs>
        <Circle cx={24} cy={24} r={24} fill="url(#canto)" />
        <Circle cx={24} cy={24} r={20} fill="url(#cara)" stroke={oro.sombra} strokeWidth={0.75} />
      </Svg>
      <Icono nombre="microfono" color={oro.tinta} tamano={22} grosor={1.9} />
    </View>
  );
}
