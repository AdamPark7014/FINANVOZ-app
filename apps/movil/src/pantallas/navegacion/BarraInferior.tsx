import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { barraInferior, Icono, useTema, type NombreIcono } from '../../ui';
import type { BotonHablar } from '../../voz';
import {
  ETIQUETA_ACCESIBILIDAD_PESTANA,
  ETIQUETA_PESTANA,
  ETIQUETA_SELECTOR_SECCIONES,
  RUTAS_SEGMENTOS,
  testIdBotonPestana,
  type RutaPestanaVisible,
  type RutaSegmento,
} from '../../rutas/pestanas-textos';
import { useReservarEspacioAviso } from '../../ui/componentes/Aviso';
import { MicrofonoAsistente } from '../asistente/MicrofonoAsistente';
import { pedirAlAsistente } from '../asistente/r2';
import { ETIQUETA_DOCK_HABLAR_FUERA, PISTA_DOCK_HABLAR_FUERA } from '../asistente/textos';
import { useMicrofonoBarra } from './MicrofonoBarra';
import { useTonoNavegacion } from './TonoNavegacion';

const ICONO: Record<RutaSegmento, NombreIcono> = {
  hoy: 'casa',
  movimientos: 'tendencia',
  cuentas: 'tarjeta',
  planear: 'diana',
};

/**
 * La barra de abajo (`02 §2`, rediseño del 28-12-2026): Inicio · Análisis · micrófono · Cuentas · Plan. La elegida se
 * llena de color y sube de peso (no solo cambia el tono, `02 §15`). El micrófono está en las cuatro: en Inicio escucha
 * ahí mismo; en las demás abre Inicio escuchando.
 */
export function BarraInferior({ state, navigation, insets }: BottomTabBarProps) {
  const { c, esquema } = useTema();
  const activa = state.routes[state.index]?.name as RutaPestanaVisible | undefined;
  // Análisis, Cuentas y Plan llevan la cabecera oscura siempre; Inicio, mientras se ve la Esfera.
  const tono = useTonoNavegacion();
  const placa = activa === 'hoy' ? tono === 'heroe' : activa !== 'tu';
  const mic = useMicrofonoBarra();
  // Con la letra grande del teléfono no caben cuatro etiquetas enteras: solo la elegida la lleva y toma más ancho
  // (`02 §15`: nada se corta ni se encoge). El lector sigue diciendo el nombre de todas.
  const letraGrande = useWindowDimensions().fontScale > 1.3;
  useReservarEspacioAviso(mic?.alto ?? 0);

  const ir = (ruta: RutaPestanaVisible) => {
    const destino = state.routes.find((r) => r.name === ruta);
    if (!destino) return;
    const evento = navigation.emit({ type: 'tabPress', target: destino.key, canPreventDefault: true });
    if (evento.defaultPrevented) return;
    if (activa !== ruta) navigation.navigate(destino.name, destino.params);
    else if (ruta === 'hoy') mic?.alTocarInicio.current?.();
  };

  const enInicio = activa === 'hoy' && mic?.listo === true;
  const llevar = () => {
    pedirAlAsistente({ tipo: 'dictar' });
    ir('hoy');
  };
  // El botón que publicó el asistente se lee al tocar: así nunca se queda con uno viejo.
  const boton: BotonHablar = {
    alPresionarDentro: () => {
      if (enInicio) mic?.actual.current?.boton.alPresionarDentro();
    },
    alSoltar: () => {
      if (enInicio) mic?.actual.current?.boton.alSoltar();
      else llevar();
    },
    alDeslizarFuera: () => {
      if (enInicio) mic?.actual.current?.boton.alDeslizarFuera();
    },
    accionesAccesibles: [{ name: 'activate' }],
    alAccionAccesible: (e) => {
      if (enInicio) mic?.actual.current?.boton.alAccionAccesible(e);
      else if (e.nativeEvent.actionName === 'activate') llevar();
    },
  };

  const pestana = (ruta: RutaSegmento) => {
    const elegida = activa === ruta;
    const color = elegida ? c.acentoTexto : c.textoSecundario;
    return (
      <Pressable
        key={ruta}
        testID={testIdBotonPestana(ruta)}
        onPress={() => ir(ruta)}
        accessibilityRole="tab"
        accessibilityLabel={ETIQUETA_ACCESIBILIDAD_PESTANA[ruta]}
        accessibilityState={{ selected: elegida }}
        style={({ pressed }) => ({
          flex: letraGrande && elegida ? 2 : 1,
          minHeight: barraInferior.altoBoton,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
          opacity: pressed && !elegida ? 0.6 : 1,
        })}
      >
        <Icono
          nombre={ICONO[ruta]}
          color={color}
          tamano={barraInferior.icono}
          grosor={elegida ? 2.1 : 1.6}
          {...(elegida ? { relleno: c.iconoFondo } : {})}
        />
        {letraGrande && !elegida ? null : (
          <Text
            importantForAccessibility="no"
            style={{ ...barraInferior.etiqueta, fontWeight: elegida ? '600' : '400', color }}
          >
            {ETIQUETA_PESTANA[ruta]}
          </Text>
        )}
      </Pressable>
    );
  };

  return (
    <View
      testID="barra-inferior"
      onLayout={(e) => mic?.setAlto(Math.round(e.nativeEvent.layout.height))}
      style={{
        backgroundColor: c.superficie,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.borde,
        paddingTop: barraInferior.margenSuperior,
        paddingBottom: Math.max(insets.bottom - barraInferior.recorteInferior, barraInferior.margenSuperior),
        paddingHorizontal: barraInferior.margenLateral,
      }}
    >
      {placa || esquema === 'oscuro' ? <StatusBar style="light" /> : <StatusBar style="dark" />}
      <View
        accessibilityRole="tablist"
        accessibilityLabel={ETIQUETA_SELECTOR_SECCIONES}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: 560,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        {RUTAS_SEGMENTOS.slice(0, 2).map(pestana)}
        <View style={{ paddingHorizontal: 2 }}>
          <MicrofonoAsistente
            tamano={barraInferior.microfono}
            escuchando={enInicio && mic?.escuchando === true}
            boton={boton}
            alManteniendo={(v) => {
              if (enInicio) mic?.actual.current?.alManteniendo(v);
            }}
            {...(enInicio ? {} : { etiqueta: ETIQUETA_DOCK_HABLAR_FUERA, pista: PISTA_DOCK_HABLAR_FUERA })}
          />
        </View>
        {RUTAS_SEGMENTOS.slice(2).map(pestana)}
      </View>
    </View>
  );
}
