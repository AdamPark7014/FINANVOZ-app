import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CambioRegistro, MovimientoRegistrado, Turno } from '../../../asistente/tipos';
import { mensajeError, RACHA_MINIMA, rachaAnotando } from '../../../servicios';
import {
  FUENTE,
  AnilloTiempo,
  BarraDelDia,
  CifraQueCuenta,
  coloresCategoria,
  coloresDinero,
  DURACION_AVISO_MS,
  espacio,
  etiquetaHablada,
  familiaDeCategoria,
  formatearCentavos,
  Icono,
  Mosaico,
  OBJETIVO_TACTIL_MIN,
  radio,
  Texto,
  useTema,
  type NombreIcono,
} from '../../../ui';
import { BotonPildora } from '../../../ui/componentes/BotonPildora';
import { useVista } from '../../../sesion/ProveedorSesion';
import {
  BTN_DESHACER,
  etiquetaChipRegistro,
  NOMBRE_CAMBIO_REGISTRO,
  PISTA_DESHACER,
  separarCambioDia,
  TEXTO_TU_DIA,
  textoRacha,
  tituloRegistro,
  tituloRegistroVarios,
} from '../textos';
import { Burbuja } from './Burbuja';

/** Cada cuánto se redibuja el anillo de «Deshacer». */
const PASO_ANILLO_MS = 250;

/**
 * Lo que se acaba de registrar. Con los datos del movimiento (rediseño del 28-12-2026): el comprobante,
 * con su sello «Listo, lo registré.», el mosaico de la categoría, qué y cuánto, «Hoy, 9:41», «Tu día $275 →
 * $268» con la barra que se recorta (y «Tu día pasa de $275 a $268.» para el lector), los chips de un toque (categoría · cuenta · día: elegir otra opción corrige el movimiento, regla 2)
 * y «Deshacer» con su anillo de tiempo. Varios movimientos de una frase son
 * renglones del mismo comprobante. Sin esos datos (un ajuste, los del libro), la frase
 * «Registré…» con Deshacer. Tocar la frase abre el movimiento. Si Deshacer o un cambio fallan, el error se queda.
 */
export function TurnoRegistro({
  turno,
  testID,
  compacto = false,
  ultimo = false,
}: {
  turno: Extract<Turno, { clase: 'registro' }>;
  testID: string;
  /** En la conversación, lo que ya estaba antes de esta sesión se dice en chico y sin botones (B2). */
  compacto?: boolean;
  /** Es el último registro de la sesión: debajo va «Si oí mal, solo dime…» (B2). */
  ultimo?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const deshacer = turno.deshacer;
  const intentar = (accion: () => void | Promise<void>) => {
    setError(null);
    Promise.resolve()
      .then(() => accion())
      .catch((e: unknown) => setError(mensajeError(e)));
  };
  if (compacto) return <TurnoCompacto texto={turno.texto} testID={testID} />;
  if (turno.movimiento || turno.varios) {
    return (
      <TarjetaRegistro
        turno={turno}
        testID={testID}
        ultimo={ultimo}
        error={error}
        alDeshacer={deshacer ? () => intentar(deshacer) : null}
        alCambiar={(cambio, valor) => intentar(() => cambio.elegir(valor))}
      />
    );
  }
  const texto = (
    <Texto
      variante="cuerpo"
      testID={`${testID}-texto`}
      style={{ fontSize: 20, lineHeight: 28, fontWeight: '500' }}
    >
      {turno.texto}
    </Texto>
  );
  return (
    <Burbuja testID={testID}>
      {turno.abrir ? (
        <Pressable
          onPress={turno.abrir}
          accessibilityRole="button"
          accessibilityLabel={etiquetaHablada(turno.texto)}
          accessibilityHint="Abre el movimiento"
          style={{ minHeight: OBJETIVO_TACTIL_MIN, justifyContent: 'center' }}
        >
          {texto}
        </Pressable>
      ) : (
        texto
      )}
      {turno.detalle ? (
        <Texto variante="secundario" tono="secundario" testID={`${testID}-detalle`}>
          {turno.detalle}
        </Texto>
      ) : null}
      {turno.cambioDia ? (
        <Texto variante="cuerpo" testID={`${testID}-cambio`}>
          {turno.cambioDia}
        </Texto>
      ) : null}
      {deshacer ? (
        <BotonDeshacer
          testID={`${testID}-deshacer`}
          alPresionar={() => intentar(deshacer)}
          ancho="contenido"
        />
      ) : null}
      {error ? (
        <Texto variante="secundario" tono="faltante" accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </Burbuja>
  );
}

/** Lo dicho antes de esta sesión, en chico y sin botones (tablero B2). */
export function TurnoCompacto({ texto, testID }: { texto: string; testID: string }) {
  const { c } = useTema();
  return (
    <Text
      testID={testID}
      accessibilityLabel={etiquetaHablada(texto)}
      style={{
        fontFamily: FUENTE,
        fontSize: 17,
        lineHeight: 24,
        fontWeight: '500',
        color: c.textoSecundario,
        paddingRight: 32,
      }}
    >
      {texto}
    </Text>
  );
}

function TarjetaRegistro({
  turno,
  testID,
  ultimo,
  error,
  alDeshacer,
  alCambiar,
}: {
  turno: Extract<Turno, { clase: 'registro' }>;
  testID: string;
  ultimo: boolean;
  error: string | null;
  alDeshacer: (() => void) | null;
  alCambiar: (cambio: CambioRegistro, valor: string) => void;
}) {
  const { c, esquema } = useTema();
  const m = turno.movimiento;
  const [abierto, setAbierto] = useState<CambioRegistro['clave'] | null>(null);
  // B+ (D3): la racha se dice bajo el último registro, desde 3 días seguidos.
  const racha = useVista(rachaAnotando);
  const varios = turno.varios ?? [];
  if (!m && varios.length === 0) return null;
  const cambios = turno.cambios ?? [];
  const elegido = cambios.find((x) => x.clave === abierto) ?? null;
  const partesCambio = turno.cambioDia ? separarCambioDia(turno.cambioDia) : null;
  const subtitulo = m ? (m.cuandoHora ?? [m.categoria, m.cuenta, m.cuando].filter(Boolean).join(' · ')) : '';
  const dia = turno.dia;
  const dinero = coloresDinero[esquema];
  const conRacha = ultimo && racha >= RACHA_MINIMA;
  return (
    <View style={{ gap: espacio.m }}>
      <View
        testID={testID}
        accessibilityRole="summary"
        style={{
          backgroundColor: c.superficie,
          borderRadius: radio.xl,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.borde,
          padding: espacio.l,
          gap: espacio.m,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          <View
            testID={`${testID}-orbe`}
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: c.acento,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono nombre="palomita" color={c.sobreAcento} tamano={14} grosor={2.6} />
          </View>
          <Texto
            variante="secundario"
            accessibilityRole="text"
            style={{ flexShrink: 1, fontSize: 15, lineHeight: 20, color: c.acentoTexto, fontWeight: '600' }}
          >
            {m ? tituloRegistro(turno.corregido === true) : tituloRegistroVarios(varios.length)}
          </Texto>
        </View>
        {m ? (
          <Pressable
            testID={`${testID}-texto`}
            disabled={!turno.abrir}
            {...(turno.abrir ? { onPress: turno.abrir } : {})}
            accessibilityRole={turno.abrir ? 'button' : 'text'}
            accessibilityLabel={etiquetaHablada(turno.texto)}
            {...(turno.abrir ? { accessibilityHint: 'Abre el movimiento' } : {})}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: espacio.m,
              minHeight: OBJETIVO_TACTIL_MIN,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 17,
                  lineHeight: 22,
                  fontWeight: '600',
                  color: c.texto,
                }}
              >
                {m.descripcion}
              </Text>
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 40,
                  lineHeight: 48,
                  letterSpacing: -1.6,
                  color: c.texto,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {m.montoTexto}
              </Text>
              {subtitulo ? (
                <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
                  {subtitulo}
                </Text>
              ) : null}
            </View>
            {/* B+ (D3): el mosaico de color de la categoría. */}
            <Mosaico slug={m.categoriaSlug} tamano={52} testID={`${testID}-mosaico`} />
          </Pressable>
        ) : (
          // El lector oye la frase completa («Registré Tacos $80…; Coca $25…»), como con uno solo.
          <View testID={`${testID}-texto`} accessible accessibilityLabel={etiquetaHablada(turno.texto)}>
            <View testID={`${testID}-varios`}>
              {varios.map((x, i) => (
                <RenglonVarios key={i} movimiento={x} conLinea={i > 0} />
              ))}
            </View>
          </View>
        )}
        {cambios.length > 0 ? (
          <View style={{ gap: espacio.s }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {cambios.map((x) => (
                <Pressable
                  key={x.clave}
                  testID={`${testID}-chip-${x.clave}`}
                  onPress={() => setAbierto(abierto === x.clave ? null : x.clave)}
                  hitSlop={{ top: 2, bottom: 2, left: 0, right: 0 }}
                  accessibilityRole="button"
                  accessibilityLabel={etiquetaChipRegistro(NOMBRE_CAMBIO_REGISTRO[x.clave], x.actual)}
                  accessibilityState={{ expanded: abierto === x.clave }}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    borderRadius: 22,
                    paddingHorizontal: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: espacio.xs,
                    borderWidth: 1,
                    borderColor: abierto === x.clave ? c.acento : c.bordeControl,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  {x.clave === 'categoria' ? (
                    // D3: el punto del color de la categoría.
                    <View
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 5,
                        backgroundColor: coloresCategoria[esquema][familiaDeCategoria(x.valor)].barra,
                      }}
                    />
                  ) : x.clave === 'cuenta' ? (
                    <Icono nombre={iconoDeCuenta(m?.cuentaClase ?? null)} color={c.texto} tamano={17} />
                  ) : null}
                  <Text
                    style={{
                      fontFamily: FUENTE,
                      fontSize: 15,
                      lineHeight: 20,
                      fontWeight: '500',
                      color: c.texto,
                    }}
                  >
                    {x.actual}
                  </Text>
                  <View style={{ transform: [{ rotate: abierto === x.clave ? '180deg' : '0deg' }] }}>
                    <Icono nombre="chevronAbajo" color={c.textoSecundario} tamano={13} grosor={2} />
                  </View>
                </Pressable>
              ))}
            </View>
            {elegido ? (
              <ScrollView
                horizontal={elegido.opciones.length > 6}
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  flexDirection: 'row',
                  flexWrap: elegido.opciones.length > 6 ? 'nowrap' : 'wrap',
                  gap: espacio.s,
                }}
                testID={`${testID}-opciones-${elegido.clave}`}
              >
                {elegido.opciones.map((o) => {
                  const actual = o.valor === elegido.valor;
                  return (
                    <Pressable
                      key={o.valor}
                      testID={`${testID}-opcion-${elegido.clave}-${o.valor}`}
                      hitSlop={{ top: 2, bottom: 2, left: 0, right: 0 }}
                      onPress={() => {
                        setAbierto(null);
                        if (!actual) alCambiar(elegido, o.valor);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={o.etiqueta}
                      accessibilityState={{ selected: actual }}
                      style={({ pressed }) => ({
                        minHeight: 44,
                        borderRadius: 22,
                        paddingHorizontal: espacio.l,
                        justifyContent: 'center',
                        backgroundColor: actual ? c.acento : c.superficie,
                        borderWidth: 1,
                        borderColor: actual ? c.acento : c.bordeControl,
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <Text
                        style={{
                          fontFamily: FUENTE,
                          fontSize: 15,
                          lineHeight: 20,
                          fontWeight: actual ? '700' : '600',
                          color: actual ? c.sobreAcento : c.texto,
                        }}
                      >
                        {o.etiqueta}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}
        {dia ? (
          // B+ (D3): «Tu día $275 → $268» y la barra que se recorta; la cifra nueva cuenta hasta su valor.
          <View
            testID={`${testID}-cambio`}
            accessible
            accessibilityLabel={etiquetaHablada(turno.cambioDia ?? '')}
            style={{
              gap: espacio.s,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                columnGap: espacio.s,
              }}
            >
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 13,
                  lineHeight: 18,
                  color: c.textoSecundario,
                }}
              >
                {TEXTO_TU_DIA}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text
                  style={{
                    fontFamily: FUENTE,
                    fontSize: 15,
                    lineHeight: 20,
                    color: c.textoSecundario,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {formatearCentavos(dia.antes, 'pesos')}
                </Text>
                <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
                  →
                </Text>
                <CifraQueCuenta
                  testID={`${testID}-cambio-despues`}
                  desde={dia.antes}
                  hasta={dia.despues}
                  style={{
                    fontFamily: FUENTE,
                    fontSize: 15,
                    lineHeight: 20,
                    fontWeight: '600',
                    color: c.acentoTexto,
                  }}
                />
              </View>
            </View>
            <BarraDelDia
              testID={`${testID}-barra-dia`}
              antes={dia.antes}
              despues={dia.despues}
              lleno={dinero.libre}
              recorte={dinero.recorte}
              riel={c.superficieAlterna}
            />
          </View>
        ) : partesCambio ? (
          <Text
            testID={`${testID}-cambio`}
            accessibilityLabel={etiquetaHablada(turno.cambioDia ?? '')}
            style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 24, color: c.texto }}
          >
            {partesCambio.antes}
            <Text style={{ fontFamily: FUENTE, fontWeight: '700', color: c.acentoTexto }}>
              {partesCambio.despues}
            </Text>
            {partesCambio.final}
          </Text>
        ) : turno.cambioDia ? (
          <Text
            testID={`${testID}-cambio`}
            accessibilityLabel={etiquetaHablada(turno.cambioDia ?? '')}
            style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 24, color: c.texto }}
          >
            {turno.cambioDia}
          </Text>
        ) : null}
        {alDeshacer ? <BotonDeshacer testID={`${testID}-deshacer`} alPresionar={alDeshacer} /> : null}
        {error ? (
          <Texto variante="secundario" tono="faltante" accessibilityRole="alert">
            {error}
          </Texto>
        ) : null}
      </View>
      {conRacha ? <Racha dias={racha} testID={`${testID}-racha`} /> : null}
      {ultimo && turno.pista ? (
        <Texto
          variante="cuerpo"
          tono="secundario"
          testID={`${testID}-pista`}
          style={{ fontSize: 15, lineHeight: 21 }}
        >
          {turno.pista}
        </Texto>
      ) : null}
    </View>
  );
}

/** Un movimiento de los varios que se dijeron en una frase. */
function RenglonVarios({ movimiento: m, conLinea }: { movimiento: MovimientoRegistrado; conLinea: boolean }) {
  const { c } = useTema();
  const detalle = [m.categoria, m.cuenta].filter(Boolean).join(' · ');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        paddingVertical: espacio.m,
        borderTopWidth: conLinea ? StyleSheet.hairlineWidth : 0,
        borderTopColor: c.borde,
      }}
    >
      <Mosaico slug={m.categoriaSlug} tamano={40} />
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: espacio.m,
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text
            style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 22, fontWeight: '600', color: c.texto }}
          >
            {m.descripcion}
          </Text>
          <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
            {detalle}
          </Text>
        </View>
        <Text
          style={{
            fontFamily: FUENTE,
            fontSize: 22,
            lineHeight: 28,
            letterSpacing: -0.6,
            color: c.texto,
            fontVariant: ['tabular-nums'],
          }}
        >
          {m.montoTexto}
        </Text>
      </View>
    </View>
  );
}

/** Ícono del chip de la cuenta (D3): billete para el efectivo, banco para débito, tarjeta para el crédito. */
function iconoDeCuenta(clase: 'efectivo' | 'liquida' | 'tarjeta' | null): NombreIcono {
  return clase === 'efectivo' ? 'billete' : clase === 'tarjeta' ? 'tarjeta' : 'banco';
}

/** «6 días seguidos anotando todo» con la llama (D3), debajo del comprobante. */
function Racha({ dias, testID }: { dias: number; testID: string }) {
  const { esquema } = useTema();
  const p = coloresCategoria[esquema].antojos;
  const fuego = coloresCategoria[esquema].comidaFuera.barra;
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <Icono nombre="llama" color={fuego} tamano={16} grosor={2.2} />
      <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, fontWeight: '600', color: p.icono }}>
        {textoRacha(dias)}
      </Text>
    </View>
  );
}

/**
 * «Deshacer» con el anillo que marca el tiempo (B2): se va solo a los 10 s (lo que pida Android si es más), salvo
 * con lector de pantalla, que se queda (`DURACION_AVISO_MS`, como el aviso de antes).
 */
function BotonDeshacer({
  alPresionar,
  testID,
  ancho = 'lleno',
}: {
  alPresionar: () => void;
  testID: string;
  ancho?: 'lleno' | 'contenido';
}) {
  const { c } = useTema();
  const [restante, setRestante] = useState(DURACION_AVISO_MS);
  const [lector, setLector] = useState(false);
  useEffect(() => {
    let vigente = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((v) => {
        if (vigente) setLector(v === true);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);
  useEffect(() => {
    if (lector) return;
    const t = setInterval(() => setRestante((r) => Math.max(0, r - PASO_ANILLO_MS)), PASO_ANILLO_MS);
    return () => clearInterval(t);
  }, [lector]);
  if (!lector && restante <= 0) return null;
  return (
    <View style={{ flexDirection: 'row' }}>
      <BotonPildora
        etiqueta={BTN_DESHACER}
        pista={PISTA_DESHACER}
        alto={48}
        ancho={ancho}
        icono={
          <AnilloTiempo parte={lector ? 1 : restante / DURACION_AVISO_MS} color={c.acento} riel={c.borde} />
        }
        alPresionar={alPresionar}
        testID={testID}
      />
    </View>
  );
}
