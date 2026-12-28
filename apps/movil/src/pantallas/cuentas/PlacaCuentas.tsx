import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { listarCuentas, obtenerPatrimonio, totalesCuentas, type VistaPatrimonio } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import {
  cifraEnPalabras,
  espacio,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  heroeDia,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  oro,
  useTema,
} from '../../ui';
import { animarDisposicion } from '../../ui/transicion';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import { partesTotalesCuentas } from '../principal/textos';
import {
  AVISO_VALOR_VIEJO,
  etiquetaBalanza,
  PISTA_DESGLOSE_PATRIMONIO,
  PISTA_OCULTAR_DESGLOSE_PATRIMONIO,
  textoAutonomia,
  textoNeto,
  BTN_DESGLOSE_PATRIMONIO,
} from './patrimonio-textos';

/** La placa de Cuentas: lo que tienes y debes, y cuánto queda si se juntara todo (`obtenerPatrimonio`, E21). */
export function PlacaCuentas() {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const { width } = useWindowDimensions();
  const totales = useVista((ctx) => totalesCuentas(listarCuentas(ctx)));
  const p = useVista(obtenerPatrimonio);
  const [abierto, setAbierto] = useState(false);
  const hay = p.activos > 0 || p.pasivos > 0;
  const autonomia = textoAutonomia(p.autonomia);
  const neto = textoNeto(p.neto);
  return (
    <PlacaSeccion partes={partesTotalesCuentas(totales)} testIDTitulo="cuentas-titulo">
      {hay ? (
        <View style={{ gap: espacio.m }}>
          <Balanza p={p} ancho={width - margenPantalla * 2} />
          <Text
            testID="patrimonio-neto"
            accessibilityLabel={etiquetaHablada(`${neto.texto} ${formatearCentavos(Math.abs(p.neto))}`)}
            style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.textoSecundario }}
          >
            {`${neto.texto} `}
            <Text style={{ fontWeight: '600', color: neto.falta ? h.faltante : h.texto }}>
              {formatearCentavos(Math.abs(p.neto))}
            </Text>
          </Text>
          {autonomia ? (
            <Text
              testID="patrimonio-autonomia"
              style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.textoSecundario }}
            >
              {autonomia}
            </Text>
          ) : null}
          <Pressable
            testID="patrimonio-desglose-boton"
            onPress={() => {
              animarDisposicion();
              setAbierto((a) => !a);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: abierto }}
            accessibilityLabel={BTN_DESGLOSE_PATRIMONIO}
            accessibilityHint={abierto ? PISTA_OCULTAR_DESGLOSE_PATRIMONIO : PISTA_DESGLOSE_PATRIMONIO}
            style={({ pressed }) => ({
              minHeight: OBJETIVO_TACTIL_MIN,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espacio.xs,
              alignSelf: 'flex-start',
              opacity: pressed ? 0.7 : 1,
              marginBottom: -espacio.m,
            })}
          >
            <Text
              style={{
                fontFamily: FUENTE,
                fontSize: 15,
                lineHeight: 21,
                fontWeight: '500',
                color: oro.sobreOscuro,
              }}
            >
              {BTN_DESGLOSE_PATRIMONIO}
            </Text>
            <View style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}>
              <Icono nombre="chevronAbajo" color={oro.sobreOscuro} tamano={16} grosor={2} />
            </View>
          </Pressable>
          {abierto ? <Desglose p={p} /> : null}
        </View>
      ) : null}
    </PlacaSeccion>
  );
}

const TRAZOS = 41;
const ALTO_BALANZA = 40;

/**
 * La regla de lo tuyo. Si tienes más de lo que debes, la regla es todo lo que tienes: en menta lo tuyo y en coral lo que ya
 * debes. Si debes más, la regla es tu deuda: en menta lo que alcanzas a cubrir y en coral lo que faltaría. La perla de oro
 * marca dónde se parten.
 */
function Balanza({ p, ancho }: { p: VistaPatrimonio; ancho: number }) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const mio = p.neto >= 0 ? p.neto / Math.max(1, p.activos) : p.activos / Math.max(1, p.pasivos);
  const paso = (ancho - 16) / (TRAZOS - 1);
  const corte = 8 + mio * (ancho - 16);
  const base = 26;
  return (
    <View
      testID="patrimonio-balanza"
      accessible
      accessibilityRole="image"
      accessibilityLabel={etiquetaBalanza(cifraEnPalabras(p.activos), cifraEnPalabras(p.pasivos))}
    >
      <Svg width={ancho} height={ALTO_BALANZA}>
        {Array.from({ length: TRAZOS }, (_, i) => {
          const x = 8 + i * paso;
          const tuyo = x <= corte && mio > 0;
          return (
            <Rect
              key={i}
              x={x - 2}
              y={tuyo ? 4 : 12}
              width={4}
              height={tuyo ? base - 4 : base - 12}
              rx={2}
              fill={tuyo ? h.entra : h.faltante}
              fillOpacity={tuyo ? 0.45 + 0.55 * (x / Math.max(1, corte)) : 0.8}
            />
          );
        })}
        <Line x1={corte} x2={corte} y1={2} y2={base + 4} stroke={oro.sobreOscuro} strokeWidth={2} />
        <Circle cx={corte} cy={base + 7} r={6} fill={oro.sobreOscuro} />
        <Circle cx={corte} cy={base + 7} r={3} fill={h.fondo} />
      </Svg>
    </View>
  );
}

function Desglose({ p }: { p: VistaPatrimonio }) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const texto = { fontFamily: FUENTE, fontSize: 15, lineHeight: 21 } as const;
  const grupo = (titulo: string, lineas: VistaPatrimonio['tienes'], id: string) =>
    lineas.length === 0 ? null : (
      <View testID={id} style={{ gap: espacio.s }}>
        <Text
          accessibilityRole="header"
          style={{ ...texto, fontWeight: '600', color: h.texto, paddingTop: espacio.xs }}
        >
          {titulo}
        </Text>
        {lineas.map((l) => (
          <View
            key={l.id}
            accessible
            accessibilityLabel={etiquetaHablada(
              `${l.nombre}: ${formatearCentavos(l.monto)}${l.porActualizar ? `. ${AVISO_VALOR_VIEJO}` : ''}`,
            )}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio.m }}>
              <Text style={{ ...texto, flexShrink: 1, color: h.textoSecundario }}>{l.nombre}</Text>
              <Text style={{ ...texto, fontWeight: '500', color: h.texto, fontVariant: ['tabular-nums'] }}>
                {formatearCentavos(l.monto)}
              </Text>
            </View>
            {l.porActualizar ? (
              <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: oro.sobreOscuro }}>
                {AVISO_VALOR_VIEJO}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    );
  return (
    <View
      testID="patrimonio-desglose"
      style={{ borderTopWidth: 1, borderTopColor: h.linea, paddingTop: espacio.m, gap: espacio.m }}
    >
      {grupo('Lo que tienes', p.tienes, 'patrimonio-tienes')}
      {grupo('Lo que debes', p.debes, 'patrimonio-debes')}
    </View>
  );
}
