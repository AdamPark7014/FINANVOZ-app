import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import {
  coloresCategoria,
  espacio,
  FUENTE,
  heroeDia,
  Icono,
  margenPantalla,
  radio,
  useTema,
  type FamiliaCategoria,
  type NombreIcono,
} from '../../ui';

/**
 * La placa de una pantalla que se abre desde otra (una cuenta, una tarjeta, una persona, un pago): sigue la barra
 * nativa con el mismo verde casi negro, dice de quién es y lleva su cifra. Va a sangre dentro de `Pantalla`, que se
 * abre con `CONTENIDO_CON_PLACA`, y la ruta con `BarraNativa placa`.
 */
export function PlacaDetalle({
  titulo,
  testIDTitulo,
  bajada,
  bajadaHablada,
  testIDBajada,
  marca,
  testID,
  children,
}: {
  titulo: string;
  testIDTitulo?: string;
  bajada?: string | null;
  bajadaHablada?: string;
  testIDBajada?: string;
  /** La pieza de color a la izquierda del nombre; ver `MarcaPlaca`. */
  marca?: ReactNode;
  testID?: string;
  children?: ReactNode;
}) {
  const h = heroeDia[useTema().esquema];
  return (
    <View
      testID={testID}
      style={{
        marginHorizontal: -margenPantalla,
        paddingHorizontal: margenPantalla,
        paddingTop: espacio.s,
        paddingBottom: espacio.xl,
        gap: espacio.l,
        backgroundColor: h.fondo,
      }}
    >
      {/* Al jalar la lista hacia abajo sigue la placa. */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 601, backgroundColor: h.fondo }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
        {marca}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            testID={testIDTitulo}
            accessibilityRole="header"
            style={{
              fontFamily: FUENTE,
              fontSize: marca ? 22 : 28,
              lineHeight: marca ? 28 : 36,
              fontWeight: '600',
              letterSpacing: -0.4,
              color: h.texto,
            }}
          >
            {titulo}
          </Text>
          {bajada ? (
            <Text
              testID={testIDBajada}
              accessibilityLabel={bajadaHablada}
              style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.textoSecundario }}
            >
              {bajada}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** El cuadro de color con el ícono de lo que se abrió, el mismo que lleva en su lista. */
export function MarcaPlaca({ icono, familia }: { icono: NombreIcono; familia: FamiliaCategoria }) {
  const p = coloresCategoria.oscuro[familia];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 48,
        height: 48,
        borderRadius: radio.l,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: p.mosaico,
      }}
    >
      <Icono nombre={icono} color={p.icono} tamano={22} />
    </View>
  );
}

/** Renglón con ícono debajo de la cifra: cuándo, de dónde sale, hasta cuándo. */
export function RenglonPlaca({ icono, texto }: { icono: NombreIcono; texto: string }) {
  const h = heroeDia[useTema().esquema];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
      <Icono nombre={icono} color={h.textoSecundario} tamano={16} />
      <Text style={{ flex: 1, fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.texto }}>
        {texto}
      </Text>
    </View>
  );
}

/** Contenido de una `Pantalla` que empieza con placa. */
export const CONTENIDO_CON_PLACA = { gap: espacio.xl, paddingTop: 0 } as const;
