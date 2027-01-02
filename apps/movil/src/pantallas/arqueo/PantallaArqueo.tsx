import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { Pressable, Text, View, type TextStyle } from 'react-native';
import {
  calcularArqueo,
  confirmarArqueo,
  listarCuentas,
  prepararArqueo,
  type CalculoArqueo,
  type RespuestaSobrante,
  type VistaArqueo,
} from '../../servicios';
import { useAnalitica } from '../../sesion/ProveedorAnalitica';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  Icono,
  CampoMonto,
  Cifra,
  espacio,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  heroeDia,
  OBJETIVO_TACTIL_MIN,
  Pantalla,
  radio,
  Tarjeta,
  Texto,
  useTema,
} from '../../ui';
import { useAnunciarEnIos } from '../avisos/anunciar';
import { GrupoChips, OCULTAR_ETIQUETA_VISIBLE } from '../principal/Chip';
import { Grupo } from '../../ui/componentes/Lista';
import { EstadoVacio } from '../principal/EstadoVacio';
import { mensajeError } from '../principal/textos';
import {
  ACCESIBILIDAD_CERRAR,
  ACCESIBILIDAD_LISTO,
  CAMBIAR,
  CERRAR,
  CONFIRMAR,
  CONTINUAR,
  ETIQUETA_TARJETA_CONTEO_LISTO,
  PISTA_CALCULAR,
  PISTA_CAMBIAR_CANTIDAD,
  PISTA_CAMBIAR_MARCADOS,
  PISTA_CASILLA_GASTO,
  PISTA_CERRAR,
  PISTA_CONFIRMAR,
  PISTA_CONTINUAR,
  PISTA_GRUPO_PROPUESTA,
  PISTA_GRUPO_SOBRANTE,
  PISTA_LISTO,
  PISTA_MONTO_TRAES,
  PISTA_PASO_MARCAR,
  PISTA_TARJETA_CONTEO_LISTO,
  ETIQUETA_MONTO_TRAES,
  ETIQUETA_OTRA_CANTIDAD,
  ETIQUETA_QUIEN_TE_PAGO,
  LISTO,
  etiquetaAccesibleCasillaGasto,
  etiquetaCasillaGasto,
  etiquetaChipExacto,
  etiquetaExacto,
  mensajeCuadra,
  mensajeEfectivoQuedo,
  mensajeSumaPropuesta,
  OPCIONES_SOBRANTE,
  etiquetaVacioSinEfectivo,
  PASO_MARCAR_AYUDA,
  PASO_MARCAR_TITULO,
  TEXTO_SIN_CUENTA_EFECTIVO,
  TITULO,
  textoDeberiasTraer,
  textoFaltante,
  textoResumenMarcados,
  textoResumenTraes,
  textoSobrante,
  TOTAL,
} from './textos';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../navegacion/PlacaDetalle';

type Paso = 'marcar' | 'cantidad' | 'resultado';

/** Casilla del paso 1 con pista TalkBack (no tocar `onboarding/componentes`). */
function CasillaGastoArqueo({
  etiqueta,
  etiquetaAccesible,
  valor,
  alCambiar,
  testID,
}: {
  etiqueta: string;
  etiquetaAccesible: string;
  valor: boolean;
  alCambiar: (valor: boolean) => void;
  testID: string;
}) {
  const { c } = useTema();
  return (
    <Pressable
      testID={testID}
      onPress={() => alCambiar(!valor)}
      accessibilityRole="checkbox"
      accessibilityLabel={etiquetaHablada(etiquetaAccesible)}
      accessibilityHint={PISTA_CASILLA_GASTO}
      accessibilityState={{ checked: valor }}
      style={({ pressed }) => ({
        minHeight: Math.max(56, OBJETIVO_TACTIL_MIN),
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.m,
        paddingHorizontal: espacio.l,
        paddingVertical: espacio.m,
        backgroundColor: pressed ? c.superficieAlterna : 'transparent',
      })}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: radio.s,
          borderWidth: 2,
          borderColor: valor ? c.acento : c.textoSecundario,
          backgroundColor: valor ? c.acento : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {valor ? <Icono nombre="palomita" color={c.sobreAcento} tamano={15} grosor={3} /> : null}
      </View>
      <Texto
        variante="cuerpo"
        style={{ flex: 1 }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {etiqueta}
      </Texto>
    </Pressable>
  );
}

/**
 * Arqueo de efectivo (`02 §7`, E7, CA-M5-05): (1) solo con gastos por asignar de más de 24 h, "¿pagaste alguno
 * de estos en efectivo?"; (2) "Deberías traer $640. ¿Cuánto traes?"; (3) faltante con la lista editable o
 * sobrante con su pregunta. Nada se registra hasta "Confirmar".
 */
export function PantallaArqueo({
  cuentaId,
  efectivoInicial,
  alCerrar,
  mostrarCerrar = true,
}: {
  cuentaId?: string;
  /** "Traigo 300": la cantidad dicha ya escrita. */
  efectivoInicial?: Centavos;
  alCerrar: () => void;
  /** Si es false, la ruta usa la barra nativa (`PLAN-UX` 3.3); alCerrar sigue para Listo/confirm. */
  mostrarCerrar?: boolean;
}) {
  const vista = useVista((ctx) => {
    try {
      return prepararArqueo(ctx, cuentaId);
    } catch {
      return null;
    }
  });
  return (
    // Pantalla sin pestañas debajo: el pie necesita el área segura (barra de inicio del iPhone).
    <Pantalla
      testID="pantalla-arqueo"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      {mostrarCerrar ? (
        <Boton
          etiqueta={CERRAR}
          etiquetaAccesible={ACCESIBILIDAD_CERRAR}
          pista={PISTA_CERRAR}
          variante="texto"
          ancho="contenido"
          alPresionar={alCerrar}
          testID="boton-cerrar-arqueo"
        />
      ) : null}
      {vista ? (
        <Arqueo
          vista={vista}
          {...(efectivoInicial !== undefined ? { efectivoInicial } : {})}
          alCerrar={alCerrar}
        />
      ) : (
        <>
          <PlacaDetalle titulo={TITULO} testIDTitulo="arqueo-titulo" />
          <EstadoVacio
            icono="billete"
            texto={TEXTO_SIN_CUENTA_EFECTIVO}
            testID="arqueo-sin-efectivo"
            etiquetaAccesible={etiquetaVacioSinEfectivo()}
          />
        </>
      )}
    </Pantalla>
  );
}

function Arqueo({
  vista,
  efectivoInicial,
  alCerrar,
}: {
  vista: VistaArqueo;
  efectivoInicial?: Centavos;
  alCerrar: () => void;
}) {
  const { ctx, refrescar } = useSesion();
  const { c } = useTema();
  const registrarEvento = useAnalitica();
  // La vista se lee una vez: lo que se confirma es lo que se mostró.
  const [inicial] = useState(vista);
  const [paso, setPaso] = useState<Paso>(inicial.porAsignar.length > 0 ? 'marcar' : 'cantidad');
  const [marcados, setMarcados] = useState<readonly string[]>([]);
  // El chip solo elige; se calcula o se guarda con el botón de abajo ("nada se guarda hasta Confirmar").
  const [eleccion, setEleccion] = useState<'exacto' | 'otra' | null>(
    efectivoInicial !== undefined ? 'otra' : null,
  );
  const [real, setReal] = useState<Centavos | null>(efectivoInicial ?? null);
  const [calculo, setCalculo] = useState<CalculoArqueo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  useAnunciarEnIos(error ?? hecho);

  const esperado =
    inicial.saldo -
    inicial.porAsignar.filter((g) => marcados.includes(g.transaccionId)).reduce((s, g) => s + g.monto, 0);
  const preguntaCantidad = textoDeberiasTraer(esperado);
  const montoElegido = eleccion === 'exacto' ? esperado : eleccion === 'otra' ? real : null;
  // Si lo que traes es lo esperado, el botón ya guarda: dice "Confirmar"; si no, "Continuar" lleva al resultado.
  const cuadra = montoElegido !== null && montoElegido === esperado;

  const entrada = (efectivoReal: Centavos) => ({
    cuentaId: inicial.cuentaId,
    efectivoReal,
    marcados,
  });

  const confirmar = (extra: Parameters<typeof confirmarArqueo>[1] | null, mensaje: string) => {
    setError(null);
    try {
      const { hueco } = confirmarArqueo(ctx, extra ?? entrada(real ?? esperado)).calculo;
      // Solo el tipo de resultado, nunca el monto (`03 §8`).
      registrarEvento({
        nombre: 'arqueo',
        propiedades: { resultado: hueco === 0 ? 'exacto' : hueco > 0 ? 'faltante' : 'sobrante' },
      });
      setHecho(mensaje);
      refrescar();
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  const calcular = (efectivoReal: Centavos) => {
    setError(null);
    try {
      const c = calcularArqueo(ctx, entrada(efectivoReal));
      if (c.accion === 'ninguna') {
        confirmar(entrada(efectivoReal), mensajeCuadra());
        return;
      }
      setReal(efectivoReal);
      setCalculo(c);
      setPaso('resultado');
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  if (hecho) {
    return (
      <>
        <PlacaDetalle titulo={TITULO} testIDTitulo="arqueo-titulo" />
        <View
          testID="arqueo-hecho"
          accessibilityLabel={ETIQUETA_TARJETA_CONTEO_LISTO}
          accessibilityHint={PISTA_TARJETA_CONTEO_LISTO}
          accessibilityRole="summary"
        >
          <Tarjeta
            accionesAnidadas
            style={{ alignItems: 'center', paddingVertical: espacio.xxl, gap: espacio.l }}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: c.acento,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icono nombre="palomita" color={c.sobreAcento} tamano={36} grosor={2.6} />
            </View>
            <Texto
              variante="subtitulo"
              alinear="center"
              testID="arqueo-mensaje-hecho"
              importantForAccessibility="yes"
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
            >
              {hecho}
            </Texto>
            <Boton
              etiqueta={LISTO}
              etiquetaAccesible={ACCESIBILIDAD_LISTO}
              pista={PISTA_LISTO}
              alPresionar={alCerrar}
              testID="arqueo-listo"
            />
          </Tarjeta>
        </View>
      </>
    );
  }

  return (
    <>
      <PlacaDetalle titulo={TITULO} testIDTitulo="arqueo-titulo">
        {paso === 'cantidad' ? (
          <>
            <Esperado pregunta={preguntaCantidad} monto={esperado} chico={eleccion === 'otra'} />
            {eleccion === 'otra' ? (
              <CampoMonto
                enPlaca
                etiqueta={ETIQUETA_MONTO_TRAES}
                ayuda={PISTA_MONTO_TRAES}
                ayudaSoloLector
                valorInicial={real}
                alCambiar={setReal}
                autoFocus={efectivoInicial === undefined}
                testID="arqueo-monto"
              />
            ) : null}
          </>
        ) : null}
      </PlacaDetalle>
      <View style={{ gap: espacio.l }}>
        {paso === 'marcar' ? (
          <View style={{ gap: espacio.s }} testID="arqueo-paso-marcar">
            <Texto variante="subtitulo">{PASO_MARCAR_TITULO}</Texto>
            <Texto variante="secundario" tono="secundario" accessibilityHint={PISTA_PASO_MARCAR}>
              {PASO_MARCAR_AYUDA}
            </Texto>
            <Grupo sangria={26} style={{ marginVertical: espacio.s }}>
              {inicial.porAsignar.map((g) => (
                <CasillaGastoArqueo
                  key={g.transaccionId}
                  etiqueta={etiquetaCasillaGasto(g.descripcion, g.monto, g.etiqueta)}
                  etiquetaAccesible={etiquetaAccesibleCasillaGasto(g.descripcion, g.monto, g.etiqueta)}
                  valor={marcados.includes(g.transaccionId)}
                  alCambiar={(v) =>
                    setMarcados((m) =>
                      v ? [...m, g.transaccionId] : m.filter((id) => id !== g.transaccionId),
                    )
                  }
                  testID={`arqueo-marcar-${g.transaccionId}`}
                />
              ))}
            </Grupo>
            <Boton
              etiqueta={CONTINUAR}
              pista={PISTA_CONTINUAR}
              alPresionar={() => setPaso('cantidad')}
              testID="arqueo-continuar"
            />
          </View>
        ) : null}

        {paso === 'cantidad' ? (
          <View style={{ gap: espacio.l }} testID="arqueo-paso-cantidad">
            {inicial.porAsignar.length > 0 ? (
              <ResumenPaso
                texto={textoResumenMarcados(marcados.length)}
                pista={PISTA_CAMBIAR_MARCADOS}
                alCambiar={() => {
                  setError(null);
                  setPaso('marcar');
                }}
                testID="arqueo-cambiar-marcar"
              />
            ) : null}
            <GrupoChips
              opciones={[
                {
                  valor: 'exacto',
                  etiqueta: etiquetaExacto(esperado),
                  etiquetaAccesible: etiquetaChipExacto(esperado),
                },
                { valor: 'otra', etiqueta: ETIQUETA_OTRA_CANTIDAD },
              ]}
              valor={eleccion}
              alCambiar={(v) => {
                setError(null);
                setEleccion(v);
              }}
              prefijoTestID="arqueo"
              etiqueta={preguntaCantidad}
            />
            {eleccion !== null ? (
              <Boton
                etiqueta={cuadra ? CONFIRMAR : CONTINUAR}
                pista={cuadra ? PISTA_CONFIRMAR : PISTA_CALCULAR}
                deshabilitado={montoElegido === null}
                alPresionar={() => montoElegido !== null && calcular(montoElegido)}
                testID="arqueo-calcular"
              />
            ) : null}
          </View>
        ) : null}

        {paso === 'resultado' && calculo ? (
          <ResumenPaso
            texto={textoResumenTraes(calculo.efectivoReal)}
            pista={PISTA_CAMBIAR_CANTIDAD}
            alCambiar={() => {
              setError(null);
              setCalculo(null);
              setPaso('cantidad');
            }}
            testID="arqueo-cambiar-cantidad"
          />
        ) : null}

        {paso === 'resultado' && calculo ? (
          calculo.hueco > 0 ? (
            <Faltante
              calculo={calculo}
              alConfirmar={(propuesta) =>
                confirmar(
                  { ...entrada(calculo.efectivoReal), propuesta },
                  mensajeEfectivoQuedo(calculo.efectivoReal),
                )
              }
            />
          ) : (
            <Sobrante
              calculo={calculo}
              alResponder={(sobrante) =>
                confirmar(
                  { ...entrada(calculo.efectivoReal), sobrante },
                  mensajeEfectivoQuedo(calculo.efectivoReal),
                )
              }
            />
          )
        ) : null}

        {error ? (
          <Texto
            variante="secundario"
            tono="faltante"
            testID="arqueo-error"
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            {error}
          </Texto>
        ) : null}
      </View>
    </>
  );
}

/** «Deberías traer $640 en efectivo. ¿Cuánto traes?», con la cantidad en grande mientras no se escribe otra. */
function Esperado({ pregunta, monto, chico }: { pregunta: string; monto: Centavos; chico: boolean }) {
  const h = heroeDia[useTema().esquema];
  const cifra = formatearCentavos(monto);
  const [antes, despues] = pregunta.split(cifra);
  // Una cantidad larga baja de tamaño para caber en un renglón también con la letra grande.
  const grande = cifra.length <= 7 ? 56 : cifra.length <= 9 ? 46 : 38;
  const frase: TextStyle = { fontFamily: FUENTE, fontSize: 17, lineHeight: 24, color: h.textoSecundario };
  const numero: TextStyle = {
    fontFamily: FUENTE,
    fontWeight: '600',
    color: h.texto,
    fontVariant: ['tabular-nums'],
  };
  return (
    <View testID="arqueo-esperado" collapsable={false} {...OCULTAR_ETIQUETA_VISIBLE}>
      {chico ? (
        <Text style={frase}>
          {antes}
          <Text style={numero}>{cifra}</Text>
          {/* La pregunta ya la hace el campo de abajo: aquí no se repite. */}
          {despues?.replace(ETIQUETA_MONTO_TRAES, '').trimEnd()}
        </Text>
      ) : (
        <>
          <Text style={frase}>{antes}</Text>
          <Text
            style={{
              ...numero,
              fontSize: grande,
              lineHeight: Math.round(grande * 1.18),
              letterSpacing: -1.6,
            }}
          >
            {`${cifra} `}
          </Text>
          <Text style={frase}>{despues?.trimStart()}</Text>
        </>
      )}
    </View>
  );
}

/** "Faltan $315. Lo repartí según tus gastos en efectivo:" con montos editables que deben sumar el faltante. */
function Faltante({
  calculo,
  alConfirmar,
}: {
  calculo: CalculoArqueo;
  alConfirmar: (propuesta: { categoria: string; monto: Centavos }[]) => void;
}) {
  const [montos, setMontos] = useState<(Centavos | null)[]>(() => calculo.propuesta.map((p) => p.monto));
  const [error, setError] = useState<string | null>(null);
  const suma = montos.reduce<number>((s, m) => s + (m ?? 0), 0);
  return (
    <View style={{ gap: espacio.s }} testID="arqueo-faltante" accessibilityLiveRegion="polite">
      <Texto variante="subtitulo" testID="arqueo-faltante-titulo" accessibilityHint={PISTA_GRUPO_PROPUESTA}>
        {textoFaltante(calculo.hueco)}
      </Texto>
      <Tarjeta accionesAnidadas>
        {calculo.propuesta.map((p, i) => (
          <CampoMonto
            key={p.categoria}
            etiqueta={p.nombre}
            valorInicial={p.monto}
            alCambiar={(m) => setMontos((xs) => xs.map((x, j) => (j === i ? m : x)))}
            testID={`arqueo-propuesta-${p.categoria}`}
          />
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Texto variante="cuerpoFuerte">{TOTAL}</Texto>
          <Cifra centavos={suma} contexto={TOTAL} testID="arqueo-propuesta-total" />
        </View>
      </Tarjeta>
      {error ? (
        <Texto
          variante="secundario"
          tono="faltante"
          testID="arqueo-error-propuesta"
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          {error}
        </Texto>
      ) : null}
      <Boton
        etiqueta={CONFIRMAR}
        pista={PISTA_CONFIRMAR}
        alPresionar={() => {
          if (suma !== calculo.hueco) {
            setError(mensajeSumaPropuesta(calculo.hueco, suma));
            return;
          }
          alConfirmar(
            calculo.propuesta
              .map((p, i) => ({ categoria: p.categoria, monto: montos[i] ?? 0 }))
              .filter((p) => p.monto > 0),
          );
        }}
        testID="arqueo-confirmar"
      />
    </View>
  );
}

type OpcionSobrante = RespuestaSobrante['tipo'];

/**
 * "Traes $15 más de lo esperado. ¿De dónde salió?" (E7-09): nunca se registra sin respuesta. Los chips solo
 * eligen (con "Me pagaron…", también quién); se guarda con "Confirmar", como dice la pista de "Cerrar".
 */
function Sobrante({
  calculo,
  alResponder,
}: {
  calculo: CalculoArqueo;
  alResponder: (r: RespuestaSobrante) => void;
}) {
  const teDeben = useVista((ctx) => listarCuentas(ctx).teDeben);
  const [opcion, setOpcion] = useState<OpcionSobrante | null>(null);
  const [personaId, setPersonaId] = useState<string | null>(null);
  const preguntaSobrante = textoSobrante(-calculo.hueco);
  const respuesta: RespuestaSobrante | null =
    opcion === null
      ? null
      : opcion === 'me_pagaron'
        ? personaId === null
          ? null
          : { tipo: 'me_pagaron', personaId }
        : ({ tipo: opcion } as RespuestaSobrante);
  return (
    <View
      style={{ gap: espacio.s }}
      testID="arqueo-sobrante"
      accessibilityLiveRegion="polite"
      accessibilityHint={PISTA_GRUPO_SOBRANTE}
    >
      <Texto variante="subtitulo" {...OCULTAR_ETIQUETA_VISIBLE}>
        {preguntaSobrante}
      </Texto>
      <GrupoChips
        opciones={[
          { valor: 'me_dieron' as OpcionSobrante, etiqueta: OPCIONES_SOBRANTE.me_dieron },
          ...(teDeben.length > 0
            ? [{ valor: 'me_pagaron' as OpcionSobrante, etiqueta: OPCIONES_SOBRANTE.me_pagaron }]
            : []),
          { valor: 'anote_de_mas' as OpcionSobrante, etiqueta: OPCIONES_SOBRANTE.anote_de_mas },
          { valor: 'no_se' as OpcionSobrante, etiqueta: OPCIONES_SOBRANTE.no_se },
        ]}
        valor={opcion}
        alCambiar={(o) => {
          setOpcion(o);
          if (o !== 'me_pagaron') setPersonaId(null);
        }}
        prefijoTestID="arqueo-sobrante"
        etiqueta={preguntaSobrante}
      />
      {opcion === 'me_pagaron' ? (
        <GrupoChips
          opciones={teDeben.map((p) => ({ valor: p.id, etiqueta: p.nombre }))}
          valor={personaId}
          alCambiar={setPersonaId}
          prefijoTestID="arqueo-persona"
          etiqueta={ETIQUETA_QUIEN_TE_PAGO}
        />
      ) : null}
      {opcion !== null ? (
        <Boton
          etiqueta={CONFIRMAR}
          pista={PISTA_CONFIRMAR}
          deshabilitado={respuesta === null}
          alPresionar={() => respuesta && alResponder(respuesta)}
          testID="arqueo-sobrante-confirmar"
        />
      ) : null}
    </View>
  );
}

/** Lo que ya contestaste en el paso anterior, con "Cambiar" para regresar sin perderlo. */
function ResumenPaso({
  texto,
  pista,
  alCambiar,
  testID,
}: {
  texto: string;
  pista: string;
  alCambiar: () => void;
  testID: string;
}) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.s }}
    >
      <Texto variante="secundario" tono="secundario" style={{ flex: 1 }} testID={`${testID}-texto`}>
        {texto}
      </Texto>
      <Boton
        etiqueta={CAMBIAR}
        etiquetaAccesible={etiquetaHablada(`${CAMBIAR}: ${texto}`)}
        pista={pista}
        variante="texto"
        ancho="contenido"
        alPresionar={alCambiar}
        testID={testID}
      />
    </View>
  );
}
