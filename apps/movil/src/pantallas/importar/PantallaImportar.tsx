import type { ColumnasCsv } from '@cartera/core';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  analizarCsv,
  deshacer,
  etiquetaDiaMes,
  guardarCsv,
  listarCuentas,
  mensajeError,
  textoDeArchivoBanco,
  type AnalisisCsv,
  type LecturaImportacion,
  type RenglonImportado,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  cifraEnPalabras,
  espacio,
  EstadoVacio,
  etiquetaHablada,
  formatearCentavos,
  Icono,
  margenPantalla,
  Pantalla,
  radio,
  Tarjeta,
  Texto,
  useTema,
  type NombreIcono,
} from '../../ui';
import { Fila, Grupo } from '../../ui/componentes/Lista';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import { SeccionAbierta, TituloSeccion } from '../navegacion/TituloSeccion';
import { GrupoChips } from '../principal/Chip';
import { columnasDe } from './columnas';
import {
  ARCHIVO_VACIO,
  AVISO_SIGNO,
  avisoFechas,
  BTN_AGREGAR_CUENTA,
  BTN_CONTINUAR,
  BTN_DESHACER,
  BTN_ELEGIR,
  BTN_OTRO_ARCHIVO,
  BTN_VER,
  ERROR_LEER,
  ETIQUETA_CUENTA,
  FALTA_COLUMNAS,
  FRASE_COLUMNAS,
  FRASE_DESHECHO,
  FRASE_INICIO,
  FRASE_NADA,
  fraseHecho,
  fraseLista,
  LEYENDO,
  NOTA_NUEVOS,
  NOTA_PRIVADA,
  NOTA_REVISAR,
  notasDe,
  PAPELES,
  PASOS,
  RESPUESTAS,
  SECCION_DUDOSOS,
  SECCION_NUEVOS,
  SECCION_PASOS,
  SIN_CUENTAS,
  textoFaltan,
  textoGuardar,
  TITULO,
  tituloColumna,
  yaTienes,
  type Papel,
  type Respuesta,
} from './textos';

type Paso =
  | { readonly tipo: 'elegir' }
  | { readonly tipo: 'columnas'; readonly texto: string; readonly muestra: readonly (readonly string[])[] }
  | {
      readonly tipo: 'lista';
      readonly texto: string;
      readonly columnas: ColumnasCsv | undefined;
      readonly analisis: AnalisisCsv;
    }
  | { readonly tipo: 'hecho'; readonly agregados: number; readonly deshacer: string | null }
  | { readonly tipo: 'deshecho' };

/**
 * Los movimientos de un archivo del banco: se elige la cuenta y el archivo, se enseña siempre la lista y solo entonces
 * se guarda. El archivo se lee en el teléfono y no se conserva.
 */
export function PantallaImportar({
  cuentaInicial,
  elegirArchivo,
  alAgregarCuenta,
  alVerMovimientos,
}: {
  cuentaInicial?: string | undefined;
  /** Los bytes del archivo, o `null` si se canceló. */
  elegirArchivo: () => Promise<Uint8Array | null>;
  alAgregarCuenta: () => void;
  alVerMovimientos: (cuentaId: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const cuentas = useVista((x) => {
    const v = listarCuentas(x);
    return [
      ...v.tienes.filter((c) => c.subtipo !== 'efectivo'),
      ...v.debes.filter((d) => d.tipo === 'tarjeta'),
    ].map((c) => ({
      valor: c.id,
      etiqueta: c.nombre,
      icono: 'limiteCredito' in c ? ('tarjeta' as const) : ('banco' as const),
    }));
  });
  const [elegida, setElegida] = useState(cuentaInicial ?? null);
  // Con una sola cuenta no hay nada que preguntar.
  const cuentaId =
    cuentas.find((c) => c.valor === elegida)?.valor ??
    (cuentas.length === 1 ? (cuentas[0]?.valor ?? null) : null);
  const [paso, setPaso] = useState<Paso>({ tipo: 'elegir' });
  const [leyendo, setLeyendo] = useState(false);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);

  const mostrarLectura = (r: LecturaImportacion, texto: string, columnas?: ColumnasCsv) => {
    if (r.tipo === 'vacio') return setError(ARCHIVO_VACIO);
    setErrorBase(null);
    setPaso(
      r.tipo === 'elegir_columnas'
        ? { tipo: 'columnas', texto, muestra: r.muestra }
        : { tipo: 'lista', texto, columnas, analisis: r.analisis },
    );
  };
  const abrir = async () => {
    if (cuentaId === null) return;
    setErrorBase(null);
    setLeyendo(true);
    let bytes: Uint8Array | null = null;
    try {
      bytes = await elegirArchivo();
    } catch {
      // Falla del teléfono, sin detalle (regla 9).
      setError(ERROR_LEER);
    }
    if (bytes !== null) {
      try {
        const texto = textoDeArchivoBanco(bytes);
        mostrarLectura(analizarCsv(ctx, texto, cuentaId), texto);
      } catch (e) {
        setError(mensajeError(e));
      }
    }
    setLeyendo(false);
  };
  const otroArchivo = () => {
    setErrorBase(null);
    setPaso({ tipo: 'elegir' });
  };

  if (paso.tipo === 'columnas' && cuentaId !== null) {
    return (
      <ElegirColumnas
        muestra={paso.muestra}
        error={error}
        alListo={(columnas) => {
          try {
            mostrarLectura(analizarCsv(ctx, paso.texto, cuentaId, columnas), paso.texto, columnas);
          } catch (e) {
            setError(mensajeError(e));
          }
        }}
        alOtro={otroArchivo}
      />
    );
  }
  if (paso.tipo === 'lista' && cuentaId !== null) {
    return (
      <ListaImportar
        analisis={paso.analisis}
        error={error}
        alGuardar={(omitir, dudosos) => {
          try {
            const r = guardarCsv(ctx, paso.texto, cuentaId, { omitir, dudosos, columnas: paso.columnas });
            setErrorBase(null);
            setPaso({ tipo: 'hecho', ...r });
            refrescar();
          } catch (e) {
            setError(mensajeError(e));
          }
        }}
        alOtro={otroArchivo}
      />
    );
  }

  const hecho = paso.tipo === 'hecho' || paso.tipo === 'deshecho';
  return (
    <Pantalla
      testID="pantalla-importar"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaSeccion
        titulo={TITULO}
        partes={
          paso.tipo === 'hecho'
            ? fraseHecho(paso.agregados, paso.deshacer !== null)
            : paso.tipo === 'deshecho'
              ? FRASE_DESHECHO
              : FRASE_INICIO
        }
        testIDTitulo="importar-titulo"
      />
      {hecho ? (
        <>
          {paso.tipo === 'hecho' && paso.agregados > 0 ? (
            <Texto tono="secundario">{NOTA_REVISAR}</Texto>
          ) : null}
          <MensajeEnLinea texto={error} error testID="importar-error" />
          <View style={{ gap: espacio.m }}>
            {cuentaId !== null ? (
              <Boton
                testID="importar-ver"
                etiqueta={BTN_VER}
                alPresionar={() => alVerMovimientos(cuentaId)}
              />
            ) : null}
            {paso.tipo === 'hecho' && paso.deshacer !== null ? (
              <Boton
                testID="importar-deshacer"
                etiqueta={BTN_DESHACER}
                variante="secundario"
                alPresionar={() => {
                  try {
                    deshacer(ctx, paso.deshacer as string);
                    setErrorBase(null);
                    setPaso({ tipo: 'deshecho' });
                    refrescar();
                  } catch (e) {
                    setError(mensajeError(e));
                  }
                }}
              />
            ) : null}
            <Boton
              testID="importar-otro"
              etiqueta={BTN_OTRO_ARCHIVO}
              variante="texto"
              alPresionar={otroArchivo}
            />
          </View>
        </>
      ) : cuentas.length === 0 ? (
        <>
          <EstadoVacio icono="banco" texto={SIN_CUENTAS} testID="importar-sin-cuentas">
            <Boton
              testID="importar-agregar-cuenta"
              etiqueta={BTN_AGREGAR_CUENTA}
              alPresionar={alAgregarCuenta}
            />
          </EstadoVacio>
        </>
      ) : (
        <>
          <View style={{ gap: espacio.m }}>
            <Texto variante="cuerpoFuerte" importantForAccessibility="no" accessibilityElementsHidden>
              {ETIQUETA_CUENTA}
            </Texto>
            <GrupoChips
              opciones={cuentas}
              valor={cuentaId}
              alCambiar={setElegida}
              prefijoTestID="importar-cuenta"
              etiqueta={ETIQUETA_CUENTA}
            />
          </View>
          <SeccionAbierta titulo={SECCION_PASOS} testID="importar-pasos">
            <Grupo sangria={32} nota={NOTA_PRIVADA}>
              {PASOS.map((p, i) => (
                <Fila key={p} inicio={<Numero n={i + 1} />} titulo={p} />
              ))}
            </Grupo>
          </SeccionAbierta>
          <MensajeEnLinea texto={error} error testID="importar-error" />
          <Boton
            testID="importar-elegir"
            etiqueta={leyendo ? LEYENDO : BTN_ELEGIR}
            deshabilitado={cuentaId === null || leyendo}
            alPresionar={() => void abrir()}
          />
        </>
      )}
    </Pantalla>
  );
}

/** El número de un paso, en su círculo. */
function Numero({ n }: { n: number }) {
  const { c } = useTema();
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.iconoFondo,
      }}
    >
      <Texto variante="etiqueta" tono="acento" style={{ fontWeight: '700' }}>
        {n}
      </Texto>
    </View>
  );
}

const MAX_EJEMPLOS = 3;

function ElegirColumnas({
  muestra,
  error,
  alListo,
  alOtro,
}: {
  muestra: readonly (readonly string[])[];
  error: string | null;
  alListo: (c: ColumnasCsv) => void;
  alOtro: () => void;
}) {
  const [papeles, setPapeles] = useState<Readonly<Record<number, Papel>>>({});
  const total = Math.max(...muestra.map((f) => f.length));
  const columnas = columnasDe(papeles, muestra);
  return (
    <Pantalla
      testID="importar-columnas"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      pie={
        <Boton
          testID="importar-columnas-listo"
          etiqueta={BTN_CONTINUAR}
          deshabilitado={columnas === null}
          alPresionar={() => columnas && alListo(columnas)}
        />
      }
    >
      <PlacaSeccion titulo={TITULO} partes={FRASE_COLUMNAS} testIDTitulo="importar-titulo" />
      <Texto variante="secundario" tono="secundario">
        {FALTA_COLUMNAS}
      </Texto>
      <MensajeEnLinea texto={error} error testID="importar-error" />
      {Array.from({ length: total }, (_, i) => {
        const ejemplos = muestra.map((f) => f[i] ?? '').filter((t) => t !== '');
        if (ejemplos.length === 0) return null;
        return (
          <Tarjeta key={i}>
            <Texto variante="cuerpoFuerte" accessibilityRole="header">
              {tituloColumna(i + 1)}
            </Texto>
            <Texto variante="secundario" tono="secundario">
              {ejemplos.slice(0, MAX_EJEMPLOS).join('  ·  ')}
            </Texto>
            <GrupoChips
              opciones={PAPELES}
              valor={papeles[i] ?? 'nada'}
              alCambiar={(papel) =>
                // Cada papel va en una sola columna: marcarlo aquí lo quita de donde estaba.
                setPapeles({
                  ...Object.fromEntries(Object.entries(papeles).filter(([, p]) => p !== papel)),
                  [i]: papel,
                })
              }
              prefijoTestID={`columna-${i}`}
              etiqueta={`Qué trae la ${tituloColumna(i + 1).toLowerCase()}`}
            />
          </Tarjeta>
        );
      })}
      <Boton testID="importar-otro" etiqueta={BTN_OTRO_ARCHIVO} variante="texto" alPresionar={alOtro} />
    </Pantalla>
  );
}

function ListaImportar({
  analisis: a,
  error,
  alGuardar,
  alOtro,
}: {
  analisis: AnalisisCsv;
  error: string | null;
  alGuardar: (omitir: readonly number[], dudosos: Readonly<Record<number, Respuesta>>) => void;
  alOtro: () => void;
}) {
  const { c } = useTema();
  const [fuera, setFuera] = useState<ReadonlySet<number>>(new Set());
  const [respuestas, setRespuestas] = useState<Readonly<Record<number, Respuesta>>>({});
  const notas = useMemo(() => notasDe(a), [a]);
  // Un ícono por nota, en el orden de `notasDe`: lo que ya tenías, lo anterior a la cuenta y lo que no se entendió.
  const iconosNotas: NombreIcono[] = [
    ...(a.yaLosTenias > 0 ? (['palomita'] as const) : []),
    ...(a.anteriores > 0 ? (['reloj'] as const) : []),
    ...(a.sinLeer > 0 ? (['alerta'] as const) : []),
  ];
  const nada = a.nuevos.length === 0 && a.dudosos.length === 0;
  const faltan = a.dudosos.filter((d) => respuestas[d.indice] === undefined).length;
  const cuantos =
    a.nuevos.length - fuera.size + a.dudosos.filter((d) => respuestas[d.indice] === 'otro').length;
  const primera = (a.nuevos[0] ?? a.dudosos[0])?.fecha;

  return (
    <Pantalla
      testID="importar-lista"
      desplazable={false}
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={{ flex: 1, paddingTop: 0, paddingBottom: 0 }}
      pie={
        nada ? (
          <Boton testID="importar-otro" etiqueta={BTN_OTRO_ARCHIVO} alPresionar={alOtro} />
        ) : (
          <View style={{ gap: espacio.s }}>
            <MensajeEnLinea texto={error} error testID="importar-error" />
            {faltan > 0 ? (
              <Texto variante="secundario" tono="secundario" testID="importar-faltan">
                {textoFaltan(faltan)}
              </Texto>
            ) : null}
            <Boton
              testID="importar-guardar"
              etiqueta={textoGuardar(cuantos)}
              deshabilitado={faltan > 0}
              alPresionar={() => alGuardar([...fuera], respuestas)}
            />
          </View>
        )
      }
    >
      <FlatList
        testID="importar-movimientos"
        data={a.nuevos}
        keyExtractor={(m) => String(m.indice)}
        style={{ flex: 1, marginHorizontal: -margenPantalla }}
        contentContainerStyle={{ paddingHorizontal: margenPantalla, paddingBottom: espacio.xl }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: c.borde, opacity: 0.6, marginLeft: 40 }} />
        )}
        ListHeaderComponent={
          <View style={{ gap: espacio.xl, paddingBottom: espacio.s }}>
            <PlacaSeccion
              titulo={TITULO}
              partes={nada ? FRASE_NADA : fraseLista(a.nuevos.length)}
              testIDTitulo="importar-titulo"
            />
            {notas.length > 0 ? (
              <View
                testID="importar-notas"
                style={{
                  gap: espacio.m,
                  padding: espacio.l,
                  borderRadius: radio.l,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: c.borde,
                  backgroundColor: c.superficie,
                }}
              >
                {notas.map((n, i) => (
                  <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
                    <Icono
                      nombre={iconosNotas[i] ?? 'palomita'}
                      color={c.textoSecundario}
                      tamano={18}
                      grosor={2}
                    />
                    <Texto variante="secundario" tono="secundario" style={{ flex: 1 }}>
                      {n}
                    </Texto>
                  </View>
                ))}
              </View>
            ) : null}
            {!nada && a.fechasDudosas && primera ? (
              <Aviso texto={avisoFechas(primera)} testID="importar-aviso-fechas" />
            ) : null}
            {!nada && a.signoDudoso ? <Aviso texto={AVISO_SIGNO} testID="importar-aviso-signo" /> : null}
            {a.dudosos.length > 0 ? (
              <View testID="importar-dudosos" style={{ gap: espacio.l }}>
                <TituloSeccion titulo={SECCION_DUDOSOS} />
                {a.dudosos.map((d) => (
                  <View key={d.indice} style={{ gap: espacio.s }}>
                    <Datos m={d} />
                    <Texto variante="secundario" tono="secundario">
                      {yaTienes(d.existente)}
                    </Texto>
                    <GrupoChips
                      opciones={RESPUESTAS}
                      valor={respuestas[d.indice] ?? null}
                      alCambiar={(v) => setRespuestas({ ...respuestas, [d.indice]: v })}
                      prefijoTestID={`dudoso-${d.indice}`}
                      etiqueta={`${d.descripcion}: ¿es el mismo?`}
                    />
                  </View>
                ))}
              </View>
            ) : null}
            {a.nuevos.length > 0 ? (
              <View style={{ gap: espacio.xs }}>
                <TituloSeccion titulo={SECCION_NUEVOS} />
                <Texto variante="secundario" tono="secundario">
                  {NOTA_NUEVOS}
                </Texto>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item: m }) => {
          const va = !fuera.has(m.indice);
          return (
            <Pressable
              testID={`importar-fila-${m.indice}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: va }}
              accessibilityLabel={hablado(m)}
              onPress={() => {
                const otra = new Set(fuera);
                if (va) otra.add(m.indice);
                else otra.delete(m.indice);
                setFuera(otra);
              }}
              style={({ pressed }) => ({
                minHeight: 60,
                flexDirection: 'row',
                alignItems: 'center',
                gap: espacio.m,
                paddingVertical: espacio.s,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: radio.s,
                  borderWidth: 2,
                  borderColor: va ? c.acento : c.borde,
                  backgroundColor: va ? c.acento : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {va ? <Icono nombre="palomita" color={c.sobreAcento} tamano={16} /> : null}
              </View>
              <Datos m={m} apagado={!va} />
            </Pressable>
          );
        }}
      />
    </Pantalla>
  );
}

const conSigno = (m: RenglonImportado) => (m.sentido === 'salida' ? -m.monto : m.monto);
const hablado = (m: RenglonImportado) =>
  etiquetaHablada(`${m.descripcion}, ${etiquetaDiaMes(m.fecha)}, ${cifraEnPalabras(conSigno(m))}`);

/** El renglón del archivo: qué dice, qué día y cuánto; lo que entra va en verde y con su signo. */
function Datos({ m, apagado = false }: { m: RenglonImportado; apagado?: boolean }) {
  const { c } = useTema();
  const entra = m.sentido === 'entrada';
  return (
    <View
      accessible
      accessibilityLabel={hablado(m)}
      style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: espacio.m }}
    >
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 140 }}>
        <Texto variante="cuerpoFuerte" {...(apagado ? { tono: 'secundario' } : {})}>
          {m.descripcion}
        </Texto>
        <Texto variante="secundario" tono="secundario">
          {etiquetaDiaMes(m.fecha)}
        </Texto>
      </View>
      <Texto
        variante="cuerpoFuerte"
        style={{
          fontVariant: ['tabular-nums'],
          color: apagado ? c.textoSecundario : entra ? c.acentoTexto : c.texto,
          ...(apagado ? { textDecorationLine: 'line-through' } : {}),
        }}
      >
        {`${entra ? '+' : '−'}${formatearCentavos(m.monto)}`}
      </Texto>
    </View>
  );
}

function Aviso({ texto, testID }: { texto: string; testID: string }) {
  const { c } = useTema();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        gap: espacio.m,
        padding: espacio.l,
        borderRadius: radio.l,
        backgroundColor: c.superficieAlterna,
      }}
    >
      <Icono nombre="alerta" color={c.texto} tamano={20} />
      <Texto style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}
