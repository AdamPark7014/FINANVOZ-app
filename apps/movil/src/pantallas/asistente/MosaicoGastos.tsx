import { Text, useWindowDimensions, View } from 'react-native';
import type { EnQueSeFue } from '../../servicios';
import {
  cifraEnPalabras,
  coloresCategoria,
  espacio,
  etiquetaHablada,
  familiaDeCategoria,
  formatearCentavos,
  FUENTE,
  Icono,
  iconoDeCategoria,
  radio,
  useTema,
} from '../../ui';

const HUECO = 6;
const ALTO = 264;
/** Una parte muy chica se dibuja con este mínimo para que su nombre se lea; la cifra siempre va escrita. */
const MINIMO = 0.48;

type Parte = EnQueSeFue['categorias'][number];
const suma = (p: readonly Parte[]) => p.reduce((s, x) => s + x.monto, 0);
const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * «En qué se te va» como mosaico: la categoría mayor ocupa la columna de la izquierda y las demás se reparten la derecha
 * según lo que pesan. Los datos vienen de `enQueSeFue`. Con texto grande se apilan en renglones para que nada se corte.
 */
export function MosaicoGastos({ datos }: { datos: EnQueSeFue }) {
  const { fontScale } = useWindowDimensions();
  const partes = datos.categorias;
  const [primera, ...resto] = partes;
  if (!primera) return null;
  if (fontScale > 1.3 || resto.length === 0) {
    return (
      <View testID="mosaico-gastos" accessibilityRole="list" style={{ gap: HUECO }}>
        {partes.map((p) => (
          <Pieza key={p.slug ?? 'otros'} p={p} alto={96} />
        ))}
      </View>
    );
  }
  const izquierda = entre(primera.monto / datos.total, 0.38, 0.5);
  const arriba = resto.length > 2 ? resto.slice(0, Math.floor(resto.length / 2)) : resto.slice(0, 1);
  const abajo = resto.slice(arriba.length);
  const altoArriba = abajo.length === 0 ? 1 : entre(suma(arriba) / Math.max(1, suma(resto)), 0.42, 0.58);
  const fila = (ps: readonly Parte[], flex: number) => (
    <View style={{ flex, flexDirection: 'row', gap: HUECO }}>
      {ps.map((p) => (
        <Pieza
          key={p.slug ?? 'otros'}
          p={p}
          flex={ps.length === 1 ? 1 : entre(p.monto / Math.max(1, suma(ps)), MINIMO, 1 - MINIMO)}
        />
      ))}
    </View>
  );
  return (
    <View
      testID="mosaico-gastos"
      accessibilityRole="list"
      style={{ height: ALTO, flexDirection: 'row', gap: HUECO }}
    >
      <Pieza p={primera} flex={izquierda} grande />
      <View style={{ flex: 1 - izquierda, gap: HUECO }}>
        {fila(arriba, altoArriba)}
        {abajo.length > 0 ? fila(abajo, 1 - altoArriba) : null}
      </View>
    </View>
  );
}

function Pieza({
  p,
  flex,
  alto,
  grande = false,
}: {
  p: Parte;
  flex?: number;
  alto?: number;
  grande?: boolean;
}) {
  const { esquema } = useTema();
  const t = coloresCategoria[esquema][p.slug === null ? 'otros' : familiaDeCategoria(p.slug)];
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${etiquetaHablada(p.nombre)}: ${cifraEnPalabras(p.monto, 'pesos')}`}
      testID={`mosaico-gastos-${p.slug ?? 'otros'}`}
      style={{
        ...(flex === undefined ? { minHeight: alto } : { flex }),
        borderRadius: radio.l,
        backgroundColor: t.mosaico,
        padding: grande ? espacio.m : espacio.s,
        justifyContent: 'space-between',
        gap: espacio.xs,
        overflow: 'hidden',
      }}
    >
      <Icono nombre={iconoDeCategoria(p.slug)} color={t.icono} tamano={grande ? 28 : 20} grosor={1.7} />
      <View>
        <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: t.icono }}>{p.nombre}</Text>
        <Text
          style={{
            fontFamily: FUENTE,
            fontSize: grande ? 26 : 15,
            lineHeight: grande ? 32 : 20,
            fontWeight: '600',
            letterSpacing: grande ? -0.8 : -0.2,
            color: t.icono,
            fontVariant: ['tabular-nums'],
          }}
        >
          {formatearCentavos(p.monto, 'pesos')}
        </Text>
      </View>
    </View>
  );
}
