import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTema } from '../tema';
import {
  espacio,
  heroeDia,
  hitSlopTactil,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  radio,
  type FamiliaCategoria,
} from '../tokens';
import { Icono, type NombreIcono } from './Iconos';
import { Mosaico } from './Mosaico';
import { Texto } from './Texto';

/**
 * Cómo se dibuja un grupo de opciones (pulida del 01-01-2027). Las cuatro formas comparten tamaño de toque y estados:
 * - `segmentos`: dos o tres respuestas cortas en un solo control partido («Hoy · Ayer · Elegir»).
 * - `pildoras`: cualquier otra lista corta; puede llevar ícono.
 * - `mosaicos`: categorías y cosas con dibujo propio, en rejilla de tres.
 * - `carril`: una sola fila que se desliza, sobre la placa oscura.
 * - `lista`: respuestas largas, una por renglón dentro de una sola caja, con su marca a la izquierda.
 */
export type FormaOpciones = 'segmentos' | 'pildoras' | 'mosaicos' | 'carril' | 'lista';

/** Con la letra del sistema más grande que esto, el control partido pasa a píldoras para no apretar el texto. */
const ESCALA_MAX_SEGMENTOS = 1.15;
const LARGO_MAX: Readonly<Record<number, number>> = { 2: 19, 3: 13 };

/** `segmentos` si todas caben en una fila con aire; si no, `pildoras`. */
export function formaSegunOpciones(etiquetas: readonly string[], escala: number): FormaOpciones {
  const max = LARGO_MAX[etiquetas.length];
  return max !== undefined && escala <= ESCALA_MAX_SEGMENTOS && etiquetas.every((e) => e.length <= max)
    ? 'segmentos'
    : 'pildoras';
}

export function useFormaOpciones(
  opciones: readonly { readonly etiqueta: string; readonly icono?: NombreIcono }[],
  forma?: FormaOpciones,
): FormaOpciones {
  const { fontScale } = useWindowDimensions();
  if (forma) return forma;
  if (opciones.some((o) => o.icono)) return 'pildoras';
  return formaSegunOpciones(
    opciones.map((o) => o.etiqueta),
    fontScale,
  );
}

/** La caja que acomoda las opciones según su forma. */
export function CajaOpciones({ forma, children }: { forma: FormaOpciones; children: ReactNode }) {
  const { c } = useTema();
  if (forma === 'carril') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -margenPantalla }}
        contentContainerStyle={{ paddingHorizontal: margenPantalla, gap: espacio.s }}
      >
        {children}
      </ScrollView>
    );
  }
  if (forma === 'segmentos') {
    return (
      <View
        style={{
          flexDirection: 'row',
          padding: espacio.xs,
          gap: espacio.xs,
          borderRadius: radio.l,
          backgroundColor: c.superficieAlterna,
        }}
      >
        {children}
      </View>
    );
  }
  if (forma === 'lista') {
    return (
      <View
        style={{
          borderRadius: radio.l,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.borde,
          backgroundColor: c.superficie,
          overflow: 'hidden',
        }}
      >
        {/* Cada renglón trae su línea abajo; la del último queda fuera de la caja. */}
        <View style={{ marginBottom: -StyleSheet.hairlineWidth }}>{children}</View>
      </View>
    );
  }
  if (forma === 'mosaicos') {
    // Cada mosaico trae su aire (medio hueco por lado): así las tres columnas llenan el ancho exacto.
    return <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -espacio.xs }}>{children}</View>;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s, alignItems: 'stretch' }}>
      {children}
    </View>
  );
}

export interface PropsOpcion {
  etiqueta: string;
  activo: boolean;
  forma: FormaOpciones;
  alPresionar: () => void;
  deshabilitado?: boolean;
  rol?: 'radio' | 'checkbox';
  etiquetaAccesible: string;
  pista?: string | undefined;
  /** Ícono a la izquierda (`pildoras`, `carril`) o dentro del mosaico. */
  icono?: NombreIcono | undefined;
  familia?: FamiliaCategoria | undefined;
  /** Slug de la categoría: pone su ícono y su color. */
  slug?: string | undefined;
  /** Nadie ha elegido en su grupo: los segmentos se ven como botones, no como una barra vacía. */
  sinElegir?: boolean;
  estado: { selected?: boolean; checked?: boolean; disabled?: boolean };
  testID?: string | undefined;
}

/** Una opción. El elegido cambia de relleno y de peso, no solo de color (`02 §15`). */
export function Opcion({
  etiqueta,
  activo,
  forma,
  alPresionar,
  deshabilitado = false,
  rol = 'radio',
  etiquetaAccesible,
  pista,
  icono,
  familia,
  slug,
  estado,
  sinElegir = false,
  testID,
}: PropsOpcion) {
  const { c, esquema } = useTema();
  const { fontScale } = useWindowDimensions();
  const h = heroeDia[esquema];
  const comunes = {
    testID,
    onPress: alPresionar,
    ...(deshabilitado ? { disabled: true } : {}),
    accessibilityRole: rol,
    accessibilityLabel: etiquetaAccesible,
    accessibilityHint: pista,
    accessibilityState: estado,
  } as const;
  const mudo = {
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants' as const,
  };

  if (forma === 'mosaicos') {
    return (
      <View style={{ width: fontScale > 1.3 ? '50%' : '33.33%', padding: espacio.xs }}>
        <Pressable
          {...comunes}
          style={({ pressed }) => ({
            flexGrow: 1,
            minHeight: 96,
            paddingHorizontal: espacio.xs,
            paddingVertical: espacio.m,
            gap: espacio.s,
            alignItems: 'center',
            borderRadius: radio.l,
            borderWidth: 1.5,
            borderColor: activo ? c.acento : 'transparent',
            backgroundColor: activo ? c.iconoFondo : pressed ? c.superficieAlterna : c.superficie,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <View {...mudo}>
            <Mosaico
              slug={slug ?? null}
              {...(icono ? { icono } : {})}
              {...(familia ? { familia } : {})}
              tamano={44}
            />
            {activo ? (
              <View
                style={{
                  position: 'absolute',
                  top: -6,
                  right: -8,
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 2,
                  borderColor: c.iconoFondo,
                  backgroundColor: c.acento,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icono nombre="palomita" color={c.sobreAcento} tamano={11} grosor={3.2} />
              </View>
            ) : null}
          </View>
          <Texto
            variante="pequeno"
            alinear="center"
            style={{ lineHeight: 17, fontWeight: activo ? '600' : '500' }}
            {...mudo}
          >
            {etiqueta}
          </Texto>
        </Pressable>
      </View>
    );
  }

  if (forma === 'lista') {
    return (
      <Pressable
        {...comunes}
        style={({ pressed }) => ({
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.m,
          paddingHorizontal: espacio.l,
          paddingVertical: espacio.m,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: c.borde,
          backgroundColor: pressed ? c.superficieAlterna : c.superficie,
          opacity: deshabilitado ? 0.55 : 1,
        })}
      >
        <View
          {...mudo}
          style={{
            width: 24,
            height: 24,
            borderRadius: rol === 'checkbox' ? 7 : 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: activo ? 0 : 2,
            borderColor: c.bordeControl,
            backgroundColor: activo ? c.acento : 'transparent',
          }}
        >
          {activo ? <Icono nombre="palomita" color={c.sobreAcento} tamano={14} grosor={2.8} /> : null}
        </View>
        <Texto variante="cuerpo" style={{ flex: 1, fontWeight: activo ? '600' : '400' }} {...mudo}>
          {etiqueta}
        </Texto>
      </Pressable>
    );
  }

  const enPlaca = forma === 'carril';
  const segmento = forma === 'segmentos';
  const tinta = deshabilitado
    ? c.textoSecundario
    : enPlaca
      ? activo
        ? h.fondo
        : h.texto
      : activo
        ? c.sobreAcento
        : c.texto;
  const fondo = enPlaca
    ? activo
      ? h.texto
      : 'transparent'
    : activo
      ? c.acento
      : segmento && !sinElegir
        ? 'transparent'
        : c.superficie;
  return (
    <Pressable
      {...comunes}
      hitSlop={segmento ? undefined : hitSlopTactil}
      style={({ pressed }) => ({
        ...(segmento ? { flex: 1, paddingHorizontal: espacio.xs } : { paddingHorizontal: espacio.l }),
        minHeight: OBJETIVO_TACTIL_MIN,
        minWidth: OBJETIVO_TACTIL_MIN,
        paddingVertical: espacio.s,
        flexDirection: 'row',
        gap: espacio.s,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: segmento ? radio.l - espacio.xs : radio.pastilla,
        borderWidth: segmento ? 0 : 1,
        borderColor: enPlaca ? (activo ? h.texto : h.linea) : activo ? c.acento : c.borde,
        backgroundColor: pressed && !activo ? (enPlaca ? h.linea : c.superficieAlterna) : fondo,
        opacity: deshabilitado ? 0.55 : 1,
        transform: [{ scale: pressed && !deshabilitado ? 0.97 : 1 }],
      })}
    >
      {icono ? <Icono nombre={icono} color={tinta} tamano={17} grosor={2} /> : null}
      <Texto
        variante="etiqueta"
        alinear="center"
        style={{ flexShrink: 1, fontWeight: activo ? '700' : '500', color: tinta }}
        {...mudo}
      >
        {etiqueta}
      </Texto>
    </Pressable>
  );
}

/**
 * Las primeras opciones de una lista larga, con el resto detrás de «Ver todas». Lo elegido siempre queda a la vista.
 */
export function usePrimeras<T extends { readonly valor: string | number }>(
  opciones: readonly T[],
  valor: string | number | null,
  primeras?: readonly (string | number)[],
): { visibles: readonly T[]; faltan: number; verTodas: () => void } {
  const [todas, setTodas] = useState(false);
  if (!primeras || opciones.length <= primeras.length + 1) {
    return { visibles: opciones, faltan: 0, verTodas: () => {} };
  }
  const arriba = primeras.flatMap((p) => opciones.find((o) => o.valor === p) ?? []);
  const resto = opciones.filter((o) => !primeras.includes(o.valor));
  const visibles = todas ? [...arriba, ...resto] : [...arriba, ...resto.filter((o) => o.valor === valor)];
  return { visibles, faltan: opciones.length - visibles.length, verTodas: () => setTodas(true) };
}
