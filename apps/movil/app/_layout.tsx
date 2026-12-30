import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { crearAnaliticaExpo } from '../src/analitica/expo';
import { ProveedorCaptura } from '../src/captura/ProveedorCaptura';
import { SincronizarCaptura } from '../src/captura/SincronizarCaptura';
import { puenteCaptura } from '../src/captura/puente';
import { sha256Expo } from '../src/captura/sha256Expo';
import { dependenciasCompartidoExpo } from '../src/compartido/expo';
import { RegistrarPush } from '../src/compartido/RegistrarPush';
import { programarSincronizacionCompartido } from '../src/compartido/programar';
import { SincronizarCompartido } from '../src/compartido/SincronizarCompartido';
import { conectividadExpo } from '../src/nube/conectividad';
import { crearNivelNubeExpo, crearNubeRespaldoExpo, crearPuertoEvidenciaExpo } from '../src/nube/expo';
import { useEvidenciaConsentimiento } from '../src/nube/useEvidenciaConsentimiento';
import { useProcesarCola } from '../src/nube/useProcesarCola';
import { DatosSinLlave } from '../src/pantallas/error/DatosSinLlave';
import { limpiarTemporalesApp } from '../src/privacidad/temporales-expo';
import { iniciarSentry } from '../src/observabilidad';
import { crearNotificacionesExpo } from '../src/pantallas/avisos/expo';
import {
  ProveedorNotificaciones,
  SincronizarAvisosTarjetas,
  useNotificaciones,
} from '../src/pantallas/avisos/notificaciones';
import { archivosRespaldoExpo, dependenciasRespaldoExpo } from '../src/respaldo/expo';
import { programarRespaldoAutomatico } from '../src/respaldo/programar';
import { SincronizarRespaldoAutomatico } from '../src/pantallas/respaldo/SincronizarRespaldoAutomatico';
import { SincronizarWidget } from '../src/widget/SincronizarWidget';
import { programarTareaDiaria } from '../src/tareas/programar';
import { ContextoBloqueo, CortinaBloqueo, useBloqueo, useOcultarEnMultitarea } from '../src/seguridad';
import { crearComprasExpo } from '../src/suscripciones/expo';
import { ProveedorPlan } from '../src/suscripciones/ProveedorPlan';
import { mensajeBloqueoApagadoSinSeguridad } from '../src/pantallas/ajustes/textos';
import {
  APARIENCIA_POR_OMISION,
  cargarEscenario,
  faltaLaLlave,
  fijarBloqueo,
  leerMontoDictado,
  mensajeRestaurado,
  obtenerApariencia,
  obtenerBloqueo,
  relojFijo,
  type Apariencia,
  type Contexto,
  type PuertoEvidencia,
} from '../src/servicios';
import { abrirSesion, borrarTodoApp, restaurarSesion, type Sesion } from '../src/servicios/sesion';
import { ProveedorAnalitica, useAnalitica } from '../src/sesion/ProveedorAnalitica';
import { ProveedorControlApp, type ControlApp } from '../src/sesion/ControlApp';
import { ProveedorSesion, useSesion, useVista } from '../src/sesion/ProveedorSesion';
import {
  aplicarApariencia,
  Aviso,
  Boton,
  etiquetaHablada,
  Pantalla,
  Texto,
  useAnunciar,
  useTema,
} from '../src/ui';
import { motorExpo, ProveedorDictado } from '../src/voz';

iniciarSentry();

// Claro por omisión aunque el teléfono esté en oscuro (Adam, 26-10-2026; `02 §16`). Se fija al cargar la raíz, antes
// del primer render, para que no se vea un destello oscuro; lo guardado se aplica al abrir la base (`intentarAbrir`).
aplicarApariencia(APARIENCIA_POR_OMISION);

// Cualquier error al pintar una pantalla se queda en una pantalla amable con «Intentar de nuevo» (antes cerraba la app).
export { PantallaError as ErrorBoundary } from '../src/pantallas/error/PantallaError';

type Estado =
  | { tipo: 'lista'; sesion: Sesion; generacion: number; aviso?: string }
  | { tipo: 'trabajando'; generacion: number }
  /** `sinLlave`: la base está, pero su llave no la abre (teléfono nuevo restaurado desde el anterior). */
  | { tipo: 'error'; generacion: number; sinLlave?: boolean };

/**
 * Abre la base cifrada y aplica la apariencia guardada antes de pintar nada; si la base falla, la raíz muestra una
 * pantalla amable con "Intentar de nuevo". Tras borrar todo (base nueva) la app vuelve a claro.
 */
function intentarAbrir(generacion: number, preparar?: () => Sesion, aviso?: string): Estado {
  try {
    const sesion = preparar ? preparar() : abrirSesion();
    aplicarAparienciaGuardada(sesion.ctx);
    return { tipo: 'lista', sesion, generacion, ...(aviso ? { aviso } : {}) };
  } catch (error) {
    // El error no se muestra ni se registra con detalle: podría llevar rutas o datos (regla 9).
    return {
      tipo: 'error',
      generacion,
      sinLlave: faltaLaLlave(error),
    };
  }
}

/** Si la apariencia no se puede leer, se queda en claro: nunca impide abrir la app. */
function aplicarAparienciaGuardada(ctx: Contexto) {
  let apariencia: Apariencia = APARIENCIA_POR_OMISION;
  try {
    apariencia = obtenerApariencia(ctx);
  } catch {
    // Claro, como sin nada guardado.
  }
  aplicarApariencia(apariencia);
}

export default function Raiz() {
  // Primero la sesión: al abrirla se aplica la apariencia guardada, así `useTema` ya la lee en este render.
  const [estado, setEstado] = useState<Estado>(() => {
    // Antes de que otra pantalla lea archivos: se van las copias sin cifrar que dejó la vez anterior.
    limpiarTemporalesApp();
    return intentarAbrir(0);
  });
  const { esquema } = useTema();
  const sesion = estado.tipo === 'lista' ? estado.sesion : null;
  // Nivel 2 del intérprete; `null` si la build no trae `supabaseUrl` y `supabaseAnonKey` en `extra`.
  const nube = useMemo(() => crearNivelNubeExpo(), []);
  // Avisos programados en el teléfono (`02 §13`) y el de gastos compartidos, que manda el servidor.
  const notificaciones = useMemo(() => crearNotificacionesExpo(), []);
  // Compras de Plus con RevenueCat (M7); `null` sin llave en producción (la cuenta queda en Gratis).
  const compras = useMemo(() => crearComprasExpo(), []);
  // PostHog solo si la build trae llave; aun así nada sale sin el opt-in de estadísticas (`03 §8`).
  const analitica = useMemo(() => crearAnaliticaExpo(), []);
  // Copia mínima de la evidencia del consentimiento en Supabase (`08 §2`).
  const evidencia = useMemo(() => crearPuertoEvidenciaExpo(), []);
  // Cuenta de respaldo y bucket de Supabase (M9); `null` sin configuración: solo respaldo en archivo.
  const nubeRespaldo = useMemo(() => crearNubeRespaldoExpo(), []);

  const reemplazarSesion = useCallback(
    async (preparar?: () => Sesion, aviso?: string, conservarSesionNube = false) => {
      const siguiente = estado.generacion + 1;
      setEstado({ tipo: 'trabajando', generacion: siguiente });
      try {
        await borrarTodoApp(sesion, { conservarSesionNube });
      } catch {
        setEstado({ tipo: 'error', generacion: siguiente });
        return;
      }
      setEstado(intentarAbrir(siguiente, preparar, aviso));
    },
    [estado.generacion, sesion],
  );

  const control = useMemo<ControlApp>(
    () => ({
      borrarTodo: () => reemplazarSesion(),
      respaldo: {
        deps: dependenciasRespaldoExpo,
        archivos: archivosRespaldoExpo,
        // El respaldo ya se descifró y se ensayó en memoria: aquí solo se reemplaza la base. La sesión de la nube
        // (la de correo con la que se bajó el respaldo) se conserva: es identidad, no datos.
        restaurar: (listo) => reemplazarSesion(() => restaurarSesion(listo), mensajeRestaurado(listo), true),
        nube: nubeRespaldo,
        programarAutomatico: programarRespaldoAutomatico,
      },
      ...(__DEV__
        ? {
            cargarEscenario: (datos: unknown) =>
              reemplazarSesion(() => {
                // El reloj se fija en el `hoy` del escenario hasta el próximo arranque en frío.
                const esc = datos as { hoy: string; catalogo_suscripciones?: readonly string[] };
                const nueva = abrirSesion(relojFijo(esc.hoy, Date.now()));
                if (esc.catalogo_suscripciones !== undefined) {
                  Object.assign(nueva.ctx, { catalogoSuscripciones: esc.catalogo_suscripciones });
                }
                try {
                  cargarEscenario(nueva.ctx, datos);
                } catch (error) {
                  nueva.base.cerrar();
                  throw error;
                }
                return nueva;
              }),
          }
        : {}),
    }),
    [reemplazarSesion, nubeRespaldo],
  );

  if (estado.tipo !== 'lista') {
    return (
      <Pantalla testID="raiz-sin-sesion" bordes={['top', 'left', 'right', 'bottom']}>
        <StatusBar style={esquema === 'oscuro' ? 'light' : 'dark'} />
        {estado.tipo === 'trabajando' ? (
          <Texto variante="cuerpo" tono="secundario">
            Un momento…
          </Texto>
        ) : estado.sinLlave ? (
          <DatosSinLlave
            alReintentar={() => setEstado(intentarAbrir(estado.generacion + 1))}
            alEmpezar={() => void reemplazarSesion(undefined, undefined, true)}
          />
        ) : (
          <>
            <Texto variante="titulo">No pude abrir tus datos</Texto>
            <Texto variante="cuerpo" tono="secundario">
              Cierra la app y vuelve a abrirla. Si sigue pasando, reinicia el teléfono.
            </Texto>
            <Boton
              etiqueta="Intentar de nuevo"
              alPresionar={() => setEstado(intentarAbrir(estado.generacion + 1))}
            />
          </>
        )}
      </Pantalla>
    );
  }

  return (
    <ProveedorControlApp control={control}>
      {/*
        Un solo reconocedor para toda la app: un micrófono a la vez, y el micrófono de cada campo de dinero y de
        «O dímelo» con la cifra leída por el nivel 0 (`ui/` no conoce el reconocedor: se lo inyecta `voz/`).
      */}
      <ProveedorDictado motor={motorExpo} leerMonto={leerMontoDictado}>
        {/* `key`: tras borrar todo o cargar un escenario, la navegación y las vistas arrancan de cero. */}
        <ProveedorNotificaciones notificaciones={notificaciones}>
          <ProveedorSesion key={estado.generacion} ctx={estado.sesion.ctx} nube={nube}>
            {/* Sin tienda no hay nada que comprar: sin `abrirPlan`, Hoy y los candados no ofrecen Plus. */}
            <ProveedorPlan compras={compras} abrirPlan={compras ? abrirPlan : null}>
              <ProveedorAnalitica analitica={analitica}>
                <AppProtegida
                  reiniciada={estado.generacion > 0}
                  evidencia={evidencia}
                  avisoInicial={estado.aviso ?? null}
                />
              </ProveedorAnalitica>
            </ProveedorPlan>
          </ProveedorSesion>
        </ProveedorNotificaciones>
      </ProveedorDictado>
    </ProveedorControlApp>
  );
}

/** Pantalla del plan, desde cualquier candado "· Plus". */
const abrirPlan = () => router.push('/plan');

/** Aplica las preferencias de bloqueo guardadas (RF-CFG-03) sobre toda la navegación. */
function AppProtegida({
  reiniciada,
  evidencia,
  avisoInicial,
}: {
  reiniciada: boolean;
  evidencia: PuertoEvidencia | null;
  /** "Listo: recuperé 1,284 movimientos" tras restaurar un respaldo (`02 §19`). */
  avisoInicial: string | null;
}) {
  const { esquema } = useTema();
  const [aviso, setAviso] = useState(avisoInicial);
  // "Listo: recuperé …": TalkBack lo lee por la región viva del aviso; VoiceOver necesita el anuncio.
  useAnunciar(aviso ? etiquetaHablada(aviso) : null);
  // Tras borrar todo (o cargar un escenario) la navegación vuelve al inicio, que decide onboarding o Hoy.
  useEffect(() => {
    if (reiniciada) router.replace('/');
  }, [reiniciada]);
  const registrarEvento = useAnalitica();
  useEffect(() => {
    registrarEvento({ nombre: 'app_abierta', propiedades: {} });
  }, [registrarEvento]);
  const { ctx, refrescar } = useSesion();
  const preferencias = useVista(obtenerBloqueo);
  // El teléfono ya no tiene código ni biometría: la cortina se quita (si no, nunca se podría entrar), el bloqueo se
  // apaga en Ajustes y se explica por qué, como en Ajustes › Seguridad.
  const bloqueo = useBloqueo({
    activo: preferencias.activo,
    alSinSeguridad: () => {
      try {
        fijarBloqueo(ctx, { activo: false });
      } catch {
        // Sin consentimiento no hay ajustes que escribir; la cortina ya se quitó.
      }
      refrescar();
      setAviso(mensajeBloqueoApagadoSinSeguridad());
    },
  });
  useOcultarEnMultitarea(preferencias.ocultarEnMultitarea);
  const push = useNotificaciones()?.push;
  useProcesarCola();
  useEvidenciaConsentimiento(evidencia);
  // Apertura del día en segundo plano (suscripciones, ocurrencias, cortes y widget); registrarla es idempotente.
  useEffect(() => {
    void programarTareaDiaria(true);
  }, []);
  return (
    // Captura automática (`07`): sin el módulo nativo (Expo Go, iPhone) el puente no está disponible y nada cambia.
    <ProveedorCaptura puente={puenteCaptura} sha256={sha256Expo}>
      <View style={{ flex: 1 }}>
        <StatusBar style={esquema === 'oscuro' ? 'light' : 'dark'} />
        {/* Al abrir la app y tras cada cambio (tarjetas, pagos, cortes, preferencias) se reprograman los avisos. */}
        <SincronizarAvisosTarjetas />
        {/* La tarea semanal queda registrada solo mientras el respaldo automático está encendido. */}
        <SincronizarRespaldoAutomatico />
        {/* El widget "Hoy puedes" se vuelve a pintar tras cada escritura (≤ 5 s con la app abierta, `02 §21`). */}
        <SincronizarWidget />
        {/* Gastos compartidos: tarea en segundo plano mientras haya un grupo abierto y sincronizar al volver la red. */}
        <SincronizarCompartido
          deps={dependenciasCompartidoExpo()}
          conectividad={conectividadExpo}
          programar={programarSincronizacionCompartido}
          alRecibirAviso={push?.alRecibir}
        />
        {/* Alta de este teléfono para el aviso de gastos compartidos; se da de baja al apagarlo o salir del grupo. */}
        <RegistrarPush deps={dependenciasCompartidoExpo()} />
        {/* Cola de captura en segundo plano mientras la lectura de avisos bancarios está activa. */}
        <SincronizarCaptura />
        <ContextoBloqueo.Provider value={bloqueo.bloqueado}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="ajustes" />
            <Stack.Screen name="buscar" />
            <Stack.Screen name="automatizaciones" />
            <Stack.Screen name="simulador" />
            <Stack.Screen name="calendario" />
            <Stack.Screen name="deudas" />
            <Stack.Screen name="bienes/nuevo" />
            <Stack.Screen name="bienes/[id]" />
            <Stack.Screen name="memoria" />
            <Stack.Screen name="reporte" />
            <Stack.Screen name="importar" />
            {/*
            R2 (Ola 7 §2): la presentación se declara aquí y no solo dentro de la ruta, porque la pila nativa decide
            la animación al empujar la pantalla; un `presentation` que llega desde la pantalla ya montada no la cambia.
          */}
            <Stack.Screen name="registrar" options={{ presentation: 'modal' }} />
            <Stack.Screen name="tarjetas/[id]" />
            <Stack.Screen name="tarjetas/nueva" />
            <Stack.Screen name="cuentas/nueva" />
            <Stack.Screen name="pagos-fijos/nuevo" />
            <Stack.Screen name="metas/nueva" />
            <Stack.Screen name="metas/[id]" />
            <Stack.Screen name="presupuestos/nuevo" />
            <Stack.Screen name="presupuestos/[id]" />
            <Stack.Screen name="persona/[id]" />
            <Stack.Screen name="tandas/index" />
            <Stack.Screen name="tandas/[id]" />
            <Stack.Screen name="compartido/index" />
            <Stack.Screen name="compartido/[id]" />
            <Stack.Screen name="suscripciones" />
            <Stack.Screen name="deducciones" />
            <Stack.Screen name="expo-sharing" />
            <Stack.Screen name="estado-cuenta" />
            <Stack.Screen name="arqueo" />
            <Stack.Screen name="me-alcanza" />
            <Stack.Screen name="plan" />
            <Stack.Screen name="privacidad" />
            <Stack.Screen name="respaldo" />
            <Stack.Screen name="restaurar" />
            <Stack.Screen name="terminos" />
          </Stack>
        </ContextoBloqueo.Provider>
        <Aviso aviso={aviso ? { id: 'restaurado', mensaje: aviso } : null} alCerrar={() => setAviso(null)} />
        <CortinaBloqueo bloqueo={bloqueo} />
      </View>
    </ProveedorCaptura>
  );
}
