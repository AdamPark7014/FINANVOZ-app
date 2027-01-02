import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fijarVozRespuesta, obtenerVozRespuesta } from '../../servicios';
import {
  fijarAjustesVoz,
  fijarConfirmarPorVoz,
  obtenerAjustesVoz,
  obtenerConfirmarPorVoz,
  VELOCIDADES_VOZ,
  type VelocidadVoz,
} from '../../servicios/preferencias';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  espacio,
  GrupoChips,
  Icono,
  Interruptor,
  OBJETIVO_TACTIL_MIN,
  radio,
  Texto,
  useTema,
} from '../../ui';
import { cargarVoces, hayInternet } from '../../voz/catalogo';
import { AccionPildora, FilaInterruptor, Grupo } from '../../ui/componentes/Lista';
import { IndicadorVoz } from '../../voz/IndicadorVoz';
import { configurarVoz, hablar, type FinHabla, type OpcionesHabla } from '../../voz/respuesta';
import { useHablando } from '../../voz/useVozAsistente';
import {
  claveVoz,
  elegirVoz,
  faltaVozMejorada,
  opcionesVoz,
  type OpcionVoz,
  type PlataformaVoz,
  type VozSistema,
} from '../../voz/voces';
import { plataformaActual } from './plataforma';
import { MENSAJE_NO_GUARDAR } from './textos';
import {
  CARGANDO_VOCES,
  DESC_CONTESTAR_EN_VOZ,
  DESC_SEGUIR_PLATICA,
  DESC_SILENCIO_IOS,
  descVoz,
  ETIQUETA_CONTESTAR_EN_VOZ,
  ETIQUETA_SEGUIR_PLATICA,
  ETIQUETA_ENTENDIDO,
  ETIQUETA_ESCUCHAR,
  ETIQUETA_SILENCIO_IOS,
  ETIQUETA_VELOCIDAD,
  ETIQUETA_VOZ,
  ETIQUETAS_VELOCIDAD,
  etiquetaEscucharVoz,
  FRASE_MUESTRA_VOZ,
  GUIA_VOZ_MEJORADA_IOS,
  GUIA_VOZ_MEJORADA_IOS_HABLADA,
  PISTA_ELEGIR_VOZ,
  PISTA_ESCUCHAR,
  pistaContestarEnVoz,
  SECCION_VOZ,
  SIN_VOCES,
  TITULO_GUIA_MEJORADA,
} from './voz-textos';

/** Redacción de «Confirmar por voz» (`02 §14`: tuteo, sin tecnicismos ni exclamaciones; Ola 7 §4). */
export const ETIQUETA_CONFIRMAR_POR_VOZ = 'Confirmar por voz';
export const DESC_CONFIRMAR_POR_VOZ =
  'Si dictas algo y te pregunto si lo registro, te escucho unos segundos: di «sí», «no» o qué cambio, como «fue con la Nu».';

/** De dónde salen las voces y quién habla (las pruebas pasan unas falsas). */
export interface FuentesVoz {
  readonly cargarVoces: (forzar?: boolean) => Promise<readonly VozSistema[]>;
  readonly hayInternet: () => Promise<boolean>;
  readonly hablar: (texto: string, o?: OpcionesHabla) => Promise<FinHabla>;
}

const FUENTES_TELEFONO: FuentesVoz = { cargarVoces, hayInternet, hablar };

const OPCIONES_VELOCIDAD = VELOCIDADES_VOZ.map((v) => ({ valor: v, etiqueta: ETIQUETAS_VELOCIDAD[v] }));

interface Catalogo {
  readonly voces: readonly VozSistema[];
  readonly enLinea: boolean;
}

/**
 * Ajustes → Voz: "Contestarte en voz" (encendido salvo con bloqueo biométrico) y, si está encendido, cómo suena:
 * las 3 mejores voces del teléfono con «Escuchar», la velocidad y, en iPhone, si habla en silencio. Al final,
 * "Confirmar por voz" en las tarjetas «Entendí» del asistente (encendido por omisión).
 */
export function SeccionVoz({ fuentes = FUENTES_TELEFONO }: { fuentes?: FuentesVoz }) {
  const { ctx, refrescar } = useSesion();
  const { activa } = useVista(obtenerVozRespuesta);
  const { activa: confirmar } = useVista(obtenerConfirmarPorVoz);
  const ajustes = useVista(obtenerAjustesVoz);
  const [error, setError] = useState(false);
  const plataforma: PlataformaVoz = plataformaActual();

  const guardar = (fijar: () => void) => {
    try {
      fijar();
      setError(false);
      refrescar();
    } catch {
      setError(true);
    }
  };

  // La voz de toda la app suena como aquí se elige, aunque la pantalla del asistente no se haya abierto.
  useEffect(() => {
    configurarVoz({ voz: ajustes.voz, velocidad: ajustes.velocidad, enSilencio: ajustes.enSilencio });
  }, [ajustes.voz, ajustes.velocidad, ajustes.enSilencio]);

  return (
    <View testID="ajustes-voz" style={{ gap: espacio.s }}>
      <Grupo titulo={SECCION_VOZ} testIDTitulo="ajustes-voz-titulo">
        <FilaInterruptor
          testID="ajustes-voz-contestar"
          titulo={ETIQUETA_CONTESTAR_EN_VOZ}
          apoyo={DESC_CONTESTAR_EN_VOZ}
          pista={pistaContestarEnVoz()}
          valor={activa}
          alCambiar={(valor) => guardar(() => fijarVozRespuesta(ctx, valor))}
        />
        {activa ? (
          <ComoSuena
            fuentes={fuentes}
            plataforma={plataforma}
            vozGuardada={ajustes.voz}
            velocidad={ajustes.velocidad}
            enSilencio={ajustes.enSilencio}
            guiaVista={ajustes.guiaMejoradaVista}
            alElegirVoz={(voz) => guardar(() => fijarAjustesVoz(ctx, { voz }))}
            alCambiarVelocidad={(velocidad) => guardar(() => fijarAjustesVoz(ctx, { velocidad }))}
            alCambiarSilencio={(enSilencio) => guardar(() => fijarAjustesVoz(ctx, { enSilencio }))}
            alMostrarGuia={() => {
              try {
                fijarAjustesVoz(ctx, { guiaMejoradaVista: true });
              } catch {
                // Sin el aviso de privacidad aceptado no se guarda: la guía vuelve a salir la próxima vez.
              }
            }}
          />
        ) : null}
        {activa ? (
          <FilaInterruptor
            testID="ajustes-voz-seguir"
            titulo={ETIQUETA_SEGUIR_PLATICA}
            apoyo={DESC_SEGUIR_PLATICA}
            valor={ajustes.seguirPlatica}
            alCambiar={(seguirPlatica) => guardar(() => fijarAjustesVoz(ctx, { seguirPlatica }))}
          />
        ) : null}
        <FilaInterruptor
          testID="ajustes-voz-confirmar"
          titulo={ETIQUETA_CONFIRMAR_POR_VOZ}
          apoyo={DESC_CONFIRMAR_POR_VOZ}
          valor={confirmar}
          alCambiar={(valor) => guardar(() => fijarConfirmarPorVoz(ctx, valor))}
        />
      </Grupo>
      {error ? (
        <Texto
          variante="secundario"
          tono="faltante"
          testID="ajustes-voz-error"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {MENSAJE_NO_GUARDAR}
        </Texto>
      ) : null}
    </View>
  );
}

function ComoSuena({
  fuentes,
  plataforma,
  vozGuardada,
  velocidad,
  enSilencio,
  guiaVista,
  alElegirVoz,
  alCambiarVelocidad,
  alCambiarSilencio,
  alMostrarGuia,
}: {
  fuentes: FuentesVoz;
  plataforma: PlataformaVoz;
  vozGuardada: string | null;
  velocidad: VelocidadVoz;
  enSilencio: boolean;
  guiaVista: boolean;
  alElegirVoz: (voz: string) => void;
  alCambiarVelocidad: (v: VelocidadVoz) => void;
  alCambiarSilencio: (v: boolean) => void;
  alMostrarGuia: () => void;
}) {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  // Si ya se había mostrado al abrir esta pantalla, no vuelve a salir; si sale ahora, se queda hasta cerrarla.
  const [guiaVistaAntes] = useState(guiaVista);
  const [guiaCerrada, setGuiaCerrada] = useState(false);
  const [muestra, setMuestra] = useState<string | null>(null);
  const hablando = useHablando();

  useEffect(() => {
    let vivo = true;
    Promise.all([fuentes.cargarVoces(true), plataforma === 'android' ? fuentes.hayInternet() : false])
      .then(([voces, enLinea]) => {
        if (vivo) setCatalogo({ voces, enLinea });
      })
      .catch(() => {
        if (vivo) setCatalogo({ voces: [], enLinea: false });
      });
    return () => {
      vivo = false;
    };
  }, [fuentes, plataforma]);

  const condiciones = useMemo(
    () => ({ plataforma, enLinea: catalogo?.enLinea ?? false }),
    [plataforma, catalogo?.enLinea],
  );
  const opciones = useMemo(
    () => (catalogo ? opcionesVoz(catalogo.voces, condiciones) : []),
    [catalogo, condiciones],
  );
  const elegida = useMemo(() => {
    const v = catalogo ? elegirVoz(catalogo.voces, condiciones, vozGuardada) : null;
    return v ? claveVoz(v, plataforma) : null;
  }, [catalogo, condiciones, vozGuardada, plataforma]);

  // Una sola vez: en iPhone sin voz mejorada en español de México, cómo descargar «Paulina (mejorada)».
  const guia =
    catalogo !== null && !guiaVistaAntes && !guiaCerrada && faltaVozMejorada(catalogo.voces, plataforma);
  const marcarGuia = useRef(alMostrarGuia);
  useEffect(() => {
    marcarGuia.current = alMostrarGuia;
  });
  useEffect(() => {
    if (guia) marcarGuia.current();
  }, [guia]);

  const escuchar = (o: OpcionVoz) => {
    setMuestra(o.id);
    fuentes
      .hablar(FRASE_MUESTRA_VOZ, { voz: o.id, velocidad, forzar: true })
      .catch(() => 'error' as const)
      .finally(() => setMuestra((m) => (m === o.id ? null : m)));
  };

  return (
    <View
      testID="ajustes-voz-como-suena"
      style={{ gap: espacio.m, paddingHorizontal: espacio.l, paddingVertical: espacio.m }}
    >
      <View style={{ gap: espacio.xs }}>
        <Texto variante="cuerpo" accessibilityRole="header">
          {ETIQUETA_VOZ}
        </Texto>
        <Texto variante="secundario" tono="secundario">
          {descVoz()}
        </Texto>
      </View>

      {catalogo === null ? (
        <Texto variante="secundario" tono="secundario" testID="ajustes-voz-cargando">
          {CARGANDO_VOCES}
        </Texto>
      ) : opciones.length === 0 ? (
        <Texto variante="secundario" tono="secundario" testID="ajustes-voz-sin-voces">
          {SIN_VOCES}
        </Texto>
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel={ETIQUETA_VOZ}>
          {opciones.map((o, i) => (
            <FilaVoz
              key={o.id}
              indice={i}
              opcion={o}
              elegida={o.id === elegida}
              sonando={hablando && muestra === o.id}
              alElegir={() => alElegirVoz(o.id)}
              alEscuchar={() => escuchar(o)}
            />
          ))}
        </View>
      )}

      {guia ? <GuiaVozMejorada alCerrar={() => setGuiaCerrada(true)} /> : null}

      <GrupoChips
        etiqueta={ETIQUETA_VELOCIDAD}
        opciones={OPCIONES_VELOCIDAD}
        valor={velocidad}
        alCambiar={alCambiarVelocidad}
        prefijoTestID="ajustes-voz-velocidad"
      />

      {plataforma === 'ios' ? (
        <Interruptor
          testID="ajustes-voz-silencio"
          etiqueta={ETIQUETA_SILENCIO_IOS}
          descripcion={DESC_SILENCIO_IOS}
          valor={enSilencio}
          alCambiar={alCambiarSilencio}
        />
      ) : null}
    </View>
  );
}

function FilaVoz({
  indice,
  opcion,
  elegida,
  sonando,
  alElegir,
  alEscuchar,
}: {
  indice: number;
  opcion: OpcionVoz;
  elegida: boolean;
  sonando: boolean;
  alElegir: () => void;
  alEscuchar: () => void;
}) {
  const { c } = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.s,
        borderTopWidth: indice > 0 ? StyleSheet.hairlineWidth : 0,
        borderTopColor: c.borde,
      }}
    >
      <Pressable
        testID={`ajustes-voz-opcion-${indice}`}
        onPress={alElegir}
        accessibilityRole="radio"
        accessibilityLabel={`${opcion.etiqueta}, ${opcion.descripcion}`}
        accessibilityHint={PISTA_ELEGIR_VOZ}
        accessibilityState={{ selected: elegida, checked: elegida }}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: OBJETIVO_TACTIL_MIN,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.m,
          paddingVertical: espacio.m,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {/* La marca de elegida no cambia de tamaño: elegir una voz no mueve el texto ni sus renglones. */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: elegida ? 0 : 2,
            borderColor: c.bordeControl,
            backgroundColor: elegida ? c.acento : 'transparent',
          }}
        >
          {elegida ? <Icono nombre="palomita" color={c.sobreAcento} tamano={14} grosor={2.8} /> : null}
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flex: 1, gap: espacio.xxs }}
        >
          <Texto
            variante="cuerpo"
            tono={elegida ? 'acento' : 'normal'}
            style={{ fontWeight: elegida ? '600' : '500' }}
          >
            {opcion.etiqueta}
          </Texto>
          <Texto variante="secundario" tono="secundario">
            {opcion.descripcion.replace(' · ', '\n')}
          </Texto>
        </View>
      </Pressable>
      {sonando ? <IndicadorVoz activo alto={24} testID={`ajustes-voz-sonando-${indice}`} /> : null}
      <AccionPildora
        testID={`ajustes-voz-escuchar-${indice}`}
        etiqueta={ETIQUETA_ESCUCHAR}
        icono="bocina"
        etiquetaAccesible={etiquetaEscucharVoz(opcion.etiqueta)}
        pista={PISTA_ESCUCHAR}
        alPresionar={alEscuchar}
      />
    </View>
  );
}

function GuiaVozMejorada({ alCerrar }: { alCerrar: () => void }) {
  const { c } = useTema();
  return (
    <View
      testID="ajustes-voz-guia"
      style={{ gap: espacio.s, padding: espacio.l, borderRadius: radio.l, backgroundColor: c.iconoFondo }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
        <Icono nombre="destello" color={c.acentoTexto} tamano={18} grosor={1.9} />
        <Texto variante="cuerpo" accessibilityRole="header" style={{ flex: 1, fontWeight: '600' }}>
          {TITULO_GUIA_MEJORADA}
        </Texto>
      </View>
      <Texto variante="secundario" accessibilityLabel={GUIA_VOZ_MEJORADA_IOS_HABLADA}>
        {GUIA_VOZ_MEJORADA_IOS}
      </Texto>
      <Boton
        testID="ajustes-voz-guia-cerrar"
        etiqueta={ETIQUETA_ENTENDIDO}
        variante="texto"
        ancho="contenido"
        alPresionar={alCerrar}
      />
    </View>
  );
}
