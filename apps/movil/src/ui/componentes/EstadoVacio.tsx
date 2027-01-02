import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import grabado from '../../../assets/grabado/grabado-2.webp';
import { etiquetaEstadoVacio } from '../formato';
import { useTema } from '../tema';
import { coloresCuenta, espacio, oro, radio } from '../tokens';
import { Icono, type NombreIcono } from './Iconos';
import { Texto } from './Texto';

/**
 * Copy secundario cuando una sección no tiene filas (`02 §10`, `02 §11`).
 * Convención es-MX: listas sin datos → «Todavía no…»; neutros → «No hay…» / «No debes…» en los `textos.ts` de cada pantalla.
 * TalkBack (`etiquetaEstadoVacio`): cifras en palabras y «Todavía…» al inicio se oye «Aún…»;
 * live region al aparecer; `pistaCta` señala el botón principal debajo.
 */
export function EstadoVacio({
  texto,
  testID,
  etiquetaAccesible,
  pistaCta,
  icono,
  titulo,
  compacto = false,
  children,
}: {
  texto: string;
  /**
   * Con ícono, el vacío se dibuja como invitación: una medalla con el grabado de las tarjetas, un título corto y el
   * texto debajo, sin caja. Sin ícono, un renglón discreto.
   */
  icono?: NombreIcono;
  /** Título corto arriba del texto (solo con `icono`). */
  titulo?: string;
  /** Con `icono`: renglón chico (ícono a la izquierda) para los vacíos dentro de una pantalla con más secciones. */
  compacto?: boolean;
  /** Con `icono` (no compacto): la acción principal dentro de la misma tarjeta, abajo del texto. */
  children?: ReactNode;
  testID: string;
  /** Incluye el título de sección para TalkBack (p. ej. «Tienes. …»). */
  etiquetaAccesible?: string;
  /** Pista del CTA justo debajo (p. ej. «Más abajo, botón Nueva tanda»). */
  pistaCta?: string;
}) {
  const { c } = useTema();
  if (icono && compacto) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.m,
          padding: espacio.l,
          borderRadius: radio.l,
          backgroundColor: c.superficie,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.borde,
        }}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: c.iconoFondo,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre={icono} color={c.acentoTexto} tamano={20} grosor={1.9} />
        </View>
        <Texto
          variante="secundario"
          tono="secundario"
          testID={testID}
          accessibilityRole="text"
          accessibilityLiveRegion="polite"
          accessibilityLabel={etiquetaAccesible ?? etiquetaEstadoVacio(texto)}
          {...(pistaCta === undefined ? {} : { accessibilityHint: pistaCta })}
          style={{ flex: 1 }}
        >
          {texto}
        </Texto>
      </View>
    );
  }
  if (icono) {
    return (
      <View
        style={{
          paddingVertical: espacio.xxl,
          paddingHorizontal: espacio.l,
          alignItems: 'center',
          gap: espacio.s,
        }}
      >
        <Medalla icono={icono} />
        {titulo ? (
          <Texto
            variante="subtitulo"
            alinear="center"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {titulo}
          </Texto>
        ) : null}
        <Texto
          variante="cuerpo"
          tono="secundario"
          alinear="center"
          testID={testID}
          accessibilityRole="text"
          accessibilityLiveRegion="polite"
          accessibilityLabel={
            etiquetaAccesible ??
            (titulo ? `${titulo}. ${etiquetaEstadoVacio(texto)}` : etiquetaEstadoVacio(texto))
          }
          {...(pistaCta === undefined ? {} : { accessibilityHint: pistaCta })}
          style={{ maxWidth: 300 }}
        >
          {texto}
        </Texto>
        {children ? <View style={{ alignSelf: 'stretch', marginTop: espacio.l }}>{children}</View> : null}
      </View>
    );
  }
  return (
    <View
      style={{
        padding: espacio.l,
        borderRadius: radio.l,
        backgroundColor: c.superficie,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.borde,
      }}
    >
      <Texto
        variante="secundario"
        tono="secundario"
        testID={testID}
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        accessibilityLabel={etiquetaAccesible ?? etiquetaEstadoVacio(texto)}
        {...(pistaCta === undefined ? {} : { accessibilityHint: pistaCta })}
      >
        {texto}
      </Texto>
    </View>
  );
}

/** El sello de un vacío: esmeralda con el grabado de las tarjetas, canto dorado y el ícono encima. Decorativo. */
export function Medalla({ icono }: { icono: NombreIcono }) {
  const { esquema } = useTema();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 104,
        height: 104,
        borderRadius: 52,
        borderWidth: 1.5,
        borderColor: oro.linea,
        padding: 5,
        marginBottom: espacio.m,
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: 46,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: coloresCuenta[esquema].efectivo.fondo,
        }}
      >
        <Image
          source={grabado}
          style={{ position: 'absolute', width: 150, height: 150, left: -29.5, top: -29.5, opacity: 0.26 }}
        />
        <Icono nombre={icono} color={oro.claro} tamano={32} grosor={1.8} />
      </View>
    </View>
  );
}
