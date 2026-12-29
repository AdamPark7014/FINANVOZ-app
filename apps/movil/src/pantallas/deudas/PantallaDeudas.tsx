import type { Centavos, PlainDate } from '@cartera/core';
import { useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import {
  listarDeudas,
  pagoDeReferencia,
  planDeDeudas,
  type DeudaVista,
  type VistaPlanDeudas,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  CampoMonto,
  espacio,
  EstadoVacio,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  golpe,
  heroeDia,
  Icono,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  oro,
  Pantalla,
  radio,
  Texto,
  useTema,
} from '../../ui';
import { Fila, Grupo } from '../../ui/componentes/Lista';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import {
  APOYO_SIN_TASA,
  apoyoDeuda,
  BTN_AGREGAR_CREDITO,
  caraDeuda,
  duracion,
  ETIQUETA_PAGO,
  EXPLICA_FORMA,
  FORMAS,
  mesFinal,
  NOMBRE_FORMA,
  NOTA,
  partesPlan,
  PREGUNTA_FORMA,
  TEXTO_VACIO,
  textoDiferencia,
  textoIntereses,
  textoPagarMas,
  TITULO,
  TITULO_ORDEN,
  TITULO_SIN_TASA,
  TITULO_TUS_DEUDAS,
  type Forma,
} from './textos';

const EXTRA: Centavos = 50_000;

/**
 * Plan › Salir de deudas (`planDeDeudas`, E22): con el mismo pago al mes, qué pasa si primero va la de tasa más alta o la
 * más chica. No mueve dinero ni guarda nada; describe las dos y la persona elige cuál ver.
 */
export function PantallaDeudas({
  alAbrirDeuda,
  alAgregarCredito,
}: {
  alAbrirDeuda: (d: DeudaVista) => void;
  alAgregarCredito: () => void;
}) {
  const h = heroeDia[useTema().esquema];
  const { width } = useWindowDimensions();
  const { ctx, version } = useSesion();
  const deudas = useVista(listarDeudas);
  const referencia = useVista(pagoDeReferencia);
  /** `undefined` = sin tocar: se usa el de referencia. */
  const [escrito, setEscrito] = useState<Centavos | null | undefined>(undefined);
  const [forma, setForma] = useState<Forma>('avalancha');
  const pago = escrito === undefined ? referencia : escrito;
  const { v, mas } = useMemo(
    () =>
      pago !== null && pago > 0 && deudas.length > 0
        ? { v: planDeDeudas(ctx, pago), mas: planDeDeudas(ctx, pago + EXTRA) }
        : { v: null, mas: null },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
    [ctx, version, pago, deudas],
  );
  const total = deudas.reduce((s, d) => s + d.saldo, 0);
  const hoy = ctx.reloj.hoy();

  if (deudas.length === 0) {
    return (
      <Pantalla
        testID="pantalla-deudas"
        bordes={['left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <PlacaSeccion titulo={TITULO} partes={['No debes nada.']} testIDTitulo="deudas-resultado" />
        <EstadoVacio icono="palomita" texto={TEXTO_VACIO} testID="deudas-vacio">
          <Boton
            testID="deudas-agregar"
            variante="secundario"
            etiqueta={BTN_AGREGAR_CREDITO}
            alPresionar={alAgregarCredito}
          />
        </EstadoVacio>
      </Pantalla>
    );
  }

  const varias = deudas.length > 1;
  const plan = v?.estrategias[forma] ?? null;
  const sinTasa = deudas.filter((d) => d.tasaAnualBp === null);
  const extra = plan && mas ? textoPagarMas(plan, mas.estrategias[forma], EXTRA) : null;
  const diferencia = v ? textoDiferencia(v) : null;
  const terminan = plan && plan.liquidadas.length > 0 ? plan.liquidadas : null;
  const mesDe = new Map((terminan ?? []).map((l) => [l.id, l.mes]));
  const enOrden = terminan ? terminan.flatMap((l) => deudas.filter((d) => d.id === l.id)) : deudas;
  return (
    <Pantalla
      testID="pantalla-deudas"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaSeccion
        titulo={TITULO}
        partes={partesPlan(v, total, forma)}
        testIDTitulo="deudas-resultado"
        testIDNombre="deudas-titulo"
      >
        {v && plan?.meses != null ? (
          <Caminos v={v} forma={forma} varias={varias} ancho={width - margenPantalla * 2} hoy={hoy} />
        ) : null}
        <Text
          testID="deudas-nota"
          style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}
        >
          {NOTA}
        </Text>
      </PlacaSeccion>

      <CampoMonto
        key={referencia}
        testID="deudas-pago"
        etiqueta={ETIQUETA_PAGO}
        valorInicial={pago}
        alCambiar={setEscrito}
      />

      {v && varias ? (
        <View
          testID="deudas-formas"
          accessibilityRole="radiogroup"
          accessibilityLabel={PREGUNTA_FORMA}
          style={{ gap: espacio.m }}
        >
          <Texto variante="subtitulo" accessibilityRole="header">
            {PREGUNTA_FORMA}
          </Texto>
          {FORMAS.map((f) => (
            <TarjetaForma
              key={f}
              forma={f}
              v={v}
              activa={f === forma}
              alElegir={() => {
                golpe('eleccion');
                setForma(f);
              }}
            />
          ))}
        </View>
      ) : null}
      {diferencia ? <Dicho texto={diferencia} testID="deudas-diferencia" /> : null}
      {extra ? <Dicho texto={extra} testID="deudas-pagar-mas" /> : null}

      <Grupo titulo={terminan ? TITULO_ORDEN : TITULO_TUS_DEUDAS} testID="deudas-orden">
        {enOrden.map((d) => {
          const mes = mesDe.get(d.id);
          return (
            <Fila
              key={d.id}
              testID={`deuda-${d.id}`}
              {...caraDeuda(d)}
              titulo={d.nombre}
              apoyo={mes === undefined ? apoyoDeuda(d) : `En ${mesFinal(hoy, mes)}`}
              valor={formatearCentavos(d.saldo)}
              tonoValor="normal"
              alPresionar={() => alAbrirDeuda(d)}
            />
          );
        })}
      </Grupo>
      {sinTasa.length > 0 ? (
        <Grupo titulo={TITULO_SIN_TASA} testID="deudas-sin-tasa">
          {sinTasa.map((d) => (
            <Fila
              key={d.id}
              testID={`deuda-sin-tasa-${d.id}`}
              icono="porcentaje"
              familia="antojos"
              titulo={d.nombre}
              apoyo={APOYO_SIN_TASA}
              alPresionar={() => alAbrirDeuda(d)}
            />
          ))}
        </Grupo>
      ) : null}
      <Boton
        testID="deudas-agregar"
        variante="texto"
        ancho="contenido"
        etiqueta={BTN_AGREGAR_CREDITO}
        alPresionar={alAgregarCredito}
      />
    </Pantalla>
  );
}

function Dicho({ texto, testID }: { texto: string; testID: string }) {
  return (
    <Texto testID={testID} accessibilityLabel={etiquetaHablada(texto)}>
      {texto}
    </Texto>
  );
}

const ALTO_CAMINO = 26;

/** Un camino por forma, a la misma escala: cada perla es una deuda que se termina; la última, el final. */
function Caminos({
  v,
  forma,
  varias,
  ancho,
  hoy,
}: {
  v: VistaPlanDeudas;
  forma: Forma;
  varias: boolean;
  ancho: number;
  hoy: PlainDate;
}) {
  const h = heroeDia[useTema().esquema];
  const formas = varias ? FORMAS : [forma];
  const largo = Math.max(1, ...formas.map((f) => v.estrategias[f].meses ?? 0));
  const x = (mes: number) => 9 + (mes / largo) * (ancho - 18);
  return (
    <View testID="deudas-caminos" style={{ gap: espacio.m }}>
      {formas.map((f) => {
        const p = v.estrategias[f];
        if (p.meses === null) return null;
        const activa = f === forma;
        const texto = `${varias ? `${NOMBRE_FORMA[f]}: ` : 'Terminas en '}${mesFinal(hoy, p.meses)}`;
        const linea = activa ? h.entra : h.textoSecundario;
        return (
          <View
            key={f}
            accessible
            accessibilityLabel={etiquetaHablada(
              `${texto}. ${p.liquidadas
                .map((l) => `${v.deudas.find((d) => d.id === l.id)?.nombre ?? ''} en ${duracion(l.mes)}`)
                .join('. ')}`,
            )}
          >
            <Text
              style={{
                fontFamily: FUENTE,
                fontSize: 15,
                lineHeight: 21,
                fontWeight: activa ? '600' : '400',
                color: activa ? h.texto : h.textoSecundario,
              }}
            >
              {texto}
            </Text>
            <Svg width={ancho} height={ALTO_CAMINO}>
              <Line
                x1={x(0)}
                x2={x(largo)}
                y1={ALTO_CAMINO / 2}
                y2={ALTO_CAMINO / 2}
                stroke={h.linea}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Line
                x1={x(0)}
                x2={x(p.meses)}
                y1={ALTO_CAMINO / 2}
                y2={ALTO_CAMINO / 2}
                stroke={linea}
                strokeOpacity={activa ? 1 : 0.7}
                strokeWidth={activa ? 4 : 2}
                strokeLinecap="round"
              />
              {p.liquidadas.map((l) => {
                const ultima = l.mes === p.meses;
                return (
                  <Circle
                    key={l.id}
                    cx={x(l.mes)}
                    cy={ALTO_CAMINO / 2}
                    r={ultima ? 8 : 6}
                    fill={ultima && activa ? oro.sobreOscuro : h.fondo}
                    stroke={ultima && activa ? oro.sobreOscuro : linea}
                    strokeWidth={2.5}
                  />
                );
              })}
            </Svg>
          </View>
        );
      })}
    </View>
  );
}

/** Una de las dos formas, elegible: qué es, cuánto tarda y cuánto cuesta. */
function TarjetaForma({
  forma,
  v,
  activa,
  alElegir,
}: {
  forma: Forma;
  v: VistaPlanDeudas;
  activa: boolean;
  alElegir: () => void;
}) {
  const { c } = useTema();
  const plan = v.estrategias[forma];
  const tiempo = plan.meses === null ? null : duracion(plan.meses);
  const costo = textoIntereses(plan, v.sinTasa.length > 0);
  return (
    <Pressable
      testID={`deudas-forma-${forma}`}
      onPress={alElegir}
      accessibilityRole="radio"
      accessibilityState={{ checked: activa }}
      accessibilityLabel={etiquetaHablada(
        [NOMBRE_FORMA[forma], EXPLICA_FORMA[forma], tiempo, costo].filter(Boolean).join('. '),
      )}
      style={({ pressed }) => ({
        minHeight: OBJETIVO_TACTIL_MIN,
        padding: espacio.l,
        gap: espacio.xs,
        borderRadius: radio.l,
        borderWidth: activa ? 2 : 1,
        // Mismo tamaño elegida o no.
        margin: activa ? 0 : 1,
        borderColor: activa ? c.acento : c.borde,
        backgroundColor: pressed ? c.superficieAlterna : c.superficie,
      })}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ gap: espacio.xs }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          <Texto variante="cuerpoFuerte" style={{ flex: 1 }}>
            {NOMBRE_FORMA[forma]}
          </Texto>
          {activa ? <Icono nombre="palomita" color={c.acento} tamano={20} grosor={2.4} /> : null}
        </View>
        <Texto variante="secundario" tono="secundario">
          {EXPLICA_FORMA[forma]}
        </Texto>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: espacio.s }}
        >
          {tiempo ? <Texto variante="cuerpoFuerte">{tiempo}</Texto> : null}
          <Texto>{costo}</Texto>
        </View>
      </View>
    </Pressable>
  );
}
