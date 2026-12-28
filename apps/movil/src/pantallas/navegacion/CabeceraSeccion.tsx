import { useContext } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  cabeceraSeccion,
  espacio,
  FUENTE,
  heroeDia,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  useTema,
  type NombreIcono,
} from '../../ui';
import { BotonTu } from './BotonTu';

/** La acción propia de la pantalla: «Buscar» en Análisis, «Agregar» en Cuentas. */
export interface AccionCabecera {
  readonly etiqueta: string;
  readonly icono: NombreIcono;
  readonly alPresionar: () => void;
  readonly testID: string;
  readonly etiquetaAccesible?: string;
  readonly pista?: string;
  /** Abre algo en la pantalla: el lector dice si está abierto y el botón cambia de forma. */
  readonly abierto?: boolean;
}

/** Lo que mide la cabecera con la barra de estado: lo que flota debajo (el menú de Agregar) empieza ahí. */
export function useAltoCabecera(): number {
  return (useContext(SafeAreaInsetsContext)?.top ?? 0) + cabeceraSeccion.alto;
}

/**
 * Cabecera de Análisis, Cuentas, Plan y Tú: el nombre, su acción y el círculo de Tú. Cubre la barra de estado y es del mismo
 * verde casi negro que `PlacaSeccion`, que sigue debajo sin corte.
 */
export function CabeceraSeccion({
  titulo,
  accion,
  alAbrirTu,
  testIDTitulo,
}: {
  titulo: string;
  accion?: AccionCabecera;
  /** Sin esto no hay círculo (en Tú ya estás ahí). */
  alAbrirTu?: () => void;
  /** El título es el encabezado de la pantalla. */
  testIDTitulo?: string;
}) {
  const h = heroeDia[useTema().esquema];
  const arriba = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const abierto = accion?.abierto === true;
  return (
    <View
      testID="cabecera-seccion"
      style={{
        paddingTop: arriba,
        minHeight: arriba + cabeceraSeccion.alto,
        paddingHorizontal: margenPantalla,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.s,
        backgroundColor: h.fondo,
      }}
    >
      <Text
        {...(testIDTitulo ? { testID: testIDTitulo, accessibilityRole: 'header' as const } : {})}
        style={{
          fontFamily: FUENTE,
          flex: 1,
          fontSize: 17,
          lineHeight: 24,
          fontWeight: '600',
          letterSpacing: -0.2,
          color: h.texto,
        }}
      >
        {titulo}
      </Text>
      {accion ? (
        <Pressable
          testID={accion.testID}
          onPress={accion.alPresionar}
          accessibilityRole="button"
          accessibilityLabel={accion.etiquetaAccesible ?? accion.etiqueta}
          {...(accion.pista ? { accessibilityHint: accion.pista } : {})}
          {...(accion.abierto !== undefined ? { accessibilityState: { expanded: abierto } } : {})}
          style={({ pressed }) => ({
            width: OBJETIVO_TACTIL_MIN,
            height: OBJETIVO_TACTIL_MIN,
            borderRadius: OBJETIVO_TACTIL_MIN / 2,
            backgroundColor: abierto ? h.linea : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icono nombre={abierto ? 'cerrar' : accion.icono} color={h.texto} tamano={22} />
        </Pressable>
      ) : null}
      {alAbrirTu ? <BotonTu alPresionar={alAbrirTu} sobrePlaca /> : null}
    </View>
  );
}
