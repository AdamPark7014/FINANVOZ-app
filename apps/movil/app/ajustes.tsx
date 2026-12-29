import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';
import { ESCENARIOS_DEV } from '../src/pantallas/ajustes/escenarios';
import {
  BTN_TERMINOS,
  PISTA_AYUDA,
  PISTA_PRIVACIDAD,
  PISTA_RESPALDO,
  PISTA_TERMINOS,
  SECCION_ACERCA,
  SECCION_AYUDA,
  GRUPO_APP,
  GRUPO_AYUDA,
  GRUPO_DINERO,
  GRUPO_SEGURIDAD,
  SECCION_DEV,
  SECCION_PRIVACIDAD,
  SECCION_RESPALDO,
  TEXTO_AYUDA,
  TEXTO_DEV,
  TEXTO_PRIVACIDAD,
  TITULO,
  etiquetaAccesibilidadVersion,
  etiquetaCargarEscenario,
  lineaVersion,
  mensajeErrorCargarEscenario,
} from '../src/pantallas/ajustes';
import { SeccionApariencia } from '../src/pantallas/ajustes/SeccionApariencia';
import { VALOR_AVISOS_APAGADOS } from '../src/pantallas/ajustes/avisos-textos';
import { SeccionColchon } from '../src/pantallas/ajustes/SeccionColchon';
import { SeccionDatosCobro } from '../src/pantallas/ajustes/SeccionDatosCobro';
import { SeccionIngreso } from '../src/pantallas/ajustes/SeccionIngreso';
import { fraseAjustes, SECCIONES, type ClaveSeccion } from '../src/pantallas/ajustes/secciones';
import {
  PISTA_AJUSTES as PISTA_MEMORIA,
  TITULO as TITULO_MEMORIA,
  VALOR_AJUSTES as VALOR_MEMORIA,
} from '../src/pantallas/memoria/textos';
import { useNotificaciones } from '../src/pantallas/avisos/notificaciones';
import { CabeceraSeccion } from '../src/pantallas/navegacion/CabeceraSeccion';
import { PlacaSeccion } from '../src/pantallas/navegacion/PlacaSeccion';
import { SeccionPlan } from '../src/pantallas/plan';
import { TEXTO_NO_ASESORIA } from '../src/pantallas/privacidad/legales';
import { obtenerRespaldoNube } from '../src/servicios';
import { useControlApp } from '../src/sesion/ControlApp';
import { useVista } from '../src/sesion/ProveedorSesion';
import { Boton, espacio, FilaAjuste, OBJETIVO_TACTIL_MIN, Pantalla, Tarjeta, Texto } from '../src/ui';
import { Grupo } from '../src/ui/componentes/Lista';
import { BarraNativa } from '../src/ui/navegacion';

const TOQUES_MENU_DEV = 7;

/**
 * Ajustes (`02 §12`, RF-CFG-03): voz, avisos, captura y widget (solo Android, M10) y bloqueo son renglones que dicen cómo
 * están y abren su pantalla (`app/ajustes/[seccion].tsx`); aquí mismo, apariencia (`02 §16`), respaldo (M9), privacidad (exportar, borrar todo y el aviso viven en el
 * centro de privacidad, `app/privacidad.tsx`), ayuda (M13, `app/ayuda.tsx`) y versión. En builds de desarrollo,
 * tocar 7 veces la versión abre el menú de escenarios semilla.
 */
export default function Ajustes() {
  return <PantallaAjustes />;
}

/**
 * `enPestana`: montada en Tú (`app/(tabs)/tu.tsx`, el círculo de la cabecera). Ahí no hay «Volver»: la barra de abajo es
 * la salida.
 */
export function PantallaAjustes({ enPestana = false }: { enPestana?: boolean }) {
  const router = useRouter();
  const ios = Platform.OS === 'ios';
  const control = useControlApp();
  // Sin nube (build sin Supabase), la tarjeta no habla de la nube: invita a exportar el archivo.
  const conNube = Boolean(control.respaldo?.nube);
  const respaldo = useVista((ctx) => obtenerRespaldoNube(ctx, { conNube }));
  const version = Constants.expoConfig?.version ?? '—';

  const [menuDev, setMenuDev] = useState(false);
  const toques = useRef(0);

  const tocarVersion = () => {
    if (!__DEV__ || !control.cargarEscenario) return;
    toques.current += 1;
    if (toques.current >= TOQUES_MENU_DEV) setMenuDev(true);
  };

  return (
    <>
      {enPestana ? (
        <CabeceraSeccion titulo="Tú" testIDTitulo="ajustes-titulo" />
      ) : (
        <BarraNativa salida="/hoy" placa />
      )}
      <Pantalla
        testID="ajustes"
        // En Tú, la barra de pestañas ya cubre el área segura de abajo.
        bordes={enPestana ? ['left', 'right'] : ['left', 'right', 'bottom']}
        contenidoStyle={{ gap: espacio.xl, paddingTop: 0 }}
      >
        <PlacaSeccion
          partes={fraseAjustes(respaldo.pendiente)}
          testIDTitulo="ajustes-frase"
          {...(enPestana ? {} : { titulo: TITULO, testIDNombre: 'ajustes-titulo' })}
        />

        <TituloGrupo titulo={GRUPO_DINERO} />
        <Grupo sangria>
          <SeccionIngreso alCambiar={() => router.push('/ajustes/ingreso')} />
          <SeccionColchon />
          <SeccionDatosCobro />
        </Grupo>

        <TituloGrupo titulo={GRUPO_APP} />
        <Grupo sangria>
          <FilaSeccion clave="voz" />
          <FilaSeccion clave="avisos" />
          {ios ? null : <FilaSeccion clave="captura" />}
          {ios ? null : <FilaSeccion clave="widget" />}
          <SeccionApariencia />
        </Grupo>

        <TituloGrupo titulo={GRUPO_SEGURIDAD} />
        <Grupo sangria>
          <FilaSeccion clave="bloqueo" />
          <View testID="ajustes-respaldo">
            <FilaAjuste
              testID="ajustes-abrir-respaldo"
              icono="nube"
              familia="transporte"
              titulo={SECCION_RESPALDO}
              valor={respaldo.textoUltimo}
              tonoValor={respaldo.pendiente ? 'faltante' : 'secundario'}
              pista={PISTA_RESPALDO}
              alPresionar={() => router.push('/respaldo')}
            />
          </View>
          <FilaAjuste
            testID="ajustes-privacidad"
            icono="candado"
            familia="casa"
            titulo={SECCION_PRIVACIDAD}
            valor={TEXTO_PRIVACIDAD}
            pista={PISTA_PRIVACIDAD}
            alPresionar={() => router.push('/privacidad')}
          />
          <FilaAjuste
            testID="ajustes-memoria"
            icono="destello"
            familia="super"
            titulo={TITULO_MEMORIA}
            valor={VALOR_MEMORIA}
            pista={PISTA_MEMORIA}
            alPresionar={() => router.push('/memoria')}
          />
        </Grupo>

        <TituloGrupo titulo={GRUPO_AYUDA} />
        <SeccionPlan alAbrirPlan={() => router.push('/plan')} />
        <Grupo sangria>
          <FilaAjuste
            testID="ajustes-abrir-ayuda"
            icono="pregunta"
            familia="salidas"
            titulo={SECCION_AYUDA}
            valor={TEXTO_AYUDA}
            pista={PISTA_AYUDA}
            alPresionar={() => router.push('/ayuda')}
          />
          <FilaAjuste
            testID="ajustes-terminos"
            icono="documento"
            familia="otros"
            titulo={BTN_TERMINOS}
            pista={PISTA_TERMINOS}
            alPresionar={() => router.push('/terminos')}
          />
        </Grupo>

        {/* El aviso legal va completo y fuera de la fila: se ve entero y el lector de pantalla lo lee (`08`). */}
        <View testID="ajustes-acerca" style={{ gap: espacio.xs, paddingHorizontal: espacio.xs }}>
          <Texto variante="etiqueta" tono="secundario" accessibilityRole="header">
            {SECCION_ACERCA}
          </Texto>
          <Texto variante="pequeno" tono="secundario" testID="ajustes-no-asesoria">
            {TEXTO_NO_ASESORIA}
          </Texto>
        </View>

        <Pressable
          testID="ajustes-version"
          onPress={tocarVersion}
          accessibilityRole="text"
          accessibilityLabel={etiquetaAccesibilidadVersion(version)}
          style={{ minHeight: OBJETIVO_TACTIL_MIN, justifyContent: 'center' }}
        >
          <Texto
            variante="secundario"
            tono="secundario"
            alinear="center"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {lineaVersion(version)}
          </Texto>
        </Pressable>

        {__DEV__ && menuDev && control.cargarEscenario ? (
          <MenuDesarrollo cargar={control.cargarEscenario} />
        ) : null}
      </Pantalla>
    </>
  );
}

/** Si el teléfono no deja mandar avisos; se vuelve a preguntar al regresar a Ajustes o a la app. */
function useAvisosApagados(): boolean {
  const notificaciones = useNotificaciones();
  const [apagados, setApagados] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!notificaciones) return;
      let vigente = true;
      const revisar = () => {
        notificaciones
          .permiso()
          .then((p) => vigente && setApagados(p !== 'concedido'))
          .catch(() => undefined);
      };
      revisar();
      const oyente = AppState.addEventListener('change', (estado) => {
        if (estado === 'active') revisar();
      });
      return () => {
        vigente = false;
        oyente.remove();
      };
    }, [notificaciones]),
  );
  return apagados;
}

/** El renglón de una parte de Ajustes que tiene su pantalla: cómo está y a dónde lleva. */
function FilaSeccion({ clave }: { clave: ClaveSeccion }) {
  const router = useRouter();
  const s = SECCIONES[clave];
  const estado = useVista(s.estado);
  const avisosApagados = useAvisosApagados();
  return (
    <FilaAjuste
      testID={`ajustes-abrir-${clave}`}
      icono={s.icono}
      familia={s.familia}
      titulo={s.titulo}
      // Encendidos aquí pero bloqueados en el teléfono no llega ninguno: el renglón lo dice.
      valor={clave === 'avisos' && avisosApagados ? VALOR_AVISOS_APAGADOS : estado}
      pista={s.pista}
      alPresionar={() => router.push({ pathname: '/ajustes/[seccion]', params: { seccion: clave } })}
    />
  );
}

/** Encabezado de uno de los cuatro grupos de Ajustes (`02 §12`): lo de tu dinero, la app, la seguridad y la ayuda. */
function TituloGrupo({ titulo }: { titulo: string }) {
  return (
    <Texto
      variante="subtitulo"
      accessibilityRole="header"
      style={{ marginTop: espacio.m, marginBottom: -espacio.s, fontWeight: '700', letterSpacing: -0.2 }}
    >
      {titulo}
    </Texto>
  );
}

/** Solo `__DEV__`: borra la base y carga un escenario de `fixtures/escenarios` con el reloj en su `hoy`. */
function MenuDesarrollo({ cargar }: { cargar: (datos: unknown) => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <Tarjeta testID="ajustes-dev">
      <Texto variante="subtitulo">{SECCION_DEV}</Texto>
      <Texto variante="secundario" tono="secundario">
        {TEXTO_DEV}
      </Texto>
      <View style={{ gap: espacio.s }}>
        {ESCENARIOS_DEV.map((e) => (
          <Boton
            key={e.id}
            testID={`ajustes-dev-${e.id}`}
            variante="secundario"
            etiqueta={etiquetaCargarEscenario(e.id)}
            alPresionar={() => {
              cargar(e.cargar()).catch(() => setError(mensajeErrorCargarEscenario(e.id)));
            }}
          />
        ))}
      </View>
      {error ? (
        <Texto variante="secundario" tono="faltante" accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : null}
    </Tarjeta>
  );
}
