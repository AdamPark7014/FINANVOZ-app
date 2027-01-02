import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import {
  ConsultaMeAlcanza,
  deshacer,
  loCompre,
  meAlcanza,
  obtenerPreferenciasAvisos,
  type Contexto,
  type OpcionesBloques,
  type VistaEscenarioMeAlcanza,
  type VistaMeAlcanza,
} from '../../servicios';
import { useAnalitica } from '../../sesion/ProveedorAnalitica';
import { TEXTO_NO_ASESORIA } from '../privacidad/legales';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  Barra,
  Boton,
  CampoMonto,
  CampoTexto,
  espacio,
  FUENTE,
  heroeDia,
  Icono,
  Medalla,
  oro,
  Pantalla,
  radio,
  Tarjeta,
  Texto,
  useTema,
} from '../../ui';
import { useNotificaciones } from '../avisos/notificaciones';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../navegacion/PlacaDetalle';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { MensajeError } from '../onboarding/componentes';
import { leerEntero } from '../onboarding/ingreso';
import { GrupoChips, OCULTAR_ETIQUETA_VISIBLE } from '../principal/Chip';
import { useMostrarAviso } from '../principal/ProveedorAvisos';
import { mensajeError } from '../principal/textos';
import { mensajeCompraMsi } from '../tarjetas/textos';
import { avisoRecordatorio } from './recordatorio';
import {
  APOYO_OPCIONES,
  BAJADA,
  TITULO_OPCIONES,
  ACCESIBILIDAD_CERRAR,
  ACCESIBILIDAD_LISTO,
  AYUDA_DATOS_INSUFICIENTES,
  anuncioDatosInsuficientes,
  anuncioResultadoOk,
  etiquetaEscenarioAccesible,
  etiquetaVacioDatosInsuficientes,
  BTN_CALCULAR,
  BTN_CAMBIAR_DATOS,
  BTN_CANCELAR,
  BTN_CERRAR,
  BTN_COMO_LO_CALCULE,
  BTN_DESHACER,
  BTN_HACER_OTRA_CUENTA,
  BTN_INTENTAR_DE_NUEVO,
  BTN_LISTO,
  BTN_LO_COMPRE,
  BTN_OCULTAR_COMO_LO_CALCULE,
  BTN_VER_MOVIMIENTOS,
  EJEMPLO_DESCRIPCION,
  ERROR_CALCULO,
  ERROR_MESES,
  ERROR_PRECIO,
  ERROR_RECORDATORIO,
  ETIQUETA_DESCRIPCION,
  ETIQUETA_MESES_MANUAL,
  ETIQUETA_MSI_OTRO,
  ETIQUETA_MSI_TU_DIME,
  ETIQUETA_OPCION_MENOS_RIESGOSA,
  ETIQUETA_OPCION_RECOMENDADA,
  ETIQUETA_PRECIO,
  ETIQUETA_CALCULANDO,
  ETIQUETA_PROGRESO,
  MENSAJE_AVISO_RECORDATORIO,
  MENSAJE_CANCELADO,
  MENSAJE_PERMISO_AVISOS,
  MENSAJE_SIN_AVISOS,
  PISTA_CALCULAR,
  PISTA_CAMBIAR_DATOS_ME_ALCANZA,
  PISTA_CANCELAR,
  PISTA_HACER_OTRA_CUENTA,
  PISTA_LISTO,
  PISTA_MOSTRAR_COMO_LO_CALCULE,
  PISTA_OCULTAR_COMO_LO_CALCULE,
  PISTA_RECUERDAMELO,
  PISTA_REINTENTAR_ME_ALCANZA,
  PISTA_VER_MOVIMIENTOS,
  pistaLoCompre,
  PREGUNTA_MSI,
  TEXTO_CALCULANDO,
  TEXTO_PARCIAL_HORIZONTE,
  TEXTO_RECORDATORIO_PROGRAMADO,
  TEXTO_YA_LO_REGISTRE,
  TITULO,
  etiquetaChipMeses,
} from './textos';

/** El cálculo (por omisión `meAlcanza` de servicios); inyectable para pruebas con el resultado de un vector. */
export type CalcularMeAlcanza = (
  ctx: Contexto,
  consulta: ConsultaMeAlcanza,
  opciones: OpcionesBloques,
) => Promise<VistaMeAlcanza>;

type Estado =
  | { readonly tipo: 'formulario'; readonly aviso: string | null }
  | { readonly tipo: 'calculando'; readonly consulta: ConsultaMeAlcanza; readonly progresoBp: number }
  | { readonly tipo: 'listo'; readonly vista: VistaMeAlcanza }
  | { readonly tipo: 'error'; readonly consulta: ConsultaMeAlcanza };

const MESES = ['3', '6', '9', '12', '18', '24'] as const;
type OpcionMeses = 'sin' | (typeof MESES)[number] | 'otro';

/** Anuncia el resultado o el fallo cuando TalkBack está activo (`02 §19`). */
function useAnunciarEstado(estado: Estado) {
  useEffect(() => {
    let anuncio: string | null = null;
    if (estado.tipo === 'listo') {
      if (estado.vista.estado === 'ok') {
        anuncio = anuncioResultadoOk(estado.vista.titulo, estado.vista.frase, estado.vista.etiqueta ?? null);
      } else if (estado.vista.estado === 'datos_insuficientes') {
        anuncio = anuncioDatosInsuficientes(estado.vista.titulo, estado.vista.mensaje);
      }
    } else if (estado.tipo === 'error') {
      anuncio = ERROR_CALCULO;
    }
    if (!anuncio) return;
    let vigente = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((lector) => {
        if (!vigente || lector !== true) return;
        AccessibilityInfo.announceForAccessibility(anuncio);
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [estado]);
}

/**
 * "¿Me alcanza?" (RF-SIM-01, `02 §9`): formulario (precio, qué es y meses), cálculo por bloques con progreso y
 * "Cancelar", y el resultado de servicios tal cual: escenarios con su porcentaje, la recomendación, notas,
 * "Cómo lo calculé", "Lo compré" por opción (con "Deshacer") y "Recuérdamelo" como aviso local. Aquí no se
 * calcula ninguna cifra.
 */
export function PantallaMeAlcanza({
  consultaInicial,
  alCerrar,
  mostrarCerrar = true,
  alVerMovimientos,
  calcular = meAlcanza,
  bloques,
}: {
  /** La consulta dicha ("¿me alcanza para unos tenis de 1,500?"): se calcula al abrir. */
  consultaInicial?: ConsultaMeAlcanza;
  alCerrar: () => void;
  /** Si es false, la ruta usa la barra nativa (`PLAN-UX` 3.3); alCerrar sigue para Listo/confirm. */
  mostrarCerrar?: boolean;
  /** "Cómo lo calculé" → los movimientos que usé. */
  alVerMovimientos?: () => void;
  calcular?: CalcularMeAlcanza;
  /** Opciones del cálculo por bloques (pruebas: `ceder`, `tamanoBloque`). */
  bloques?: Omit<OpcionesBloques, 'senal' | 'alProgreso'>;
}) {
  const { ctx } = useSesion();
  const registrarEvento = useAnalitica();
  const [estado, setEstado] = useState<Estado>(
    consultaInicial
      ? { tipo: 'calculando', consulta: consultaInicial, progresoBp: 0 }
      : { tipo: 'formulario', aviso: null },
  );
  const [precio, setPrecio] = useState<number | null>(consultaInicial?.precio ?? null);
  const [descripcion, setDescripcion] = useState(consultaInicial?.descripcion ?? '');
  const [meses, setMeses] = useState<OpcionMeses>(() => {
    const m = consultaInicial?.meses;
    if (m === undefined) return 'sin';
    return (MESES as readonly string[]).includes(String(m)) ? (String(m) as OpcionMeses) : 'otro';
  });
  const [mesesOtro, setMesesOtro] = useState(
    consultaInicial?.meses !== undefined &&
      !(MESES as readonly string[]).includes(String(consultaInicial.meses))
      ? String(consultaInicial.meses)
      : '',
  );
  const [error, setError] = useState<string | null>(null);
  const senal = useRef<{ aborted: boolean } | null>(null);

  useAnunciarEstado(estado);

  /** Corre el cálculo fuera del render (después de pintar "calculando") y cancela el anterior. */
  const lanzar = useCallback(
    (consulta: ConsultaMeAlcanza) => {
      if (senal.current) senal.current.aborted = true;
      const actual = { aborted: false };
      senal.current = actual;
      Promise.resolve()
        .then(() =>
          calcular(ctx, consulta, {
            ...bloques,
            senal: actual,
            alProgreso: (hechas, total) => {
              if (actual.aborted) return;
              setEstado({
                tipo: 'calculando',
                consulta,
                progresoBp: total > 0 ? Math.floor((hechas * 10000) / total) : 0,
              });
            },
          }),
        )
        .then((vista) => {
          if (actual.aborted) return;
          setEstado({ tipo: 'listo', vista });
          // Cuántos escenarios y el tipo recomendado; nunca el precio ni la descripción (`03 §8`).
          if (vista.estado === 'ok') {
            registrarEvento({
              nombre: 'simulacion_vista',
              propiedades: {
                escenarios: vista.escenarios.length,
                recomendado_tipo: vista.recomendado.tipo,
              },
            });
          }
        })
        .catch(() => {
          // Cancelado (la pantalla ya cambió) o fallido: sin detalle en logs (regla 9).
          if (!actual.aborted) setEstado({ tipo: 'error', consulta });
        });
    },
    [ctx, calcular, bloques, registrarEvento],
  );

  const iniciar = (consulta: ConsultaMeAlcanza) => {
    setEstado({ tipo: 'calculando', consulta, progresoBp: 0 });
    lanzar(consulta);
  };

  // La consulta dicha se calcula al abrir; al salir, el cálculo en curso se cancela.
  useEffect(() => {
    if (consultaInicial) lanzar(consultaInicial);
    return () => {
      if (senal.current) senal.current.aborted = true;
    };
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancelar = () => {
    if (senal.current) senal.current.aborted = true;
    setEstado({ tipo: 'formulario', aviso: MENSAJE_CANCELADO });
  };

  const enviar = () => {
    setError(null);
    const n = meses === 'sin' ? undefined : meses === 'otro' ? leerEntero(mesesOtro, 2, 48) : Number(meses);
    if (n === null) return setError(ERROR_MESES);
    const r = ConsultaMeAlcanza.safeParse({
      precio: precio ?? 0,
      ...(descripcion.trim() !== '' ? { descripcion: descripcion.trim() } : {}),
      ...(n !== undefined ? { meses: n } : {}),
    });
    if (!r.success || precio === null || precio <= 0) return setError(ERROR_PRECIO);
    iniciar(r.data);
  };

  return (
    <Pantalla testID="pantalla-me-alcanza" contenidoStyle={CONTENIDO_CON_PLACA}>
      <PlacaDetalle
        titulo={TITULO}
        testIDTitulo="me-alcanza-encabezado"
        bajada={estado.tipo === 'listo' ? null : BAJADA}
      >
        {estado.tipo === 'listo' && estado.vista.estado === 'ok' ? <Respuesta vista={estado.vista} /> : null}
        {estado.tipo === 'formulario' ? (
          <CampoMonto
            enPlaca
            etiqueta={ETIQUETA_PRECIO}
            valorInicial={precio}
            alCambiar={setPrecio}
            testID="me-alcanza-precio"
          />
        ) : null}
      </PlacaDetalle>
      {mostrarCerrar ? (
        <Boton
          etiqueta={BTN_CERRAR}
          variante="texto"
          ancho="contenido"
          alPresionar={alCerrar}
          etiquetaAccesible={ACCESIBILIDAD_CERRAR}
          testID="boton-cerrar-me-alcanza"
        />
      ) : null}

      {estado.tipo === 'formulario' ? (
        <View style={{ gap: espacio.l }} testID="me-alcanza-formulario">
          {estado.aviso ? (
            <Texto
              variante="secundario"
              tono="secundario"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              testID="me-alcanza-aviso"
            >
              {estado.aviso}
            </Texto>
          ) : null}
          <CampoTexto
            etiqueta={ETIQUETA_DESCRIPCION}
            valor={descripcion}
            alCambiar={setDescripcion}
            ejemplo={EJEMPLO_DESCRIPCION}
            testID="me-alcanza-descripcion"
          />
          <Texto variante="cuerpo" {...OCULTAR_ETIQUETA_VISIBLE}>
            {PREGUNTA_MSI}
          </Texto>
          <GrupoChips<OpcionMeses>
            opciones={[
              { valor: 'sin', etiqueta: ETIQUETA_MSI_TU_DIME },
              ...MESES.map((m) => ({ valor: m, etiqueta: etiquetaChipMeses(m) })),
              { valor: 'otro', etiqueta: ETIQUETA_MSI_OTRO },
            ]}
            valor={meses}
            alCambiar={setMeses}
            prefijoTestID="me-alcanza-meses"
            etiqueta={PREGUNTA_MSI}
          />
          {meses === 'otro' ? (
            <CampoTexto
              etiqueta={ETIQUETA_MESES_MANUAL}
              valor={mesesOtro}
              alCambiar={setMesesOtro}
              teclado="number-pad"
              testID="me-alcanza-meses-otro"
            />
          ) : null}
          <MensajeError texto={error} />
          <Boton
            etiqueta={BTN_CALCULAR}
            alPresionar={enviar}
            pista={PISTA_CALCULAR}
            testID="boton-calcular-me-alcanza"
          />
        </View>
      ) : null}

      {estado.tipo === 'calculando' ? (
        <View style={{ gap: espacio.m }} testID="me-alcanza-calculando">
          <View
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={ETIQUETA_CALCULANDO}
            testID="me-alcanza-calculando-aviso"
          >
            <Texto variante="cuerpo" {...OCULTAR_ETIQUETA_VISIBLE}>
              {TEXTO_CALCULANDO}
            </Texto>
          </View>
          <Barra
            llenoBp={estado.progresoBp}
            etiquetaAccesible={ETIQUETA_PROGRESO}
            testID="me-alcanza-progreso"
          />
          <Boton
            etiqueta={BTN_CANCELAR}
            variante="secundario"
            alPresionar={cancelar}
            pista={PISTA_CANCELAR}
            testID="boton-cancelar-me-alcanza"
          />
        </View>
      ) : null}

      {estado.tipo === 'error' ? (
        <View style={{ gap: espacio.m }} testID="me-alcanza-fallo">
          <Texto
            variante="cuerpo"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            testID="me-alcanza-error-calculo"
          >
            {ERROR_CALCULO}
          </Texto>
          <Boton
            etiqueta={BTN_INTENTAR_DE_NUEVO}
            alPresionar={() => iniciar(estado.consulta)}
            pista={PISTA_REINTENTAR_ME_ALCANZA}
            testID="boton-reintentar-me-alcanza"
          />
          <Boton
            etiqueta={BTN_CAMBIAR_DATOS}
            variante="texto"
            alPresionar={() => setEstado({ tipo: 'formulario', aviso: null })}
            pista={PISTA_CAMBIAR_DATOS_ME_ALCANZA}
            testID="boton-cambiar-datos-me-alcanza"
          />
        </View>
      ) : null}

      {estado.tipo === 'listo' && estado.vista.estado === 'datos_insuficientes' ? (
        <View style={{ gap: espacio.l, paddingTop: espacio.l }} testID="me-alcanza-datos-insuficientes">
          <View
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={anuncioDatosInsuficientes(estado.vista.titulo, estado.vista.mensaje)}
            testID="me-alcanza-anuncio-vacio"
            style={{ gap: espacio.s, alignItems: 'center' }}
          >
            <Medalla icono="calendario" />
            <Texto
              variante="subtitulo"
              alinear="center"
              accessibilityRole="header"
              importantForAccessibility="no"
              testID="me-alcanza-titulo-vacio"
            >
              {estado.vista.titulo}
            </Texto>
            <Texto
              variante="cuerpo"
              alinear="center"
              testID="me-alcanza-mensaje"
              accessibilityRole="alert"
              importantForAccessibility="no"
            >
              {estado.vista.mensaje}
            </Texto>
          </View>
          <Texto
            variante="secundario"
            tono="secundario"
            alinear="center"
            testID="me-alcanza-datos-ayuda"
            accessibilityLabel={etiquetaVacioDatosInsuficientes()}
          >
            {AYUDA_DATOS_INSUFICIENTES}
          </Texto>
          <Boton
            etiqueta={BTN_LISTO}
            variante="secundario"
            alPresionar={alCerrar}
            etiquetaAccesible={ACCESIBILIDAD_LISTO}
            pista={PISTA_LISTO}
            testID="boton-listo-datos-insuficientes"
          />
        </View>
      ) : null}

      {estado.tipo === 'listo' && estado.vista.estado === 'ok' ? (
        <Resultado
          vista={estado.vista}
          {...(alVerMovimientos ? { alVerMovimientos } : {})}
          alOtraCuenta={() => setEstado({ tipo: 'formulario', aviso: null })}
        />
      ) : null}
      <View style={{ height: espacio.xxxl }} />
    </Pantalla>
  );
}

/** El sello de la respuesta: palomita si alcanza, alerta si va justo o no. La frase ya lo dice; el color solo acompaña. */
function SelloRespuesta({ nivel }: { nivel: Extract<VistaMeAlcanza, { estado: 'ok' }>['nivel'] }) {
  const h = heroeDia[useTema().esquema];
  const color = nivel === 'puedes' ? h.entra : nivel === 'ajustado' ? oro.sobreOscuro : h.faltante;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 52,
        height: 52,
        borderRadius: 26,
        marginBottom: espacio.xs,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color,
      }}
    >
      <Icono
        nombre={nivel === 'puedes' ? 'palomita' : nivel === 'ajustado' ? 'alerta' : 'cerrar'}
        color={h.fondo}
        tamano={26}
        grosor={2.4}
      />
    </View>
  );
}

/** La respuesta, en la placa: qué quieres comprar y qué conviene. */
function Respuesta({ vista }: { vista: Extract<VistaMeAlcanza, { estado: 'ok' }> }) {
  const h = heroeDia[useTema().esquema];
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={anuncioResultadoOk(vista.titulo, vista.frase, vista.etiqueta ?? null)}
      testID="me-alcanza-anuncio"
      style={{ gap: espacio.s }}
    >
      <SelloRespuesta nivel={vista.nivel} />
      <Text
        testID="me-alcanza-titulo"
        importantForAccessibility="no"
        style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 24, color: h.textoSecundario }}
      >
        {vista.titulo}
      </Text>
      <Text
        testID="me-alcanza-frase"
        importantForAccessibility="no"
        style={{
          fontFamily: FUENTE,
          fontSize: 26,
          lineHeight: 34,
          fontWeight: '500',
          letterSpacing: -0.6,
          color: h.texto,
        }}
      >
        {vista.frase}
      </Text>
      {vista.etiqueta ? (
        <Text
          testID="me-alcanza-etiqueta"
          importantForAccessibility="no"
          style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: oro.sobreOscuro }}
        >
          {vista.etiqueta}
        </Text>
      ) : null}
    </View>
  );
}

function Resultado({
  vista,
  alVerMovimientos,
  alOtraCuenta,
}: {
  vista: Extract<VistaMeAlcanza, { estado: 'ok' }>;
  alVerMovimientos?: () => void;
  alOtraCuenta: () => void;
}) {
  const { ctx, refrescar } = useSesion();
  const mostrar = useMostrarAviso();
  const notificaciones = useNotificaciones();
  const [verCalculo, setVerCalculo] = useState(false);
  const [comprado, setComprado] = useState<string | null>(null);
  const [recordado, setRecordado] = useState(false);
  const [mensajeRecordatorio, setMensajeRecordatorio] = useState<string | null>(null);

  const comprar = (e: VistaEscenarioMeAlcanza) => {
    if (e.escenario.tipo === 'base') return;
    try {
      const r = loCompre(ctx, {
        escenario: e.escenario,
        ...(vista.consulta.descripcion ? { descripcion: vista.consulta.descripcion } : {}),
      });
      setComprado(e.clave);
      refrescar();
      mostrar({
        mensaje: r.tipo === 'msi' ? mensajeCompraMsi(r.compra) : `Registré: ${vista.titulo} · por asignar`,
        accion: {
          etiqueta: BTN_DESHACER,
          alPresionar: () => {
            deshacer(ctx, r.deshacer);
            setComprado(null);
            refrescar();
          },
        },
      });
    } catch (e) {
      mostrar({ mensaje: mensajeError(e) });
    }
  };

  const recordar = async () => {
    const rec = vista.recordatorio;
    if (!rec) return;
    setMensajeRecordatorio(null);
    if (!notificaciones) return setMensajeRecordatorio(MENSAJE_SIN_AVISOS);
    try {
      let permiso = await notificaciones.permiso();
      if (permiso === 'sin_preguntar') permiso = await notificaciones.pedirPermiso();
      if (permiso !== 'concedido') return setMensajeRecordatorio(MENSAJE_PERMISO_AVISOS);
      await notificaciones.puerto.programar(
        avisoRecordatorio(rec.fecha, vista.consulta.descripcion, obtenerPreferenciasAvisos(ctx)),
      );
      setRecordado(true);
      mostrar({ mensaje: MENSAJE_AVISO_RECORDATORIO });
    } catch {
      setMensajeRecordatorio(ERROR_RECORDATORIO);
    }
  };

  return (
    <View style={{ gap: espacio.l }} testID="me-alcanza-resultado">
      <SeccionAbierta titulo={TITULO_OPCIONES} testID="me-alcanza-opciones">
        <Texto variante="secundario" tono="secundario" style={{ marginBottom: espacio.m }}>
          {APOYO_OPCIONES}
        </Texto>
        <View style={{ gap: espacio.l }}>
          {vista.escenarios.map((e, i) => (
            <FilaEscenario
              key={e.clave}
              e={e}
              separada={i > 0 && !e.recomendado && vista.escenarios[i - 1]?.recomendado !== true}
              comprado={comprado}
              alcanza={vista.nivel !== 'no_alcanza'}
              alComprar={() => comprar(e)}
            />
          ))}
        </View>
      </SeccionAbierta>

      {vista.notas.map((n) => (
        <Texto key={n.tipo} variante="secundario" tono="secundario" testID={`nota-${n.tipo}`}>
          {n.texto}
        </Texto>
      ))}
      {/* Texto fijo de `08 §1`. */}
      <Texto variante="secundario" tono="secundario" testID="me-alcanza-no-asesoria">
        {TEXTO_NO_ASESORIA}
      </Texto>

      <Boton
        etiqueta={verCalculo ? BTN_OCULTAR_COMO_LO_CALCULE : BTN_COMO_LO_CALCULE}
        variante="texto"
        ancho="contenido"
        alPresionar={() => setVerCalculo((v) => !v)}
        pista={verCalculo ? PISTA_OCULTAR_COMO_LO_CALCULE : PISTA_MOSTRAR_COMO_LO_CALCULE}
        testID="boton-como-lo-calcule"
      />
      {verCalculo ? (
        <Tarjeta testID="como-lo-calcule">
          {vista.comoLoCalcule.lineas.map((l, i) => (
            <Texto key={i} variante="secundario">
              {l}
            </Texto>
          ))}
          {alVerMovimientos ? (
            <Boton
              etiqueta={BTN_VER_MOVIMIENTOS}
              variante="texto"
              ancho="contenido"
              alPresionar={alVerMovimientos}
              pista={PISTA_VER_MOVIMIENTOS}
              testID="boton-ver-movimientos-calculo"
            />
          ) : null}
        </Tarjeta>
      ) : null}

      {vista.recordatorio && !recordado ? (
        <Boton
          etiqueta={vista.recordatorio.texto}
          variante="secundario"
          alPresionar={() => void recordar()}
          pista={PISTA_RECUERDAMELO}
          testID="boton-recuerdamelo"
        />
      ) : null}
      {recordado ? (
        <Texto
          variante="secundario"
          tono="secundario"
          testID="recordatorio-programado"
          accessibilityLiveRegion="polite"
        >
          {TEXTO_RECORDATORIO_PROGRAMADO}
        </Texto>
      ) : null}
      {mensajeRecordatorio ? (
        <Texto
          variante="secundario"
          tono="secundario"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          testID="recordatorio-mensaje"
        >
          {mensajeRecordatorio}
        </Texto>
      ) : null}
      <Boton
        etiqueta={BTN_HACER_OTRA_CUENTA}
        variante="texto"
        ancho="contenido"
        alPresionar={alOtraCuenta}
        pista={PISTA_HACER_OTRA_CUENTA}
        testID="boton-otra-cuenta"
      />
    </View>
  );
}

function FilaEscenario({
  e,
  separada,
  comprado,
  alcanza,
  alComprar,
}: {
  e: VistaEscenarioMeAlcanza;
  /** Con línea arriba; la recomendada ya se separa sola. */
  separada: boolean;
  comprado: string | null;
  /** Si ninguna opción alcanza, la menos riesgosa no se pinta de verde ni lleva palomita. */
  alcanza: boolean;
  alComprar: () => void;
}) {
  const { c } = useTema();
  return (
    <View
      testID={`escenario-${e.tipo}`}
      style={[
        { gap: espacio.s },
        e.recomendado
          ? {
              backgroundColor: alcanza ? c.iconoFondo : c.superficieAlterna,
              borderRadius: radio.l,
              padding: espacio.l,
            }
          : separada
            ? {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.borde,
                paddingTop: espacio.l,
              }
            : null,
      ]}
    >
      {e.recomendado ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.xs }}>
          <Icono
            nombre={alcanza ? 'palomita' : 'escudo'}
            color={alcanza ? c.acentoTexto : c.textoSecundario}
            tamano={16}
            grosor={2.2}
          />
          <Texto
            variante="etiqueta"
            tono={alcanza ? 'acento' : 'secundario'}
            testID={`recomendado-${e.tipo}`}
            importantForAccessibility="no"
          >
            {alcanza ? ETIQUETA_OPCION_RECOMENDADA : ETIQUETA_OPCION_MENOS_RIESGOSA}
          </Texto>
        </View>
      ) : null}
      <View
        accessible
        accessibilityLabel={etiquetaEscenarioAccesible({
          etiqueta: e.etiqueta,
          porcentaje: e.porcentaje,
          recomendado: e.recomendado,
          ...(e.detalle ? { detalle: e.detalle } : {}),
          ...(e.parcial ? { parcial: true } : {}),
        })}
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: espacio.s,
        }}
      >
        <Texto
          variante="cuerpoFuerte"
          style={{ flex: 1 }}
          testID={`etiqueta-${e.tipo}`}
          importantForAccessibility="no"
        >
          {e.etiqueta}
        </Texto>
        <Texto
          variante="subtitulo"
          testID={`porcentaje-${e.tipo}`}
          importantForAccessibility="no"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {e.porcentaje}
        </Texto>
      </View>
      {/* La cifra ya se dijo arriba; la barra solo la dibuja. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Barra
          llenoBp={Math.round(e.probabilidad * 10000)}
          alto={6}
          etiquetaAccesible={e.porcentaje}
          colores={{
            riel: e.recomendado ? c.superficie : c.superficieAlterna,
            lleno: e.recomendado && alcanza ? c.acento : c.bordeControl,
            marca: c.borde,
          }}
        />
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: espacio.m,
        }}
      >
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: espacio.xs }}>
          {e.detalle ? (
            <Texto variante="secundario" tono="secundario" importantForAccessibility="no">
              {e.detalle}
            </Texto>
          ) : null}
          {e.parcial ? (
            <Texto variante="secundario" tono="secundario" importantForAccessibility="no">
              {TEXTO_PARCIAL_HORIZONTE}
            </Texto>
          ) : null}
        </View>
        {e.tipo !== 'base' ? (
          comprado === e.clave ? (
            <Texto
              variante="secundario"
              tono="acento"
              testID={`comprado-${e.tipo}`}
              accessibilityRole="text"
              accessibilityLiveRegion="polite"
              accessibilityLabel={TEXTO_YA_LO_REGISTRE}
            >
              {TEXTO_YA_LO_REGISTRE}
            </Texto>
          ) : comprado === null ? (
            <Boton
              etiqueta={BTN_LO_COMPRE}
              variante="secundario"
              ancho="contenido"
              pista={pistaLoCompre(e.etiqueta)}
              alPresionar={alComprar}
              testID={`lo-compre-${e.tipo}`}
            />
          ) : null
        ) : null}
      </View>
    </View>
  );
}
