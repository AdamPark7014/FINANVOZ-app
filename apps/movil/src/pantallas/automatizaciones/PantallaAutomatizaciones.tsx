import { proximasFechas, sumarDias, type DiaSemana, type Regla } from '@cartera/core';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import {
  cambiarEstadoAutomatizacion,
  crearRecordatorio,
  listarAutomatizaciones,
  mensajeError,
  type AutomatizacionVista,
  type EstadoAutomatizacion,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  CampoTexto,
  espacio,
  EstadoVacio,
  etiquetaHablada,
  Pantalla,
  Tarjeta,
  Texto,
  type NombreIcono,
} from '../../ui';
import { AccionPildora, Grupo, IconoFila } from '../../ui/componentes/Lista';
import { useNotificaciones } from '../avisos/notificaciones';
import { CuadroFecha } from '../cuentas/CuadroFecha';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../navegacion/PlacaDetalle';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { GrupoChips } from '../principal/Chip';
import { useAvisoRegistro } from '../principal/useAvisoRegistro';
import {
  AYUDA_DIA_MES,
  BAJADA,
  BTN_ABRIR_AJUSTES,
  BTN_BORRAR,
  BTN_CANCELAR,
  BTN_GUARDAR,
  BTN_NUEVO,
  BTN_PAUSAR,
  BTN_REANUDAR,
  EJEMPLO_TEXTO,
  EN_PAUSA,
  ERROR_DIA,
  ERROR_TEXTO,
  ETIQUETA_CADA,
  ETIQUETA_CUANDO,
  ETIQUETA_DIA_MES,
  ETIQUETA_DIA_SEMANA,
  ETIQUETA_TEXTO,
  mensajeBorrada,
  mensajeGuardado,
  mensajePausada,
  mensajeReanudada,
  OPCIONES_CADA,
  OPCIONES_DIA_SEMANA,
  OPCIONES_UNA_VEZ,
  SIN_PERMISO,
  textoUltima,
  TITULO,
  TITULO_NUEVO,
  TITULO_RECORDATORIOS,
  TITULO_REGLAS,
  VACIO_RECORDATORIOS,
  VACIO_REGLAS,
  type Cada,
  type UnaVez,
} from './textos';

/**
 * Automatizaciones: los recordatorios que pidió la persona y lo que se aparta solo cuando le pagan. Se pausan,
 * reanudan y borran con Deshacer. Va dentro de `ProveedorAvisos`.
 */
export function PantallaAutomatizaciones() {
  const { ctx } = useSesion();
  const todas = useVista(listarAutomatizaciones);
  const notificaciones = useNotificaciones();
  const avisar = useAvisoRegistro();
  const [creando, setCreando] = useState(false);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const recordatorios = todas.filter((a) => a.tipo === 'recordatorio');
  const reglas = todas.filter((a) => a.tipo === 'regla_ingreso');

  const cambiar = (a: AutomatizacionVista, estado: EstadoAutomatizacion) => {
    setErrorBase(null);
    try {
      const { deshacer } = cambiarEstadoAutomatizacion(ctx, a, estado);
      avisar(
        estado === 'borrada' ? mensajeBorrada : estado === 'pausada' ? mensajePausada : mensajeReanudada,
        deshacer,
      );
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  const alGuardado = async (frase: string, deshacer: string) => {
    setCreando(false);
    avisar(mensajeGuardado(frase), deshacer);
    try {
      let permiso = await notificaciones?.permiso();
      if (permiso === 'sin_preguntar') permiso = await notificaciones?.pedirPermiso();
      setSinPermiso(permiso !== 'concedido');
    } catch {
      // Sin detalle (regla 9): el recordatorio ya quedó y se ve en Inicio.
      setSinPermiso(true);
    }
  };

  const seccion = (
    titulo: string,
    items: readonly AutomatizacionVista[],
    vacio: string,
    testID: string,
    icono: NombreIcono,
  ) => (
    <SeccionAbierta titulo={titulo} testID={testID}>
      {items.length === 0 ? (
        <EstadoVacio compacto icono={icono} texto={vacio} testID={`${testID}-vacio`} />
      ) : (
        <Grupo>
          {items.map((a) => (
            <Renglon key={a.id} a={a} alCambiar={(estado) => cambiar(a, estado)} />
          ))}
        </Grupo>
      )}
    </SeccionAbierta>
  );

  return (
    <Pantalla
      testID="automatizaciones"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaDetalle titulo={TITULO} testIDTitulo="automatizaciones-titulo" bajada={BAJADA} />
      <MensajeEnLinea texto={error} error testID="automatizaciones-error" />
      {creando ? (
        <NuevoRecordatorio alGuardado={alGuardado} alCancelar={() => setCreando(false)} />
      ) : (
        <Boton
          testID="automatizaciones-nuevo"
          etiqueta={BTN_NUEVO}
          alPresionar={() => {
            setErrorBase(null);
            setSinPermiso(false);
            setCreando(true);
          }}
        />
      )}
      {sinPermiso ? (
        <Tarjeta testID="automatizaciones-sin-permiso">
          <Texto accessibilityRole="alert" accessibilityLiveRegion="polite">
            {SIN_PERMISO}
          </Texto>
          <Boton
            testID="automatizaciones-abrir-ajustes"
            etiqueta={BTN_ABRIR_AJUSTES}
            variante="secundario"
            alPresionar={() => {
              if (notificaciones?.abrirAjustesSistema) notificaciones.abrirAjustesSistema();
              else Linking.openSettings().catch(() => undefined);
            }}
          />
        </Tarjeta>
      ) : null}
      {seccion(
        TITULO_RECORDATORIOS,
        recordatorios,
        VACIO_RECORDATORIOS,
        'automatizaciones-recordatorios',
        'campana',
      )}
      {seccion(TITULO_REGLAS, reglas, VACIO_REGLAS, 'automatizaciones-reglas', 'moneda')}
    </Pantalla>
  );
}

function Renglon({
  a,
  alCambiar,
}: {
  a: AutomatizacionVista;
  alCambiar: (estado: EstadoAutomatizacion) => void;
}) {
  const ultima = a.ejecuciones[0];
  const pausada = a.estado === 'pausada';
  return (
    <View testID={`automatizacion-${a.id}`} style={{ padding: espacio.l, gap: espacio.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
        {a.proxima ? <CuadroFecha fecha={a.proxima} /> : <IconoFila icono="moneda" familia="super" />}
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="cuerpoFuerte">{a.frase}</Texto>
          {pausada ? (
            <Texto variante="secundario" tono="secundario">
              {EN_PAUSA}
            </Texto>
          ) : ultima ? (
            <Texto variante="secundario" tono="secundario">
              {textoUltima(ultima.monto, ultima.revertida)}
            </Texto>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
        <AccionPildora
          testID={`automatizacion-${a.id}-pausar`}
          icono={pausada ? 'repetir' : 'reloj'}
          etiqueta={pausada ? BTN_REANUDAR : BTN_PAUSAR}
          etiquetaAccesible={etiquetaHablada(`${pausada ? BTN_REANUDAR : BTN_PAUSAR}: ${a.frase}`)}
          alPresionar={() => alCambiar(pausada ? 'activa' : 'pausada')}
        />
        <AccionPildora
          testID={`automatizacion-${a.id}-borrar`}
          icono="basura"
          destructiva
          etiqueta={BTN_BORRAR}
          etiquetaAccesible={etiquetaHablada(`${BTN_BORRAR}: ${a.frase}`)}
          alPresionar={() => alCambiar('borrada')}
        />
      </View>
    </View>
  );
}

/** El día escrito, o `null` si no es del 1 al 31. */
function diaDe(texto: string): number | null {
  const n = /^\d{1,2}$/.test(texto.trim()) ? Number(texto) : 0;
  return n >= 1 && n <= 31 ? n : null;
}

function NuevoRecordatorio({
  alGuardado,
  alCancelar,
}: {
  alGuardado: (frase: string, deshacer: string) => void;
  alCancelar: () => void;
}) {
  const { ctx } = useSesion();
  const hoy = useVista((x) => x.reloj.hoy());
  const [texto, setTexto] = useState('');
  const [cada, setCada] = useState<Cada>('una');
  const [una, setUna] = useState<UnaVez>('1');
  const [semana, setSemana] = useState<(typeof OPCIONES_DIA_SEMANA)[number]['valor']>('1');
  const [dia, setDia] = useState('');
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const pideDia = cada === 'mes' || (cada === 'una' && una === 'dia');

  const regla = (): Regla | null => {
    if (cada === 'semana') return { tipo: 'semanal', dia_semana: Number(semana) as DiaSemana };
    if (cada === 'una' && una !== 'dia') return { tipo: 'unica', fecha: sumarDias(hoy, Number(una)) };
    const n = diaDe(dia);
    if (n === null) return null;
    const mensual: Regla = { tipo: 'mensual', dia: n };
    if (cada === 'mes') return mensual;
    // «Otro día»: la próxima vez que cae ese día, desde mañana.
    const [fecha] = proximasFechas(mensual, sumarDias(hoy, 1), 1);
    return fecha ? { tipo: 'unica', fecha } : null;
  };

  const guardar = () => {
    if (texto.trim() === '') return setError(ERROR_TEXTO);
    const r = regla();
    if (!r) return setError(ERROR_DIA);
    try {
      const { recordatorio, deshacer } = crearRecordatorio(ctx, { texto, regla: r });
      alGuardado(`${recordatorio.cuando}, te recuerdo: ${recordatorio.texto}.`, deshacer);
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  return (
    <Tarjeta testID="recordatorio-nuevo">
      <Texto variante="subtitulo" accessibilityRole="header">
        {TITULO_NUEVO}
      </Texto>
      <CampoTexto
        testID="recordatorio-texto"
        etiqueta={ETIQUETA_TEXTO}
        ejemplo={EJEMPLO_TEXTO}
        valor={texto}
        alCambiar={setTexto}
        nativo={{ maxLength: 120 }}
        autoFocus
      />
      <Pregunta texto={ETIQUETA_CADA}>
        <GrupoChips
          opciones={OPCIONES_CADA}
          valor={cada}
          alCambiar={setCada}
          prefijoTestID="recordatorio-cada"
          etiqueta={ETIQUETA_CADA}
        />
      </Pregunta>
      {cada === 'una' ? (
        <Pregunta texto={ETIQUETA_CUANDO}>
          <GrupoChips
            opciones={OPCIONES_UNA_VEZ}
            valor={una}
            alCambiar={setUna}
            prefijoTestID="recordatorio-una"
            etiqueta={ETIQUETA_CUANDO}
          />
        </Pregunta>
      ) : null}
      {cada === 'semana' ? (
        <Pregunta texto={ETIQUETA_DIA_SEMANA}>
          <GrupoChips
            opciones={OPCIONES_DIA_SEMANA}
            valor={semana}
            alCambiar={setSemana}
            prefijoTestID="recordatorio-semana"
            etiqueta={ETIQUETA_DIA_SEMANA}
          />
        </Pregunta>
      ) : null}
      {pideDia ? (
        <CampoTexto
          testID="recordatorio-dia"
          etiqueta={ETIQUETA_DIA_MES}
          ejemplo="5"
          ayuda={AYUDA_DIA_MES}
          valor={dia}
          alCambiar={setDia}
          teclado="number-pad"
          nativo={{ maxLength: 2 }}
        />
      ) : null}
      <MensajeEnLinea texto={error} error testID="recordatorio-error" />
      <Boton testID="recordatorio-guardar" etiqueta={BTN_GUARDAR} alPresionar={guardar} />
      <Boton
        testID="recordatorio-cancelar"
        etiqueta={BTN_CANCELAR}
        variante="texto"
        alPresionar={alCancelar}
      />
    </Tarjeta>
  );
}

function Pregunta({ texto, children }: { texto: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: espacio.s }}>
      <Texto variante="etiqueta" importantForAccessibility="no" accessibilityElementsHidden>
        {texto}
      </Texto>
      {children}
    </View>
  );
}
