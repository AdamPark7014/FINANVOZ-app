import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import {
  anularMovimiento,
  descartarPorInterpretar,
  enQueSeFue,
  etiquetaDiaMes,
  historialMovimiento,
  listarMovimientos,
  listarParteMovimientos,
  listarPorInterpretar,
  listarTarjetas,
  marcarExtraordinaria,
  mensajeError,
  pasarAMeses,
  type FiltroMovimientos,
  type MovimientoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  FUENTE,
  Boton,
  CampoTexto,
  Cifra,
  coloresCategoria,
  espacio,
  etiquetaHablada,
  cifraEnPalabras,
  formatearCentavos,
  Icono,
  margenPantalla,
  Mosaico,
  Pantalla,
  radio,
  Tarjeta,
  Texto,
  useTema,
} from '../../ui';
import { AccionPildora, DatoFila, Fila as FilaLista, Grupo } from '../../ui/componentes/Lista';
import { animarDisposicion } from '../../ui/transicion';
import { PorRevisarCapturas } from '../captura/PorRevisarCapturas';
import { leerEntero } from '../onboarding/ingreso';
import { capitalizar } from '../onboarding/pagos-fijos';
import { mensajeCompraMsi } from '../tarjetas/textos';
import { PlacaAnalisis } from '../analisis/PlacaAnalisis';
import { APOYO_FILA as APOYO_IMPORTAR, TITULO as TITULO_IMPORTAR } from '../importar/textos';
import { CamaraTicket } from '../movimiento/CamaraTicket';
import { DatosAgregados } from '../movimiento/DatosAgregados';
import { FormularioNota } from '../movimiento/FormularioNota';
import { RepartirGasto } from '../movimiento/RepartirGasto';
import { BTN_FOTO, BTN_NOTA, BTN_REPARTIR } from '../movimiento/textos';
import { APOYO_ANALISIS as APOYO_REPORTE, TITULO_FILA as TITULO_REPORTE } from '../reporte/textos';
import { GrupoChips, OCULTAR_ETIQUETA_VISIBLE } from './Chip';
import { EnQueSeFue } from './EnQueSeFue';
import { EstadoVacio } from './EstadoVacio';
import { esCorregible, FormularioMovimiento } from './FormularioMovimiento';
import { useAnuncio, useMostrarAviso } from './ProveedorAvisos';
import { mostrarDespuesDeCerrar, useAvisoRegistro } from './useAvisoRegistro';
import {
  BTN_BORRAR_MOVIMIENTO,
  CHIPS_MOVIMIENTOS,
  ETIQUETA_CHIP_MOVIMIENTOS,
  ETIQUETA_FILTRAR_MOVIMIENTOS,
  FILTRO_DE_CHIP,
  type ChipMovimientos,
  BTN_CERRAR_DETALLE,
  BTN_CONFIRMAR_BORRAR_MOVIMIENTO,
  BTN_CORREGIR_MOVIMIENTO,
  BTN_REGISTRAR_PRIMER_MOVIMIENTO,
  ETIQUETA_CERRAR_DETALLE,
  PISTA_CORREGIR_MOVIMIENTO,
  PISTA_VACIO_MOVIMIENTOS,
  NOMBRE_ORIGEN,
  nombreTipoLibro,
  resumenMovimiento,
  PREGUNTA_PASAR_A_MESES,
  etiquetaEncabezadoDiaConTotales,
  resumenDiaMovimientos,
  etiquetaFiltroMovimientosActivo,
  etiquetaIntroPorRevisar,
  etiquetaVacioMovimientos,
  TEXTO_MOVIMIENTOS_FILTRO_ACTIVO,
  TEXTO_MOVIMIENTOS_FILTRO_VACIO,
  TEXTO_MOVIMIENTOS_VACIO,
  TEXTO_POR_REVISAR,
  EJEMPLO_BUSCAR_MOVIMIENTOS,
  ETIQUETA_BUSCAR_MOVIMIENTOS,
  TEXTO_BUSQUEDA_VACIA,
  etiquetaDiaLista,
  etiquetaPorRevisarResumen,
  PISTA_ABRIR_POR_REVISAR,
  PISTA_CERRAR_POR_REVISAR,
  textoPorRevisarResumen,
  totalDiaVisible,
  TITULO_POR_REVISAR,
  MENSAJE_ANULADO_MOVIMIENTO,
  PISTA_ANULAR_MOVIMIENTO,
  PISTA_CONFIRMAR_ANULAR_MOVIMIENTO,
  PISTA_DESCARTAR_FRASE,
  PISTA_MOSTRAR_DETALLE_MOVIMIENTO,
  PISTA_OCULTAR_DETALLE_MOVIMIENTO,
  PISTA_REGISTRAR_MOVIMIENTO,
  PISTA_REVISAR_FRASE,
  PISTA_VER_TODOS_MOVIMIENTOS,
  TEXTO_CONFIRMAR_ANULAR_MOVIMIENTO,
  etiquetaConfirmarAnularMovimiento,
} from './textos';

const INSIGNIA: Record<MovimientoVista['insignias'][number], string> = {
  automatico: 'automático',
  estimado: 'estimado',
  por_asignar: 'por asignar',
  corregido: 'corregido',
};

/** Cuántos movimientos se leen de entrada y cada vez que se llega al final de la lista. */
const MOVIMIENTOS_POR_PARTE = 100;

/** Movimientos (02-UX §10): por revisar arriba, luego agrupados por día; tocar uno muestra el detalle. */
export function PantallaMovimientos({
  alRegistrar,
  alRevisar,
  filtro = null,
  alQuitarFiltro,
  alAbrirPersona,
  alAbrirReporte,
  alImportar,
  detalleInicial = null,
  buscando = false,
}: {
  alRegistrar: () => void;
  /** «Buscar» de la cabecera: muestra el campo de búsqueda arriba de la lista. */
  buscando?: boolean;
  /** Abre Registrar con una frase que la nube ya entendió pero necesita confirmación. */
  alRevisar?: (fraseId: string) => void;
  /** "Ver movimientos" de una consulta (`06 §6`): solo los movimientos que suman en la respuesta. */
  filtro?: FiltroMovimientos | null;
  alQuitarFiltro?: () => void;
  /** Detalle del movimiento → persona (`02 §17`, pendiente 34). */
  alAbrirPersona?: (personaId: string) => void;
  /** Reporte de un periodo, para guardar o compartir. */
  alAbrirReporte?: () => void;
  /** Importar el archivo del banco. */
  alImportar?: () => void;
  /** Id de transacción a expandir al entrar (p. ej. desde el aviso "Registré…"). */
  detalleInicial?: string | null;
}) {
  const { ctx, version, refrescar } = useSesion();
  // Chips de la maqueta aprobada (Ola 7 §5): Todos · Gastos · Ingresos · Efectivo · Tarjetas. Se suman al filtro de
  // una consulta («Ver movimientos») si lo hay.
  const [chip, setChip] = useState<ChipMovimientos>('todos');
  const [busqueda, setBusqueda] = useState('');
  // B4: la frase por revisar es un renglón que se abre; sus botones viven adentro.
  const [revisarAbierto, setRevisarAbierto] = useState(false);
  const porCategoria = useVista(enQueSeFue);
  const hoy = useVista((c) => c.reloj.hoy());
  const { c, esquema } = useTema();
  const texto = buscando ? busqueda.trim() : '';
  const conTarjetas = useVista((c) => listarTarjetas(c).length > 0);
  const chips = CHIPS_MOVIMIENTOS.filter((c) => c !== 'tarjetas' || conTarjetas);
  const filtroEfectivo: FiltroMovimientos = {
    ...(filtro ?? {}),
    ...FILTRO_DE_CHIP[chip],
    ...(texto !== '' ? { texto } : {}),
  };
  const claveFiltro = JSON.stringify(filtroEfectivo);
  // Se lee por partes y crece al bajar: con años de movimientos, leerlos todos trababa la pantalla (RNF-01).
  const [parte, setParte] = useState({ clave: claveFiltro, cuantos: MOVIMIENTOS_POR_PARTE });
  const cuantos = parte.clave === claveFiltro ? parte.cuantos : MOVIMIENTOS_POR_PARTE;
  const { dias, hayMas } = useMemo(
    () => listarParteMovimientos(ctx, filtroEfectivo, cuantos, detalleInicial),
    // `claveFiltro` resume el filtro; `version` relee tras cada escritura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, version, claveFiltro, cuantos, detalleInicial],
  );
  const masViejo = dias.at(-1)?.fecha;
  const hayMovimientos = useVista((c) => listarMovimientos(c, { limite: 1 }).length > 0);
  const porRevisar = useVista(listarPorInterpretar);
  // Compras cargadas a una tarjeta de crédito: las únicas que se pueden pasar a meses (02-UX §10).
  const conTarjeta = useVista(
    (ctx) =>
      new Set(
        listarTarjetas(ctx).flatMap((t) =>
          listarMovimientos(ctx, { cuentaId: t.id, ...(masViejo ? { desde: masViejo } : {}) })
            .flatMap((d) => d.movimientos)
            .filter((m) => m.tipo === 'gasto')
            .map((m) => m.id),
        ),
      ),
  );
  const mostrar = useMostrarAviso();
  const [abierto, setAbierto] = useState<string | null>(detalleInicial);
  // Al llegar otro detalle por la ruta, se abre (ajuste en render, sin efecto).
  const [detallePrevio, setDetallePrevio] = useState(detalleInicial);
  if (detalleInicial !== detallePrevio) {
    setDetallePrevio(detalleInicial);
    if (detalleInicial) setAbierto(detalleInicial);
  }
  // VoiceOver: el aviso de filtro activo se anuncia como en TalkBack (región viva).
  useAnuncio(filtro ? TEXTO_MOVIMIENTOS_FILTRO_ACTIVO : null);

  const secciones = useMemo(
    () =>
      dias.map((d) => ({
        fecha: d.fecha,
        etiqueta: d.etiqueta,
        visible: etiquetaDiaLista(d.fecha, hoy),
        total: totalDiaVisible(
          d.salieron > 0 ? formatearCentavos(d.salieron) : null,
          d.entraron > 0 ? formatearCentavos(d.entraron) : null,
        ),
        resumen: resumenDiaMovimientos(
          d.salieron > 0 ? formatearCentavos(d.salieron) : null,
          d.entraron > 0 ? formatearCentavos(d.entraron) : null,
        ),
        data: [...d.movimientos],
      })),
    [dias, hoy],
  );

  const encabezadoLista = (
    <View style={{ gap: espacio.xl, paddingBottom: espacio.s }}>
      <PlacaAnalisis />

      {/* B+ (D5): en qué se fue lo que salió este mes, por categoría. */}
      {porCategoria.total > 0 ? <EnQueSeFue datos={porCategoria} /> : null}

      {alImportar || (alAbrirReporte && hayMovimientos) ? (
        <Grupo>
          {alAbrirReporte && hayMovimientos ? (
            <FilaLista
              testID="boton-reporte"
              icono="documento"
              familia="transporte"
              titulo={TITULO_REPORTE}
              apoyo={APOYO_REPORTE}
              alPresionar={alAbrirReporte}
            />
          ) : null}
          {alImportar ? (
            <FilaLista
              testID="boton-importar"
              icono="descargar"
              familia="super"
              titulo={TITULO_IMPORTAR}
              apoyo={APOYO_IMPORTAR}
              alPresionar={alImportar}
            />
          ) : null}
        </Grupo>
      ) : null}

      {porRevisar.length > 0 ? (
        <View style={{ gap: espacio.s }} testID="por-revisar">
          <Pressable
            testID="por-revisar-resumen"
            onPress={() => setRevisarAbierto((a) => !a)}
            accessibilityRole="button"
            accessibilityLabel={etiquetaPorRevisarResumen(porRevisar.length, porRevisar[0]?.texto ?? '')}
            accessibilityHint={revisarAbierto ? PISTA_CERRAR_POR_REVISAR : PISTA_ABRIR_POR_REVISAR}
            accessibilityState={{ expanded: revisarAbierto }}
            style={({ pressed }) => ({
              minHeight: 64,
              borderRadius: 22,
              // B+ (D5): la frase por revisar en ámbar claro, con su filo.
              backgroundColor: c.atencion,
              borderWidth: 1,
              borderColor: coloresCategoria[esquema].antojos.barra,
              opacity: pressed ? 0.85 : 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espacio.m,
              paddingHorizontal: espacio.l,
              paddingVertical: espacio.s,
            })}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: esquema === 'claro' ? coloresCategoria.claro.antojos.barra : c.superficie,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icono
                nombre="alerta"
                color={esquema === 'claro' ? c.superficie : c.sobreAtencion}
                grosor={2}
              />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 17,
                  lineHeight: 22,
                  fontWeight: '700',
                  color: c.texto,
                }}
              >
                {textoPorRevisarResumen(porRevisar.length)}
              </Text>
              <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
                {`«${porRevisar[0]?.texto ?? ''}»`}
              </Text>
            </View>
            <View style={{ transform: [{ rotate: revisarAbierto ? '90deg' : '0deg' }] }}>
              <Icono nombre="chevronDerecha" color={c.textoSecundario} tamano={18} grosor={2.4} />
            </View>
          </Pressable>
          {revisarAbierto ? (
            <>
              <Texto
                variante="etiqueta"
                tono="secundario"
                testID="movimientos-por-revisar-titulo"
                accessibilityRole="header"
              >
                {TITULO_POR_REVISAR}
              </Texto>
              <Texto
                variante="secundario"
                tono="secundario"
                testID="movimientos-por-revisar-intro"
                accessibilityLabel={etiquetaIntroPorRevisar()}
              >
                {TEXTO_POR_REVISAR}
              </Texto>
            </>
          ) : null}
          {(revisarAbierto ? porRevisar : []).map((f) => (
            <Tarjeta key={f.id} testID={`por-revisar-${f.id}`}>
              <Texto variante="cuerpo">{`«${f.texto}»`}</Texto>
              <Texto variante="secundario" tono="secundario">
                {`${etiquetaDiaMes(f.fecha)} · ${f.origen === 'voz' ? 'dictado' : 'escrito'}${
                  f.estado === 'revisar' ? ' · necesita que la revises' : ''
                }`}
              </Texto>
              {f.estado === 'revisar' && alRevisar ? (
                <Boton
                  etiqueta="Revisar"
                  variante="secundario"
                  ancho="contenido"
                  alPresionar={() => alRevisar(f.id)}
                  pista={PISTA_REVISAR_FRASE}
                  testID={`revisar-${f.id}`}
                />
              ) : alRegistrar ? (
                <Boton
                  etiqueta="Llenar los datos"
                  variante="secundario"
                  ancho="contenido"
                  alPresionar={alRegistrar}
                  pista={PISTA_REGISTRAR_MOVIMIENTO}
                  testID={`llenar-${f.id}`}
                />
              ) : null}
              <Boton
                etiqueta="Descartar"
                variante="texto"
                ancho="contenido"
                pista={PISTA_DESCARTAR_FRASE}
                alPresionar={() => {
                  try {
                    descartarPorInterpretar(ctx, f.id);
                    refrescar();
                  } catch (e) {
                    mostrar({ mensaje: mensajeError(e) });
                  }
                }}
                testID={`descartar-${f.id}`}
              />
            </Tarjeta>
          ))}
        </View>
      ) : null}

      <PorRevisarCapturas alRegistrar={alRegistrar} />

      {buscando ? (
        <CampoTexto
          etiqueta={ETIQUETA_BUSCAR_MOVIMIENTOS}
          valor={busqueda}
          alCambiar={setBusqueda}
          ejemplo={EJEMPLO_BUSCAR_MOVIMIENTOS}
          autoFocus
          nativo={{ returnKeyType: 'search', autoCorrect: false }}
          testID="campo-buscar-movimientos"
        />
      ) : null}

      {hayMovimientos ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: espacio.xs }}
          testID="movimientos-chips"
        >
          <GrupoChips
            opciones={chips.map((ch) => ({ valor: ch, etiqueta: ETIQUETA_CHIP_MOVIMIENTOS[ch] }))}
            valor={chip}
            alCambiar={setChip}
            prefijoTestID="movimientos-chip"
            etiqueta={ETIQUETA_FILTRAR_MOVIMIENTOS}
          />
        </ScrollView>
      ) : null}

      {filtro ? (
        <Tarjeta testID="movimientos-filtro">
          <Texto
            variante="secundario"
            accessibilityLabel={etiquetaFiltroMovimientosActivo()}
            accessibilityLiveRegion="polite"
          >
            {TEXTO_MOVIMIENTOS_FILTRO_ACTIVO}
          </Texto>
          {alQuitarFiltro ? (
            <Boton
              etiqueta="Ver todos"
              variante="texto"
              ancho="contenido"
              alPresionar={alQuitarFiltro}
              pista={PISTA_VER_TODOS_MOVIMIENTOS}
              testID="boton-quitar-filtro"
            />
          ) : null}
        </Tarjeta>
      ) : null}

      {dias.length === 0 ? (
        <EstadoVacio
          testID="movimientos-vacio"
          texto={
            texto !== ''
              ? TEXTO_BUSQUEDA_VACIA
              : filtro || chip !== 'todos'
                ? TEXTO_MOVIMIENTOS_FILTRO_VACIO
                : TEXTO_MOVIMIENTOS_VACIO
          }
          etiquetaAccesible={etiquetaVacioMovimientos(filtro != null || chip !== 'todos' || texto !== '')}
          {...(filtro || chip !== 'todos' || texto !== '' ? {} : { pistaCta: PISTA_VACIO_MOVIMIENTOS })}
        />
      ) : null}
      {dias.length === 0 && chip !== 'todos' ? (
        <Boton
          etiqueta="Ver todos"
          variante="texto"
          ancho="contenido"
          alPresionar={() => setChip('todos')}
          pista={PISTA_VER_TODOS_MOVIMIENTOS}
          testID="movimientos-chip-ver-todos"
        />
      ) : null}
      {dias.length === 0 && !filtro && chip === 'todos' && texto === '' ? (
        <Boton
          etiqueta={BTN_REGISTRAR_PRIMER_MOVIMIENTO}
          variante="secundario"
          alPresionar={alRegistrar}
          pista={PISTA_REGISTRAR_MOVIMIENTO}
          testID="boton-registrar-primer-movimiento"
        />
      ) : null}
    </View>
  );

  return (
    <Pantalla
      testID="pantalla-movimientos"
      // Arriba, la cabecera de la sección ya cubre la barra de estado; abajo, la barra de pestañas.
      bordes={['left', 'right']}
      desplazable={false}
      contenidoStyle={{ gap: espacio.xl, flex: 1, paddingBottom: 0, paddingTop: 0 }}
    >
      <SectionList
        testID="movimientos-section-list"
        accessibilityRole="list"
        sections={secciones}
        onEndReachedThreshold={1}
        onEndReached={() => {
          if (hayMas) setParte({ clave: claveFiltro, cuantos: cuantos + MOVIMIENTOS_POR_PARTE });
        }}
        keyExtractor={(m) => m.id}
        // A sangre, para que la placa llegue a las orillas.
        style={{ flex: 1, marginHorizontal: -margenPantalla }}
        contentContainerStyle={{ paddingHorizontal: margenPantalla, paddingBottom: espacio.xxxl }}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={encabezadoLista}
        renderSectionHeader={({ section }) => (
          // Cada día abre con su nombre y lo que salió; las filas van sobre el fondo, sin caja.
          <View style={{ marginTop: espacio.xl }}>
            <View
              style={{
                minHeight: 40,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: espacio.s,
              }}
            >
              <Text
                accessibilityRole="header"
                accessibilityLabel={etiquetaEncabezadoDiaConTotales(section.etiqueta, section.resumen)}
                testID={`movimientos-dia-${section.fecha}`}
                style={{
                  fontFamily: FUENTE,
                  flexShrink: 1,
                  fontSize: 17,
                  lineHeight: 24,
                  fontWeight: '600',
                  letterSpacing: -0.2,
                  color: c.texto,
                }}
              >
                {section.visible}
              </Text>
              {section.total ? (
                <Text
                  testID={`movimientos-dia-total-${section.fecha}`}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  style={{
                    fontFamily: FUENTE,
                    fontSize: 15,
                    lineHeight: 20,
                    fontWeight: '600',
                    color: c.textoSecundario,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {section.total}
                </Text>
              ) : null}
            </View>
            <View
              accessibilityRole="list"
              testID={`movimientos-lista-${section.fecha}`}
              accessible
              accessibilityLabel={`Lista del ${section.etiqueta}`}
            />
          </View>
        )}
        renderItem={({ item: m, index }) => (
          <View role="listitem" testID={`movimiento-fila-${m.id}`}>
            {index > 0 ? (
              <View style={{ height: 1, backgroundColor: c.borde, opacity: 0.6, marginLeft: 52 }} />
            ) : null}
            <FilaMovimiento
              m={m}
              abierto={abierto === m.id}
              aMeses={conTarjeta.has(m.id)}
              {...(alAbrirPersona ? { alAbrirPersona } : {})}
              alAbrirDetalle={(id) => setAbierto(id)}
              alTocar={() => {
                animarDisposicion();
                setAbierto((a) => (a === m.id ? null : m.id));
              }}
              alCerrar={() => setAbierto(null)}
              alAnular={() => {
                try {
                  anularMovimiento(ctx, m.id);
                  setAbierto(null);
                  refrescar();
                  mostrar({ mensaje: MENSAJE_ANULADO_MOVIMIENTO });
                } catch (e) {
                  mostrar({ mensaje: mensajeError(e) });
                }
              }}
              alExtraordinario={() => {
                const marcar = !m.extraordinaria;
                try {
                  marcarExtraordinaria(ctx, m.id, marcar);
                  refrescar();
                  mostrar({
                    mensaje: marcar
                      ? 'Listo: no lo uso para estimar tus gastos de cada día.'
                      : 'Listo: vuelvo a contarlo para estimar tus gastos de cada día.',
                    accion: {
                      etiqueta: 'Deshacer',
                      alPresionar: () => {
                        try {
                          marcarExtraordinaria(ctx, m.id, !marcar);
                          refrescar();
                        } catch (e) {
                          mostrarDespuesDeCerrar(mostrar, mensajeError(e));
                        }
                      },
                    },
                  });
                } catch (e) {
                  mostrar({ mensaje: mensajeError(e) });
                }
              }}
            />
          </View>
        )}
      />
    </Pantalla>
  );
}

/** Sin la sombra de `Tarjeta`: la fila vive dentro de la tarjeta del día. */
const SIN_SOMBRA: ViewStyle = { boxShadow: [] };

/** Con mayúscula inicial, como en la tarjeta del asistente: «coca 25» se registra como «coca» y aquí dice «Coca». */
function titulo(m: MovimientoVista): string {
  return capitalizar(m.descripcion ?? m.comercio ?? m.categoria ?? nombreTipoLibro(m.tipo));
}

const MESES_COMUNES = ['3', '6', '9', '12', '18', '24'] as const;

/** "Pasar a meses" (CA-M4-09): cuántos meses y Guardar; el cargo se reemplaza por la compra a meses. */
function PasarAMeses({
  m,
  alTerminar,
  alAbrirDetalle,
}: {
  m: MovimientoVista;
  alTerminar: () => void;
  alAbrirDetalle: (transaccionId: string) => void;
}) {
  const { ctx } = useSesion();
  const avisarRegistro = useAvisoRegistro(alAbrirDetalle);
  const [meses, setMeses] = useState<string | null>(null);
  const [otro, setOtro] = useState('');
  const [error, setError] = useState<string | null>(null);
  useAnuncio(error);
  const guardar = () => {
    const n = meses !== null ? Number(meses) : leerEntero(otro, 2, 48);
    if (n === null) return setError('Elige los meses, de 2 a 48.');
    try {
      const r = pasarAMeses(ctx, m.id, n);
      avisarRegistro(mensajeCompraMsi(r), { deshacer: r.deshacer, transaccionId: r.transaccionId });
      alTerminar();
    } catch (e) {
      setError(mensajeError(e));
    }
  };
  return (
    <View style={{ gap: espacio.s }} testID={`pasar-a-meses-${m.id}`}>
      <Texto variante="cuerpo" {...OCULTAR_ETIQUETA_VISIBLE}>
        {PREGUNTA_PASAR_A_MESES}
      </Texto>
      <GrupoChips
        opciones={MESES_COMUNES.map((n) => ({ valor: n, etiqueta: `${n} meses` }))}
        valor={meses}
        alCambiar={(n) => {
          setMeses(n);
          setOtro('');
        }}
        prefijoTestID="meses"
        etiqueta={PREGUNTA_PASAR_A_MESES}
      />
      <CampoTexto
        testID="meses-otro"
        etiqueta="Otro número de meses"
        teclado="number-pad"
        valor={otro}
        alCambiar={(t) => {
          setOtro(t);
          setMeses(null);
        }}
      />
      {error ? (
        <Texto variante="secundario" tono="faltante">
          {error}
        </Texto>
      ) : null}
      <Boton etiqueta="Pasar a meses" alPresionar={guardar} testID="boton-confirmar-meses" />
      <Boton etiqueta="Cancelar" variante="texto" alPresionar={alTerminar} />
    </View>
  );
}

function FilaMovimiento({
  m,
  abierto,
  aMeses,
  alTocar,
  alCerrar,
  alAnular,
  alExtraordinario,
  alAbrirPersona,
  alAbrirDetalle,
}: {
  m: MovimientoVista;
  abierto: boolean;
  aMeses: boolean;
  alTocar: () => void;
  alCerrar: () => void;
  alAnular: () => void;
  alExtraordinario: () => void;
  alAbrirPersona?: (personaId: string) => void;
  alAbrirDetalle: (transaccionId: string) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [pasando, setPasando] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [agregando, setAgregando] = useState<'nota' | 'reparto' | 'foto' | null>(null);
  // VoiceOver: la pregunta de borrar se anuncia como en TalkBack (`accessibilityRole="alert"`).
  useAnuncio(abierto && confirmando ? TEXTO_CONFIRMAR_ANULAR_MOVIMIENTO : null);
  const { c } = useTema();
  const centavos = m.sentido === 'salida' ? -m.monto : m.monto;
  const cuenta = m.sentido === 'entrada' ? m.llegaA[0] : (m.saleDe[0] ?? m.llegaA[0]);
  const subtitulo = [m.categoria, cuenta, ...m.insignias.map((i) => INSIGNIA[i])].filter(Boolean).join(' · ');
  const etiquetaAccesible = etiquetaHablada(
    [titulo(m), subtitulo, cifraEnPalabras(centavos)].filter(Boolean).join(', '),
  );
  // La cámara va encima; el detalle sigue igual debajo.
  const ocupado = pasando || confirmando || corrigiendo || agregando === 'nota' || agregando === 'reparto';
  const encabezado = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        minHeight: 60,
        paddingVertical: espacio.s,
      }}
    >
      {/* B+ (D5): el mosaico de color de la categoría. */}
      <Mosaico slug={m.categoriaSlug} testID={`mosaico-${m.id}`} />
      <View style={{ flex: 1, gap: 1 }}>
        <Texto variante="cuerpoFuerte" style={{ lineHeight: 22 }}>
          {titulo(m)}
        </Texto>
        {subtitulo ? (
          <Texto variante="secundario" tono="secundario" style={{ lineHeight: 20 }}>
            {subtitulo}
          </Texto>
        ) : null}
      </View>
      <Cifra centavos={centavos} testID={`monto-${m.id}`} />
    </View>
  );
  return (
    <Tarjeta
      testID={`movimiento-${m.id}`}
      alPresionar={alTocar}
      accionesAnidadas={abierto}
      expandida={abierto}
      etiquetaAccesible={etiquetaAccesible}
      pista={abierto ? PISTA_OCULTAR_DETALLE_MOVIMIENTO : PISTA_MOSTRAR_DETALLE_MOVIMIENTO}
      // B4: la fila va dentro de la tarjeta del día, sin su propia caja.
      style={{ backgroundColor: 'transparent', borderWidth: 0, padding: 0, ...SIN_SOMBRA }}
    >
      {abierto ? (
        // Con el detalle abierto, el fondo de la tarjeta queda detrás del texto: el encabezado también la cierra.
        <Pressable
          testID={`encabezado-${m.id}`}
          onPress={alTocar}
          accessibilityRole="button"
          accessibilityLabel={etiquetaAccesible}
          accessibilityHint={PISTA_OCULTAR_DETALLE_MOVIMIENTO}
          accessibilityState={{ expanded: true }}
          style={{ minHeight: 60 }}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {encabezado}
          </View>
        </Pressable>
      ) : (
        encabezado
      )}
      {abierto ? (
        <View
          style={{ gap: espacio.m, marginTop: espacio.xs, paddingBottom: espacio.s }}
          testID={`detalle-${m.id}`}
        >
          {/* Los datos en su hoja, en dos columnas, como un recibo: la lista va sobre el fondo de la página. */}
          <View
            style={{
              gap: espacio.s,
              padding: espacio.l,
              borderRadius: radio.l,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.borde,
              backgroundColor: c.superficie,
            }}
          >
            {m.saleDe.length > 0 ? <DatoFila etiqueta="Salió de" valor={m.saleDe.join(', ')} /> : null}
            {m.llegaA.length > 0 ? <DatoFila etiqueta="Llegó a" valor={m.llegaA.join(', ')} /> : null}
            {m.categoria ? <DatoFila etiqueta="Categoría" valor={m.categoria} /> : null}
            {alAbrirPersona
              ? m.personas.map((p) => (
                  <Boton
                    key={p.id}
                    etiqueta={`Ver ${p.nombre}`}
                    variante="texto"
                    ancho="contenido"
                    alPresionar={() => alAbrirPersona(p.id)}
                    testID={`movimiento-persona-${m.id}-${p.id}`}
                  />
                ))
              : null}
            <DatosAgregados m={m} />
            {m.reemplazaA ? <Historial id={m.id} /> : null}
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.xs, marginTop: espacio.xs }}
            >
              <Icono nombre="reloj" color={c.textoSecundario} tamano={14} />
              <Texto variante="secundario" tono="secundario" style={{ fontSize: 13, lineHeight: 18 }}>
                {`${NOMBRE_ORIGEN[m.origen] ?? 'Registrado'} · ${etiquetaDiaMes(m.fecha)}`}
              </Texto>
            </View>
          </View>
          {m.tipo === 'gasto' && m.extraordinaria ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.xs }}>
              <Icono nombre="destello" color={c.textoSecundario} tamano={14} />
              <Texto variante="secundario" tono="secundario" testID="nota-extraordinario">
                Lo marcaste como extraordinario
              </Texto>
            </View>
          ) : null}
          {pasando ? (
            <PasarAMeses m={m} alTerminar={() => setPasando(false)} alAbrirDetalle={alAbrirDetalle} />
          ) : null}
          {agregando === 'nota' ? <FormularioNota m={m} alTerminar={() => setAgregando(null)} /> : null}
          {agregando === 'reparto' ? (
            <RepartirGasto
              m={m}
              alTerminar={() => setAgregando(null)}
              alRepartido={(nuevoId) => {
                setAgregando(null);
                alAbrirDetalle(nuevoId);
              }}
            />
          ) : null}
          {agregando === 'foto' ? (
            <CamaraTicket transaccionId={m.id} alCerrar={() => setAgregando(null)} />
          ) : null}
          {corrigiendo && esCorregible(m) ? (
            <FormularioMovimiento
              corregir={m}
              alCorregido={(nuevoId) => {
                setCorrigiendo(false);
                // La versión corregida reemplaza a esta: su detalle queda abierto con el historial.
                alAbrirDetalle(nuevoId);
              }}
              alCancelar={() => setCorrigiendo(false)}
            />
          ) : null}
          {confirmando && !pasando && !corrigiendo ? (
            <View
              style={{
                gap: espacio.s,
                padding: espacio.m,
                borderRadius: radio.m,
                borderWidth: 1,
                borderColor: c.borde,
              }}
              testID={`confirmar-anular-${m.id}`}
            >
              <Texto
                variante="cuerpo"
                testID={`texto-confirmar-anular-${m.id}`}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                accessibilityLabel={etiquetaConfirmarAnularMovimiento()}
              >
                {TEXTO_CONFIRMAR_ANULAR_MOVIMIENTO}
              </Texto>
              <Boton
                etiqueta={BTN_CONFIRMAR_BORRAR_MOVIMIENTO}
                alPresionar={alAnular}
                pista={PISTA_CONFIRMAR_ANULAR_MOVIMIENTO}
                testID="boton-confirmar-anular"
              />
              <Boton etiqueta="Cancelar" variante="texto" alPresionar={() => setConfirmando(false)} />
            </View>
          ) : null}
          {ocupado ? null : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
              {esCorregible(m) ? (
                <AccionPildora
                  etiqueta={BTN_CORREGIR_MOVIMIENTO}
                  icono="lapiz"
                  alPresionar={() => setCorrigiendo(true)}
                  pista={PISTA_CORREGIR_MOVIMIENTO}
                  testID="boton-corregir"
                />
              ) : null}
              <AccionPildora
                etiqueta={BTN_NOTA}
                icono="documento"
                alPresionar={() => setAgregando('nota')}
                testID="boton-nota"
              />
              <AccionPildora
                etiqueta={BTN_FOTO}
                icono="mas"
                alPresionar={() => setAgregando('foto')}
                testID="boton-foto"
              />
              {m.tipo === 'gasto' ? (
                <AccionPildora
                  etiqueta={BTN_REPARTIR}
                  icono="cuadricula"
                  alPresionar={() => setAgregando('reparto')}
                  testID="boton-repartir"
                />
              ) : null}
              {aMeses ? (
                <AccionPildora
                  etiqueta="Pasar a meses"
                  icono="calendario"
                  alPresionar={() => setPasando(true)}
                  testID="boton-pasar-a-meses"
                />
              ) : null}
              {m.tipo === 'gasto' ? (
                m.extraordinaria ? (
                  <AccionPildora
                    etiqueta="Volver a contarlo"
                    icono="repetir"
                    pista="Lo vuelvo a usar para estimar si llegas a tu próximo ingreso"
                    alPresionar={alExtraordinario}
                    testID="boton-volver-a-contar"
                  />
                ) : (
                  <AccionPildora
                    etiqueta="Fue algo extraordinario"
                    icono="destello"
                    pista="No lo uso para estimar si llegas a tu próximo ingreso"
                    alPresionar={alExtraordinario}
                    testID="boton-extraordinario"
                  />
                )
              ) : null}
              <AccionPildora
                etiqueta={BTN_BORRAR_MOVIMIENTO}
                icono="basura"
                destructiva
                alPresionar={() => setConfirmando(true)}
                pista={PISTA_ANULAR_MOVIMIENTO}
                testID="boton-anular"
              />
            </View>
          )}
          {ocupado ? null : (
            <Boton
              etiqueta={BTN_CERRAR_DETALLE}
              etiquetaAccesible={ETIQUETA_CERRAR_DETALLE}
              pista={PISTA_OCULTAR_DETALLE_MOVIMIENTO}
              variante="texto"
              ancho="contenido"
              alPresionar={alCerrar}
              testID={`cerrar-detalle-${m.id}`}
            />
          )}
        </View>
      ) : null}
    </Tarjeta>
  );
}

/** Historial de un movimiento corregido (CA-M3-03): cómo estaba antes de cada cambio. */
function Historial({ id }: { id: string }) {
  const versiones = useVista((ctx) => historialMovimiento(ctx, id));
  if (versiones.length === 0) return null;
  return (
    <View style={{ gap: espacio.xs }} testID={`historial-${id}`}>
      <Texto variante="secundario" tono="secundario">
        Lo corregiste. Antes:
      </Texto>
      {versiones.map((v) => (
        <Texto key={v.transaccionId} variante="secundario" tono="secundario">
          {`${resumenMovimiento(v)} · ${etiquetaDiaMes(v.fecha)}`}
        </Texto>
      ))}
    </View>
  );
}
