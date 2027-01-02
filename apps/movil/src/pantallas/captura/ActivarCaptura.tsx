import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { useCaptura } from '../../captura/ProveedorCaptura';
import type { AppBancaria } from '../../captura/tipos';
import {
  aceptarDivulgacionCaptura,
  activarCaptura,
  obtenerEstadoCaptura,
  registrarSenalesCaptura,
} from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import { Boton, espacio, EstadoVacio, Icono, Tarjeta, Texto, useTema, type NombreIcono } from '../../ui';
import { Casilla } from '../onboarding/componentes';
import { PISTA_ACTIVAR_CAPTURA } from '../ajustes/captura-textos';
import {
  ALTERNATIVA_NO_DISPONIBLE,
  DIVULGACION_CAPTURA,
  INTRO_ELEGIR_APPS,
  LISTA_CAPTURA_ACTIVA,
  LISTA_CAPTURA_APPS,
  LISTA_CAPTURA_POR_REVISAR,
  PERMISO_AYUDA_ANDROID,
  PERMISO_DENEGADO,
  PERMISO_INSTRUCCION,
  etiquetaPermisoCaptura,
  etiquetaResumenCapturaActiva,
  etiquetaSinAppsBanco,
  etiquetaTarjetaNoDisponibleCaptura,
  PISTA_ABRIR_AJUSTE_PERMISO,
  PISTA_ABRIR_INFO_APP_CAPTURA,
  PISTA_AHORA_NO_ACTIVAR_CAPTURA,
  PISTA_YA_ACTIVE_PERMISO,
  TEXTO_SIN_APPS_BANCO,
  textosNoDisponibleCaptura,
  TITULO_ELEGIR_APPS,
  TITULO_PERMISO_NOTIFICACIONES,
} from './textos';

export { DIVULGACION_CAPTURA };

/** Un ícono por garantía de la divulgación (del segundo párrafo en adelante), en su mismo orden. */
const ICONOS_DIVULGACION: readonly NombreIcono[] = ['candado', 'escudo', 'celular', 'palomita'];

type Paso =
  | { tipo: 'no_disponible' }
  | { tipo: 'divulgacion' }
  | { tipo: 'permiso'; denegado: boolean }
  | { tipo: 'apps'; apps: readonly AppBancaria[] }
  | { tipo: 'lista'; nombres: readonly string[] };

/**
 * Activar la captura (O6, `02 §3`; Ajustes → Captura): divulgación destacada → "Activar" abre el ajuste del
 * sistema → al volver se revisa el permiso → elegir las apps de banco (ninguna viene marcada) → la lista blanca
 * se fija en el código nativo. Sin el módulo nativo solo dice que no está disponible.
 */
export function ActivarCaptura({
  testID,
  alTerminar,
  pistaAhoraNo = PISTA_AHORA_NO_ACTIVAR_CAPTURA,
  sinTitulo = false,
}: {
  testID: string;
  /** "Continuar" / "Ahora no": la captura quedó activa o no. */
  alTerminar: (activada: boolean) => void;
  /** TalkBack en «Ahora no» (O6 onboarding usa `PISTA_CAPTURA_AHORA_NO`). */
  pistaAhoraNo?: string;
  /** La pantalla ya lleva el título de la divulgación (paso 6 de la bienvenida). */
  sinTitulo?: boolean;
}) {
  const { ctx, refrescar } = useSesion();
  const { c } = useTema();
  const { puente } = useCaptura();
  const [paso, setPaso] = useState<Paso>(() => {
    if (!puente) return { tipo: 'no_disponible' };
    const e = obtenerEstadoCaptura(ctx);
    return e.activada ? { tipo: 'lista', nombres: [] } : { tipo: 'divulgacion' };
  });
  const [marcadas, setMarcadas] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  // En iPhone no hay captura de notificaciones: se dice sin hablar de Android (`02 §25`).
  const esIos = Platform.OS === 'ios';
  const noDisponible = textosNoDisponibleCaptura(esIos);

  const revisarPermiso = useCallback(async () => {
    if (!puente) return;
    try {
      const permiso = await puente.estadoPermiso();
      registrarSenalesCaptura(ctx, { permiso });
      if (permiso !== 'concedido') {
        setPaso({ tipo: 'permiso', denegado: true });
        return;
      }
      const apps = await puente.appsBancariasInstaladas();
      registrarSenalesCaptura(ctx, { appsInstaladas: apps.map((a) => a.paquete) });
      setPaso({ tipo: 'apps', apps });
    } catch {
      setError('No pude revisar el acceso. Intenta de nuevo.');
    }
  }, [ctx, puente]);

  // Al volver del ajuste del sistema se revisa solo.
  useEffect(() => {
    if (paso.tipo !== 'permiso') return;
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void revisarPermiso();
    });
    return () => sub.remove();
  }, [paso.tipo, revisarPermiso]);

  const activar = async () => {
    if (!puente) return;
    setError(null);
    try {
      aceptarDivulgacionCaptura(ctx);
      if ((await puente.estadoPermiso()) === 'concedido') {
        await revisarPermiso();
        return;
      }
      setPaso({ tipo: 'permiso', denegado: false });
      await puente.abrirAjustesPermiso();
    } catch {
      setError('No pude abrir el ajuste. Intenta de nuevo.');
    }
  };

  const guardarApps = async (apps: readonly AppBancaria[]) => {
    if (!puente) return;
    setError(null);
    try {
      const quedaron = await puente.fijarListaBlanca(marcadas);
      activarCaptura(ctx, quedaron);
      refrescar();
      setPaso({
        tipo: 'lista',
        nombres: apps.filter((a) => quedaron.includes(a.paquete)).map((a) => a.nombre),
      });
    } catch {
      setError('No pude guardar las apps. Intenta de nuevo.');
    }
  };

  const continuar = (activada: boolean) => (
    <Boton etiqueta="Continuar" alPresionar={() => alTerminar(activada)} testID={`${testID}-continuar`} />
  );
  const ahoraNo = (
    <Boton
      etiqueta="Ahora no"
      variante="texto"
      alPresionar={() => alTerminar(false)}
      testID={`${testID}-ahora-no`}
      pista={pistaAhoraNo}
    />
  );

  return (
    <View style={{ gap: espacio.l }}>
      {paso.tipo === 'no_disponible' ? (
        <>
          <Tarjeta testID={`${testID}-pronto`}>
            <Texto
              variante="etiqueta"
              tono="acento"
              accessibilityRole="alert"
              accessibilityLabel={etiquetaTarjetaNoDisponibleCaptura(esIos)}
              testID={`${testID}-pronto-titulo`}
            >
              {noDisponible.etiqueta}
            </Texto>
            <Texto
              variante="cuerpo"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID={`${testID}-pronto-cuerpo`}
            >
              {noDisponible.cuerpo}
            </Texto>
          </Tarjeta>
          <Texto variante="cuerpo" tono="secundario">
            {ALTERNATIVA_NO_DISPONIBLE}
          </Texto>
          {continuar(false)}
        </>
      ) : null}

      {paso.tipo === 'divulgacion' ? (
        <>
          {sinTitulo ? null : (
            <Texto variante="subtitulo" accessibilityRole="header">
              {DIVULGACION_CAPTURA.titulo}
            </Texto>
          )}
          <Tarjeta testID={`${testID}-divulgacion`} style={{ gap: espacio.l }}>
            <Texto variante="cuerpo">{DIVULGACION_CAPTURA.parrafos[0]}</Texto>
            {DIVULGACION_CAPTURA.parrafos.slice(1).map((p, i) => (
              <View key={p} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: espacio.m }}>
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: c.iconoFondo,
                  }}
                >
                  <Icono
                    nombre={ICONOS_DIVULGACION[i] ?? 'palomita'}
                    color={c.acentoTexto}
                    tamano={17}
                    grosor={2}
                  />
                </View>
                <Texto variante="cuerpo" style={{ flex: 1, paddingTop: espacio.xxs }}>
                  {p}
                </Texto>
              </View>
            ))}
          </Tarjeta>
          <View style={{ gap: espacio.s }}>
            <Boton
              etiqueta="Activar"
              alPresionar={() => void activar()}
              testID={`${testID}-activar`}
              pista={PISTA_ACTIVAR_CAPTURA}
            />
            {ahoraNo}
          </View>
        </>
      ) : null}

      {paso.tipo === 'permiso' ? (
        <>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TITULO_PERMISO_NOTIFICACIONES}
          </Texto>
          <Tarjeta testID={paso.denegado ? `${testID}-permiso-denegado` : `${testID}-permiso`}>
            <Texto
              variante="cuerpo"
              testID={paso.denegado ? `${testID}-permiso-denegado-texto` : `${testID}-permiso-texto`}
              accessibilityLabel={etiquetaPermisoCaptura(paso.denegado)}
            >
              {paso.denegado ? PERMISO_DENEGADO : PERMISO_INSTRUCCION}
            </Texto>
            <Texto variante="secundario" tono="secundario" accessibilityElementsHidden>
              {PERMISO_AYUDA_ANDROID}
            </Texto>
          </Tarjeta>
          <View style={{ gap: espacio.s }}>
            <Boton
              etiqueta="Ya lo activé"
              alPresionar={() => void revisarPermiso()}
              testID={`${testID}-ya`}
              pista={PISTA_YA_ACTIVE_PERMISO}
            />
            <Boton
              etiqueta="Abrir el ajuste otra vez"
              variante="secundario"
              alPresionar={() => void puente?.abrirAjustesPermiso()}
              testID={`${testID}-abrir-ajuste`}
              pista={PISTA_ABRIR_AJUSTE_PERMISO}
            />
            <Boton
              etiqueta="Abrir información de la app"
              variante="texto"
              alPresionar={() => void puente?.abrirInfoApp()}
              testID={`${testID}-info-app`}
              pista={PISTA_ABRIR_INFO_APP_CAPTURA}
            />
            {ahoraNo}
          </View>
        </>
      ) : null}

      {paso.tipo === 'apps' ? (
        paso.apps.length === 0 ? (
          <>
            <Texto variante="subtitulo" accessibilityRole="header">
              {TITULO_ELEGIR_APPS}
            </Texto>
            <EstadoVacio
              texto={TEXTO_SIN_APPS_BANCO}
              testID={`${testID}-sin-apps`}
              etiquetaAccesible={etiquetaSinAppsBanco()}
            />
            {continuar(false)}
          </>
        ) : (
          <>
            <Texto variante="subtitulo" accessibilityRole="header">
              {TITULO_ELEGIR_APPS}
            </Texto>
            <Texto variante="secundario" tono="secundario">
              {INTRO_ELEGIR_APPS}
            </Texto>
            <Tarjeta style={{ gap: espacio.m }}>
              {paso.apps.map((a) => (
                <Casilla
                  key={a.paquete}
                  etiqueta={a.nombre}
                  valor={marcadas.includes(a.paquete)}
                  alCambiar={(v) =>
                    setMarcadas((m) => (v ? [...m, a.paquete] : m.filter((p) => p !== a.paquete)))
                  }
                  testID={`${testID}-app-${a.banco}`}
                />
              ))}
            </Tarjeta>
            <View style={{ gap: espacio.s }}>
              <Boton
                etiqueta="Activar captura"
                deshabilitado={marcadas.length === 0}
                alPresionar={() => void guardarApps(paso.apps)}
                testID={`${testID}-guardar-apps`}
                etiquetaAccesible="Activar captura con las apps marcadas"
              />
              {ahoraNo}
            </View>
          </>
        )
      ) : null}

      {paso.tipo === 'lista' ? (
        <>
          <Tarjeta testID={`${testID}-lista`}>
            <Texto
              variante="cuerpo"
              testID={`${testID}-lista-resumen`}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              accessibilityLabel={etiquetaResumenCapturaActiva(paso.nombres)}
            >
              {paso.nombres.length > 0 ? LISTA_CAPTURA_APPS(paso.nombres) : LISTA_CAPTURA_ACTIVA}
            </Texto>
            <Texto
              variante="secundario"
              tono="secundario"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {LISTA_CAPTURA_POR_REVISAR}
            </Texto>
          </Tarjeta>
          {continuar(true)}
        </>
      ) : null}

      {error ? (
        <Texto
          variante="secundario"
          tono="faltante"
          testID={`${testID}-error`}
          accessibilityLiveRegion="polite"
        >
          {error}
        </Texto>
      ) : null}
    </View>
  );
}
