import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTema } from '../tema';
import { espacio, radio, sombra, type FamiliaCategoria } from '../tokens';
import type { NombreIcono } from './Iconos';
import { etiquetaFilaAjuste } from './Lista';
import { Mosaico } from './Mosaico';
import { Texto } from './Texto';

/** Con la letra del sistema más grande que esto, las losas van una por renglón. */
const ESCALA_MAX_DOS = 1.3;

/** Rejilla de losas de dos columnas. Con número impar, la última ocupa todo el ancho. */
export function Losas({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  const piezas = Children.toArray(children);
  const una = fontScale > ESCALA_MAX_DOS;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m }}>
      {piezas.map((p, i) => (
        <View
          key={i}
          style={{
            flexGrow: 1,
            flexBasis: una || (piezas.length % 2 === 1 && i === piezas.length - 1) ? '100%' : '45%',
          }}
        >
          {p}
        </View>
      ))}
    </View>
  );
}

/** Una herramienta con su dibujo, su nombre y media línea de para qué sirve. */
export function Losa({
  icono,
  familia,
  titulo,
  apoyo,
  etiquetaAccesible,
  tituloEncabezado = false,
  alPresionar,
  testID,
  testIDTitulo,
}: {
  icono: NombreIcono;
  familia: FamiliaCategoria;
  titulo: string;
  apoyo: string;
  etiquetaAccesible?: string;
  tituloEncabezado?: boolean;
  alPresionar: () => void;
  testID?: string;
  testIDTitulo?: string;
}) {
  const { c, esquema } = useTema();
  return (
    <Pressable
      testID={testID}
      onPress={alPresionar}
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible ?? etiquetaFilaAjuste(titulo, apoyo)}
      style={({ pressed }) => [
        {
          flexGrow: 1,
          minHeight: 132,
          padding: espacio.l,
          gap: espacio.m,
          borderRadius: radio.xl,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.borde,
          backgroundColor: pressed ? c.superficieAlterna : c.superficie,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        sombra.tarjeta[esquema],
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: espacio.m }}
      >
        <Mosaico icono={icono} familia={familia} tamano={42} />
        <View style={{ gap: espacio.xxs }}>
          <Texto
            variante="cuerpo"
            style={{ fontWeight: '600', letterSpacing: -0.2 }}
            {...(tituloEncabezado ? { accessibilityRole: 'header' as const } : {})}
            {...(testIDTitulo ? { testID: testIDTitulo } : {})}
          >
            {titulo}
          </Texto>
          <Texto variante="pequeno" tono="secundario">
            {apoyo}
          </Texto>
        </View>
      </View>
    </Pressable>
  );
}
