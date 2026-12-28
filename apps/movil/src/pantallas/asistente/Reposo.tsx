import { useContext, useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  enQueSeFue,
  listarCuentas,
  listarMovimientos,
  listarTarjetas,
  pistaQuincena,
  totalesCuentas,
} from '../../servicios';
import type { ChipIntencion } from '../../asistente/chips';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  cabeceraSeccion,
  espacio,
  formatearCentavos,
  FUENTE,
  heroeDia,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  Texto,
  useTema,
} from '../../ui';
import { useReducirMovimiento } from '../../ui/movimiento';
import { RecordatoriosDeHoy } from '../automatizaciones/RecordatoriosDeHoy';
import { BotonTu } from '../navegacion/BotonTu';
import { SeccionAbierta, TituloSeccion } from '../navegacion/TituloSeccion';
import { useHeroeEnNavegacion } from '../navegacion/TonoNavegacion';
import { CarruselCuentas } from '../principal/CarruselCuentas';
import { cuentasDelCarrusel } from '../principal/cuentas-carrusel';
import { BarraDinero } from './BarraDinero';
import { HeroeEsfera } from './HeroeEsfera';
import { MosaicoGastos } from './MosaicoGastos';
import { PistaQuincena } from './PistaQuincena';
import { SinIngreso } from './SinIngreso';
import {
  BTN_VER_TODOS,
  EJEMPLO_INTENCION,
  ETIQUETA_PUEDES_DECIRME,
  pistaEjemploIntencion,
  PISTA_VER_TODOS,
  saludoPorHora,
  TITULO_EN_QUE_SE_TE_VA,
  TITULO_PUEDES_DECIRME,
  TITULO_TUS_CUENTAS,
  TITULO_ULTIMOS_MOVIMIENTOS,
} from './textos';
import { UltimosMovimientos } from './UltimosMovimientos';
import type { Asistente } from './useAsistente';

/** Intenciones de «Puedes decirme»; «gasté» va en la pastilla de la placa cuando la hay. */
const EJEMPLOS: readonly ChipIntencion['clave'][] = ['gaste', 'puedo_gastar', 'me_pagaron'];

/** Lo que se queda de la placa al abrir el desglose: el botón, la pastilla de voz y el aire de abajo. */
const PLACA_A_LA_VISTA = 200;

/** A dónde llevan las secciones de Inicio. */
export interface NavegacionInicio {
  readonly alConfigurarIngreso: () => void;
  readonly alVerMovimientos: () => void;
  readonly alVerMovimiento?: ((transaccionId: string) => void) | undefined;
  readonly alAbrirArqueo?: (() => void) | undefined;
  readonly alAbrirRuta?:
    ((ruta: string | { pathname: string; params: Record<string, string> }) => void) | undefined;
}

/**
 * Inicio (`02 §4`, rediseño del 28-12-2026), mientras no hay turnos de esta sesión. La placa trae la Esfera: cuánto puedes
 * gastar hoy, hasta cuándo y cómo se calculó. Debajo, lo que pide atención, tus cuentas, lo que viene, en qué se te va y
 * tus últimos movimientos. Todas las cifras vienen de `servicios/`.
 */
export function Reposo({
  a,
  navegacion: nav,
  desglose,
  pendientes,
}: {
  a: Asistente;
  navegacion: NavegacionInicio;
  /** El panel del desglose (se ve bajo la placa cuando «Cómo lo calculé» está abierto). */
  desglose: ReactElement | null;
  /** Lo que el asistente dice primero: avisos de una vez, invitación a los avisos y los turnos del día. */
  pendientes: ReactElement | null;
}) {
  const { c, esquema } = useTema();
  const { ctx } = useSesion();
  const arriba = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const vista = a.vista;
  const conPlaca = vista.estado !== 'sin_ingreso';
  const [girando, setGirando] = useState(false);
  // Al pasar la placa, la barra de estado cambia de tono y lo de abajo no se encima con la hora.
  const [altoPlaca, setAltoPlaca] = useState(0);
  const [pasada, setPasada] = useState(false);
  // En cuanto la placa se mueve, una franja de su color tapa lo que sube hasta la hora y la batería.
  const [corrida, setCorrida] = useState(false);
  const [hayPendientes, setHayPendientes] = useState(true);
  useHeroeEnNavegacion(conPlaca && !pasada);
  // «Cómo lo calculé» abre bajo la placa, que casi llena la pantalla: la página baja hasta el desglose y deja a la vista
  // el botón que lo cierra. Al cerrarlo, regresa a la Esfera.
  const pagina = useRef<ScrollView>(null);
  const reducir = useReducirMovimiento();
  const desgloseVisto = useRef(a.verDesglose);
  useEffect(() => {
    if (desgloseVisto.current === a.verDesglose) return;
    desgloseVisto.current = a.verDesglose;
    const y = a.verDesglose ? Math.max(0, altoPlaca - arriba - PLACA_A_LA_VISTA) : 0;
    pagina.current?.scrollTo?.({ y, animated: !reducir });
  }, [a.verDesglose, altoPlaca, arriba, reducir]);
  const abrirRuta = nav.alAbrirRuta;
  const alAbrirTu = abrirRuta ? () => abrirRuta('/tu') : null;
  const alBuscar = abrirRuta ? () => abrirRuta('/buscar') : null;
  const chipDe = (clave: ChipIntencion['clave']) => a.chips.find((ch) => ch.clave === clave) ?? null;
  const chipGaste = conPlaca ? chipDe('gaste') : null;
  const ejemplos = EJEMPLOS.flatMap((clave) =>
    chipGaste && clave === 'gaste' ? [] : a.chips.filter((ch) => ch.clave === clave),
  );
  // La pista, solo cuando el día se reparte hasta un ingreso conocido (el mismo de «hasta el jue 15, que te pagan»).
  const proximo = vista.estadoHorizonte === 'normal' ? vista.proximoIngreso : null;
  const pista = useVista((x) => (proximo ? pistaQuincena(x, proximo) : null));
  const cuentas = useVista(listarCuentas);
  const tarjetas = useVista(listarTarjetas);
  // Cinco piezas en el mosaico: lo que no cabe se suma en «Otros», para que siempre dé el total.
  const gastos = useVista((x) => enQueSeFue(x, 5));
  const ultimos = useVista((x) => listarMovimientos(x, { limite: 4 }));
  const carrusel = cuentasDelCarrusel(cuentas, tarjetas);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={pagina}
        testID="reposo"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: espacio.xxl }}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!girando}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const ya = altoPlaca > 0 && e.nativeEvent.contentOffset.y > altoPlaca - arriba;
          if (ya !== pasada) setPasada(ya);
          const movida = e.nativeEvent.contentOffset.y > espacio.xs;
          if (movida !== corrida) setCorrida(movida);
        }}
      >
        {conPlaca ? (
          <View testID="hoy-placa" onLayout={(e) => setAltoPlaca(e.nativeEvent.layout.height)}>
            <HeroeEsfera
              a={a}
              arriba={arriba}
              chipGaste={chipGaste}
              alAbrirTu={alAbrirTu}
              alBuscar={alBuscar}
              alGirar={setGirando}
            />
          </View>
        ) : (
          <View style={{ paddingTop: arriba, paddingHorizontal: margenPantalla }}>
            <View
              style={{
                minHeight: cabeceraSeccion.alto,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Texto variante="secundario" tono="secundario" testID="hoy-fecha">
                {saludoPorHora(new Date(ctx.reloj.ahora()).getHours())}
              </Texto>
              {alAbrirTu ? <BotonTu alPresionar={alAbrirTu} /> : null}
            </View>
            <SinIngreso vista={vista} alConfigurarIngreso={nav.alConfigurarIngreso} />
          </View>
        )}

        <View style={{ paddingHorizontal: margenPantalla, paddingTop: espacio.xl, gap: espacio.xxl }}>
          {conPlaca && a.verDesglose ? (
            <View style={{ gap: espacio.l }}>
              <BarraDinero vista={vista} />
              {desglose}
            </View>
          ) : null}

          {/* Primero lo que la persona pidió que le recordara. */}
          <RecordatoriosDeHoy alAbrir={abrirRuta ? () => abrirRuta('/automatizaciones') : undefined} />

          {/* Sin nada pendiente, su hueco no se suma al de las secciones. */}
          <View
            onLayout={(e) => setHayPendientes(e.nativeEvent.layout.height > 0)}
            style={hayPendientes ? null : { marginBottom: -espacio.xxl }}
          >
            {pendientes}
          </View>

          {carrusel.length > 0 ? (
            <SeccionAbierta
              titulo={TITULO_TUS_CUENTAS}
              cifra={formatearCentavos(totalesCuentas(cuentas).tienes, 'pesos')}
              testID="inicio-cuentas"
            >
              <CarruselCuentas
                prefijoTestID="inicio-"
                cuentas={carrusel}
                {...(nav.alAbrirArqueo ? { alContarEfectivo: () => nav.alAbrirArqueo?.() } : {})}
                {...(abrirRuta
                  ? {
                      alAbrirCuenta: (id: string) => abrirRuta({ pathname: '/cuentas/[id]', params: { id } }),
                      alAbrirTarjeta: (id: string) =>
                        abrirRuta({ pathname: '/tarjetas/[id]', params: { id } }),
                    }
                  : {})}
              />
            </SeccionAbierta>
          ) : null}

          {pista ? <PistaQuincena pista={pista} /> : null}

          {gastos.total > 0 ? (
            <SeccionAbierta
              titulo={TITULO_EN_QUE_SE_TE_VA}
              cifra={`${formatearCentavos(gastos.total, 'pesos')} este mes`}
              testID="inicio-gastos"
            >
              <MosaicoGastos datos={gastos} />
            </SeccionAbierta>
          ) : null}

          {ultimos.length > 0 ? (
            <SeccionAbierta
              titulo={TITULO_ULTIMOS_MOVIMIENTOS}
              testID="inicio-movimientos"
              accion={
                <Pressable
                  testID="boton-ver-todos"
                  onPress={nav.alVerMovimientos}
                  accessibilityRole="button"
                  accessibilityLabel={BTN_VER_TODOS}
                  accessibilityHint={PISTA_VER_TODOS}
                  style={({ pressed }) => ({
                    minHeight: OBJETIVO_TACTIL_MIN,
                    justifyContent: 'center',
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    style={{
                      fontFamily: FUENTE,
                      fontSize: 15,
                      lineHeight: 20,
                      fontWeight: '500',
                      color: c.acentoTexto,
                    }}
                  >
                    {BTN_VER_TODOS}
                  </Text>
                </Pressable>
              }
            >
              <UltimosMovimientos dias={ultimos} hoy={vista.hoy} alAbrir={nav.alVerMovimiento} />
            </SeccionAbierta>
          ) : null}

          {ejemplos.length > 0 ? (
            <View accessibilityLabel={ETIQUETA_PUEDES_DECIRME} testID="puedes-decirme">
              <TituloSeccion titulo={TITULO_PUEDES_DECIRME} />
              {ejemplos.map((chip) => (
                <Pressable
                  key={chip.clave}
                  testID={`chip-intencion-${chip.clave}`}
                  onPress={() => a.tocarChip(chip)}
                  accessibilityRole="button"
                  accessibilityLabel={EJEMPLO_INTENCION[chip.clave]}
                  accessibilityHint={pistaEjemploIntencion(chip)}
                  style={({ pressed }) => ({
                    minHeight: OBJETIVO_TACTIL_MIN + espacio.s,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: c.borde,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: espacio.m,
                    paddingVertical: espacio.s,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    importantForAccessibility="no"
                    style={{
                      fontFamily: FUENTE,
                      flexShrink: 1,
                      fontSize: 17,
                      lineHeight: 24,
                      color: c.texto,
                    }}
                  >
                    {`«${EJEMPLO_INTENCION[chip.clave]}»`}
                  </Text>
                  <Icono nombre="microfono" color={c.textoSecundario} tamano={18} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {(pasada || corrida) && arriba > 0 ? (
        <View
          testID="hoy-franja-estado"
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: arriba,
            backgroundColor: conPlaca && !pasada ? heroeDia[esquema].fondo : c.fondo,
          }}
        />
      ) : null}
    </View>
  );
}
