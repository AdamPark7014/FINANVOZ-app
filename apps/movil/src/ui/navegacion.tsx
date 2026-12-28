import { Stack, useNavigation, useRouter, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Icono } from './componentes/Iconos';
import { StatusBar } from 'expo-status-bar';
import { useTema } from './tema';
import { espacio, heroeDia, OBJETIVO_TACTIL_MIN, type Colores } from './tokens';

/** Lo que dice el lector de pantalla en el botón de atrás (nativo o el de salida sin historial). */
export const ETIQUETA_ATRAS = 'Atrás';
export const PISTA_SALIDA_SIN_HISTORIAL = 'Sale de esta pantalla';

/**
 * Opciones de la barra nativa del Stack (`PLAN-UX-VOZ` ola 3 §3): chevron nativo sin texto en iOS (flecha en
 * Android), sin «Volver» dentro del contenido. El título grande lo pone la pantalla en su contenido (un solo
 * encabezado para VoiceOver), así que la barra no repite el título ni usa el título grande de iOS, que se encimaba
 * con el contenido porque `Pantalla` no es un `ScrollView` de primer nivel. Los colores siguen el tema claro u
 * oscuro; sin ellos la barra salía con el tema por omisión de React Navigation.
 */
export function opcionesBarraNativa(c: Colores) {
  return {
    headerShown: true,
    // Sin título en la barra (ni en iOS ni en Android): el encabezado vive en el contenido. Texto vacío y no una
    // función: en Android un `headerTitle` función monta una vista a la izquierda que esconde la flecha de atrás.
    title: '',
    headerTitle: '',
    headerLargeTitle: false,
    headerTransparent: false,
    headerShadowVisible: false,
    // `minimal`: solo el chevron. El texto de atrás solo lo oye VoiceOver; sin él decía «(tabs)».
    headerBackButtonDisplayMode: 'minimal',
    headerBackTitle: ETIQUETA_ATRAS,
    headerTintColor: c.acentoTexto,
    headerStyle: { backgroundColor: c.fondo },
    contentStyle: { backgroundColor: c.fondo },
  } as const;
}

/**
 * Hora y batería sobre el fondo claro u oscuro de la pantalla. Cada pantalla del Stack que no empieza con una placa la
 * pone: sin ella se quedaban en blanco, como las dejó la pestaña de abajo, y sobre el fondo claro no se leían.
 */
export function BarraDeEstado({ placa = false }: { placa?: boolean }) {
  const { esquema } = useTema();
  return <StatusBar style={placa || esquema === 'oscuro' ? 'light' : 'dark'} />;
}

/** Botón de salida cuando la pantalla se abrió sin historial (un aviso, un enlace): reemplaza el chevron nativo. */
function BotonSalida({ alPresionar, color }: { alPresionar: () => void; color: string }) {
  return (
    <Pressable
      testID="barra-salida"
      accessibilityRole="button"
      accessibilityLabel={ETIQUETA_ATRAS}
      accessibilityHint={PISTA_SALIDA_SIN_HISTORIAL}
      onPress={alPresionar}
      hitSlop={espacio.s}
      style={{
        minWidth: OBJETIVO_TACTIL_MIN,
        minHeight: OBJETIVO_TACTIL_MIN,
        justifyContent: 'center',
      }}
    >
      <Icono nombre="atras" color={color} tamano={24} grosor={2} />
    </Pressable>
  );
}

/**
 * Barra nativa de una ruta del Stack. Con historial, el chevron nativo regresa (y el gesto de orilla en iPhone);
 * sin historial (se abrió en frío desde un aviso o un enlace, `PLAN-UX-VOZ` 1.10) muestra un botón que va a
 * `salida`. `Pantalla` ve la barra (`HeaderShownContext`) y ya no suma el área segura de arriba.
 */
export function BarraNativa({
  salida,
  placa = false,
}: {
  salida: Href;
  /** La pantalla empieza con una `PlacaSeccion`: la barra sigue su verde oscuro. */
  placa?: boolean;
}) {
  const { c, esquema } = useTema();
  const h = heroeDia[esquema];
  const router = useRouter();
  const navigation = useNavigation();
  const opciones = placa
    ? { ...opcionesBarraNativa(c), headerTintColor: h.texto, headerStyle: { backgroundColor: h.fondo } }
    : opcionesBarraNativa(c);
  const conHistorial = navigation.canGoBack();
  return (
    <>
      <BarraDeEstado placa={placa} />
      <Stack.Screen
        options={
          conHistorial
            ? opciones
            : {
                ...opciones,
                headerLeft: () => (
                  <BotonSalida
                    color={placa ? h.texto : c.acentoTexto}
                    alPresionar={() => router.replace(salida)}
                  />
                ),
              }
        }
      />
    </>
  );
}
