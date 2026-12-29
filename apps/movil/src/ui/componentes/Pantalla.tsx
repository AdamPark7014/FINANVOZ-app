import { HeaderShownContext } from 'expo-router/react-navigation';
import { useContext, useRef, type ReactNode } from 'react';
import { Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useCampoALaVista } from '../campo-a-la-vista';
import { useTema } from '../tema';
import { espacio, margenPantalla } from '../tokens';
import { EvitarTeclado } from './EvitarTeclado';

export interface PantallaProps {
  children: ReactNode;
  /** `false` para pantallas con lista virtualizada propia. */
  desplazable?: boolean;
  /**
   * Bordes con área segura; las pestañas ya cubren el inferior. Con la barra nativa del Stack visible, el de arriba
   * se ignora: la barra ya cubre la barra de estado y sumarlo dejaba un hueco.
   */
  bordes?: readonly Edge[];
  /** Contenido fijo al pie (p. ej. "Guardar"), fuera del desplazamiento; sube con el teclado. */
  pie?: ReactNode;
  contenidoStyle?: StyleProp<ViewStyle>;
  /** Fondo propio de toda la pantalla (la bienvenida va sobre el verde de la placa); el pie va sin línea. */
  fondo?: string;
  testID?: string;
}

/**
 * Contenedor con área segura, desplazamiento opcional y pie fijo fuera del scroll.
 *
 * Teclado: se dibuja encima en los dos sistemas (en Android la app va de borde a borde y `adjustResize` ya no encoge
 * la ventana), así que:
 * - en Android, y en iPhone con pie fijo (o sin desplazamiento), todo va dentro de `EvitarTeclado`: el área desplazable se encoge y el pie ("Continuar", "Registrar") queda justo arriba del teclado. En iPhone además se trae a la vista el campo tocado (`useCampoALaVista`);
 * - en iPhone sin pie, el `ScrollView` ajusta sus márgenes al teclado y desplaza el campo enfocado a la vista
 *   (`automaticallyAdjustKeyboardInsets`, solo existe en iOS). No se combinan: los dos sumarían el alto del teclado.
 * Arrastrar el contenido cierra el teclado (interactivo en iPhone) y un toque en un botón no se pierde
 * mientras el teclado está abierto (`keyboardShouldPersistTaps`).
 */
export function Pantalla({
  children,
  desplazable = true,
  bordes = ['top', 'left', 'right'],
  pie,
  contenidoStyle,
  fondo,
  testID,
}: PantallaProps) {
  const { c } = useTema();
  const conBarraNativa = useContext(HeaderShownContext);
  const bordesEfectivos = conBarraNativa ? bordes.filter((b) => b !== 'top') : bordes;
  const ios = Platform.OS === 'ios';
  const evitarTeclado = !ios || Boolean(pie) || !desplazable;
  const marco = useRef<View>(null);
  const lista = useRef<ScrollView>(null);
  const alDesplazar = useCampoALaVista(ios && evitarTeclado && desplazable, marco, lista);
  const contenido: ViewStyle = { padding: margenPantalla, gap: espacio.xl };
  const cuerpo = (
    <>
      {desplazable ? (
        // Se mide el marco: es lo que queda visible entre la cabecera y el pie.
        <View ref={marco} collapsable={false} style={{ flex: 1 }}>
          <ScrollView
            ref={lista}
            onScroll={alDesplazar}
            scrollEventThrottle={16}
            style={{ flex: 1 }}
            contentContainerStyle={[contenido, contenidoStyle]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={ios ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={ios && !evitarTeclado}
          >
            {children}
          </ScrollView>
        </View>
      ) : (
        <View style={[{ flex: 1 }, contenido, contenidoStyle]}>{children}</View>
      )}
      {pie ? (
        <View
          style={{
            paddingHorizontal: margenPantalla,
            paddingTop: espacio.l,
            paddingBottom: espacio.m,
            gap: espacio.s,
            borderTopWidth: fondo ? 0 : 1,
            borderTopColor: c.borde,
            backgroundColor: fondo ?? c.fondo,
          }}
        >
          {pie}
        </View>
      ) : null}
    </>
  );
  return (
    <SafeAreaView
      testID={testID}
      edges={bordesEfectivos}
      style={{ flex: 1, backgroundColor: fondo ?? c.fondo }}
    >
      {evitarTeclado ? (
        // Dentro del área segura: el pie queda pegado al teclado sin el hueco del indicador de inicio.
        <EvitarTeclado>{cuerpo}</EvitarTeclado>
      ) : (
        cuerpo
      )}
    </SafeAreaView>
  );
}
