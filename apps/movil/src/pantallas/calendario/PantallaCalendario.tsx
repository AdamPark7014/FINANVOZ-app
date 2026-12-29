import { partes, type PlainDate } from '@cartera/core';
import { useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { calendario, pronosticar, type DiaCalendario, type EventoPronostico } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  espacio,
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
import { CuadroFecha, LADO_CUADRO_FECHA } from '../cuentas/CuadroFecha';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { partesPronostico } from '../planear/textos';
import {
  apoyoEvento,
  caraEvento,
  DIAS,
  etiquetaCasilla,
  ETIQUETA_ANTERIOR,
  ETIQUETA_SIGUIENTE,
  inicioDeMes,
  LETRAS_DIAS,
  LEYENDA_CORTO,
  LEYENDA_ENTRA,
  LEYENDA_SALE,
  mesesDe,
  montoEvento,
  NOTA,
  NOTA_APROXIMADA,
  rangoDelDia,
  saldoDelDia,
  semanasDe,
  TEXTO_DIA_LIBRE,
  TITULO,
  tituloAgenda,
  tituloDia,
  tituloEvento,
  tituloMes,
} from './textos';

/**
 * Plan › Calendario (`calendario(pronosticar(...))`, E20): el mes con lo que entra y sale cada día; al tocar uno, cuánto
 * tendrías al terminarlo y qué pagos caen. Solo lee.
 */
export function PantallaCalendario() {
  const h = heroeDia[useTema().esquema];
  const { width } = useWindowDimensions();
  const { ctx, version } = useSesion();
  const { p, dias, meses } = useMemo(() => {
    const pronostico = pronosticar(ctx, DIAS);
    const lista = calendario(pronostico);
    return { p: pronostico, dias: new Map(lista.map((d) => [d.fecha, d])), meses: mesesDe(lista) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
  }, [ctx, version]);
  const [elegido, setElegido] = useState<PlainDate>(p.hoy);
  const [mes, setMes] = useState<PlainDate>(() => inicioDeMes(p.hoy));
  const i = meses.indexOf(mes);
  const irA = (n: number) => {
    const otro = meses[n];
    if (!otro) return;
    golpe('eleccion');
    setMes(otro);
  };
  const dia = dias.get(elegido) ?? dias.get(p.hoy);
  const agenda = [...dias.values()].filter((d) => d.eventos.length > 0 && inicioDeMes(d.fecha) === mes);
  // Alineada al margen de la pantalla; donde la casilla mide menos de 48, `hitSlop` completa el toque.
  const lado = Math.floor((width - margenPantalla * 2) / 7);
  return (
    <Pantalla
      testID="pantalla-calendario"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaSeccion
        titulo={TITULO}
        partes={partesPronostico(p)}
        testIDTitulo="calendario-resultado"
        testIDNombre="calendario-titulo"
      >
        <View style={{ gap: espacio.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Flecha
              etiqueta={ETIQUETA_ANTERIOR}
              hacia="atras"
              apagada={i <= 0}
              alPresionar={() => irA(i - 1)}
              testID="calendario-anterior"
            />
            <Text
              testID="calendario-mes"
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{
                flex: 1,
                textAlign: 'center',
                fontFamily: FUENTE,
                fontSize: 17,
                lineHeight: 24,
                fontWeight: '600',
                color: h.texto,
              }}
            >
              {tituloMes(mes)}
            </Text>
            <Flecha
              etiqueta={ETIQUETA_SIGUIENTE}
              hacia="adelante"
              apagada={i >= meses.length - 1}
              alPresionar={() => irA(i + 1)}
              testID="calendario-siguiente"
            />
          </View>
          <View style={{ alignItems: 'center' }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ flexDirection: 'row' }}
            >
              {LETRAS_DIAS.map((l, n) => (
                <Text
                  key={n}
                  style={{
                    width: lado,
                    textAlign: 'center',
                    fontFamily: FUENTE,
                    fontSize: 13,
                    lineHeight: 20,
                    color: h.textoSecundario,
                  }}
                >
                  {l}
                </Text>
              ))}
            </View>
            {semanasDe(mes).map((semana, s) => (
              <View key={s} style={{ flexDirection: 'row' }}>
                {semana.map((fecha, n) => (
                  <Casilla
                    key={fecha ?? `v${n}`}
                    fecha={fecha}
                    d={fecha ? (dias.get(fecha) ?? null) : null}
                    hoy={p.hoy}
                    lado={lado}
                    elegida={fecha === dia?.fecha}
                    alElegir={(f) => {
                      golpe('eleccion');
                      setElegido(f);
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
          <Leyenda corto={p.escenarios.base.primer_negativo !== null} />
        </View>
        <Text
          testID="calendario-nota"
          style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}
        >
          {p.suficiente ? NOTA : NOTA_APROXIMADA}
        </Text>
      </PlacaSeccion>

      {dia ? <DiaElegido d={dia} hoy={p.hoy} /> : null}

      {agenda.length > 0 ? (
        <SeccionAbierta titulo={tituloAgenda(mes)} testID="calendario-agenda">
          <Grupo sangria={LADO_CUADRO_FECHA}>
            {agenda.flatMap((d) =>
              d.eventos.map((e, n) => (
                <FilaEvento key={`${d.fecha}-${n}`} e={e} fecha={d.fecha} hoy={p.hoy} />
              )),
            )}
          </Grupo>
        </SeccionAbierta>
      ) : null}
    </Pantalla>
  );
}

function Flecha({
  etiqueta,
  hacia,
  apagada,
  alPresionar,
  testID,
}: {
  etiqueta: string;
  hacia: 'atras' | 'adelante';
  apagada: boolean;
  alPresionar: () => void;
  testID: string;
}) {
  const h = heroeDia[useTema().esquema];
  return (
    <Pressable
      testID={testID}
      onPress={alPresionar}
      disabled={apagada}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: apagada }}
      style={({ pressed }) => ({
        width: OBJETIVO_TACTIL_MIN,
        height: OBJETIVO_TACTIL_MIN,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: apagada ? 0.3 : pressed ? 0.6 : 1,
      })}
    >
      <View style={{ transform: [{ rotate: hacia === 'atras' ? '180deg' : '0deg' }] }}>
        <Icono nombre="chevronDerecha" color={h.texto} tamano={20} grosor={2.2} />
      </View>
    </Pressable>
  );
}

/** Un día del mes: su número y, abajo, una barra si entra dinero y un punto si sale. Fuera del pronóstico, apagado. */
function Casilla({
  fecha,
  d,
  hoy,
  lado,
  elegida,
  alElegir,
}: {
  fecha: PlainDate | null;
  d: DiaCalendario | null;
  hoy: PlainDate;
  lado: number;
  elegida: boolean;
  alElegir: (fecha: PlainDate) => void;
}) {
  const h = heroeDia[useTema().esquema];
  const alto = Math.max(OBJETIVO_TACTIL_MIN, lado);
  if (!fecha) return <View style={{ width: lado }} />;
  const numero = (color: string, fuerte: boolean) => (
    <Text
      style={{
        fontFamily: FUENTE,
        fontSize: 16,
        lineHeight: 21,
        fontWeight: fuerte ? '600' : '400',
        color,
        fontVariant: ['tabular-nums'],
      }}
    >
      {partes(fecha).dia}
    </Text>
  );
  if (!d) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: lado,
          minHeight: alto,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.45,
        }}
      >
        {numero(h.textoSecundario, false)}
        <View style={{ height: 8 }} />
      </View>
    );
  }
  const corto = d.saldos.base < 0;
  const tinta = elegida ? h.fondo : corto ? h.faltante : h.texto;
  return (
    <Pressable
      testID={`dia-${fecha}`}
      onPress={() => alElegir(fecha)}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      accessibilityLabel={etiquetaHablada(etiquetaCasilla(d, hoy))}
      style={({ pressed }) => ({
        width: lado,
        minHeight: alto,
        padding: 2,
        opacity: pressed ? 0.7 : 1,
      })}
      hitSlop={{
        left: Math.max(0, (OBJETIVO_TACTIL_MIN - lado) / 2),
        right: Math.max(0, (OBJETIVO_TACTIL_MIN - lado) / 2),
      }}
    >
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radio.m,
          borderWidth: 1.5,
          borderColor: fecha === hoy ? oro.sobreOscuro : 'transparent',
          backgroundColor: elegida ? h.texto : 'transparent',
        }}
      >
        {numero(tinta, elegida || corto || fecha === hoy)}
        <View style={{ height: 8, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          {d.eventos.some((e) => e.monto > 0) ? (
            <Marca tipo="entra" color={elegida ? h.fondo : h.entra} />
          ) : null}
          {d.eventos.some((e) => e.monto < 0) ? (
            <Marca tipo="sale" color={elegida ? h.fondo : h.textoSecundario} />
          ) : null}
          {corto ? <Marca tipo="corto" color={elegida ? h.fondo : h.faltante} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Tres figuras distintas, no solo tres colores: barra, punto y rombo. */
function Marca({ tipo, color }: { tipo: 'entra' | 'sale' | 'corto'; color: string }) {
  return tipo === 'entra' ? (
    <View style={{ width: 11, height: 4, borderRadius: 2, backgroundColor: color }} />
  ) : tipo === 'sale' ? (
    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
  ) : (
    <View style={{ width: 6, height: 6, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
  );
}

/** Lo de «Te faltaría» solo si algún día pasa. */
function Leyenda({ corto }: { corto: boolean }) {
  const h = heroeDia[useTema().esquema];
  const items = [
    ['entra', LEYENDA_ENTRA, h.entra],
    ['sale', LEYENDA_SALE, h.textoSecundario],
    ...(corto ? [['corto', LEYENDA_CORTO, h.faltante] as const] : []),
  ] as const;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espacio.l, rowGap: espacio.xs }}
    >
      {items.map(([tipo, texto, color]) => (
        <View key={tipo} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          <Marca tipo={tipo} color={color} />
          <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}>
            {texto}
          </Text>
        </View>
      ))}
    </View>
  );
}

function DiaElegido({ d, hoy }: { d: DiaCalendario; hoy: PlainDate }) {
  const saldo = saldoDelDia(d);
  const rango = rangoDelDia(d);
  const cifra = formatearCentavos(saldo.monto, 'pesos');
  return (
    <View testID="calendario-dia" style={{ gap: espacio.m }}>
      <View style={{ gap: espacio.xs }}>
        <Texto variante="subtitulo" accessibilityRole="header" testID="calendario-dia-titulo">
          {tituloDia(d.fecha, hoy)}
        </Texto>
        <Texto
          testID="calendario-dia-saldo"
          accessibilityLiveRegion="polite"
          accessibilityLabel={etiquetaHablada(`${saldo.texto} ${cifra}`)}
        >
          {`${saldo.texto} `}
          <Texto variante="cuerpoFuerte" tono={saldo.falta ? 'faltante' : 'normal'}>
            {cifra}
          </Texto>
        </Texto>
        {rango ? (
          <Texto
            variante="secundario"
            tono="secundario"
            testID="calendario-dia-rango"
            accessibilityLabel={etiquetaHablada(rango)}
          >
            {rango}
          </Texto>
        ) : null}
      </View>
      {d.eventos.length > 0 ? (
        <Grupo>
          {d.eventos.map((e, n) => (
            <FilaEvento key={n} e={e} hoy={hoy} />
          ))}
        </Grupo>
      ) : (
        <Texto variante="secundario" tono="secundario" testID="calendario-dia-libre">
          {TEXTO_DIA_LIBRE}
        </Texto>
      )}
    </View>
  );
}

/** Un pago o ingreso; con `fecha`, el cuadro del día a la izquierda (la agenda del mes). */
function FilaEvento({ e, fecha, hoy }: { e: EventoPronostico; fecha?: PlainDate; hoy: PlainDate }) {
  const titulo = tituloEvento(e);
  const apoyo = apoyoEvento(e);
  const monto = montoEvento(e);
  const cuando = fecha ? tituloDia(fecha, hoy) : null;
  return (
    <Fila
      {...(fecha ? { inicio: <CuadroFecha fecha={fecha} /> } : caraEvento(e))}
      titulo={titulo}
      apoyo={apoyo}
      tonoApoyo={e.vencido ? 'faltante' : 'secundario'}
      valor={monto}
      tonoValor={e.monto > 0 ? 'acento' : 'normal'}
      etiquetaAccesible={etiquetaHablada(
        [
          cuando,
          `${titulo}, ${e.monto > 0 ? 'entran' : 'salen'} ${formatearCentavos(Math.abs(e.monto))}`,
          apoyo,
        ]
          .filter((x) => x !== null)
          .join('. '),
      )}
    />
  );
}
