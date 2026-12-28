import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  espacio,
  formatearCentavos,
  FUENTE,
  heroeDia,
  Icono,
  OBJETIVO_TACTIL_MIN,
  Pantalla,
  radio,
  Texto,
  useTema,
} from '../../ui';
import { anunciar } from '../../ui/anunciar';
import { Fila, Grupo } from '../../ui/componentes/Lista';
import { UltimosMovimientos } from '../asistente/UltimosMovimientos';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import { buscarTodo, pantallasComunes, type Destino, type Disponibles, type Hallazgo } from './indice';
import {
  AYUDA_VACIO,
  EJEMPLO_CAMPO,
  ETIQUETA_BORRAR,
  ETIQUETA_CAMPO,
  FRASE_BUSCAR,
  NOTA_LIMITE,
  textoCuantos,
  textoSinResultados,
  TITULO_DINERO,
  TITULO_IR,
  TITULO_MOVIMIENTOS,
  TITULO_PERSONAS,
  TITULO_PLAN,
} from './textos';

/** Cuánto se espera después de la última letra para decir cuántos resultados hay. */
const ESPERA_ANUNCIO_MS = 700;

/** Buscador de toda la app: movimientos, cuentas, personas, metas, presupuestos, pagos fijos y pantallas. */
export function PantallaBuscar({
  disponibles,
  alAbrir,
  alVerMovimiento,
}: {
  disponibles: Disponibles;
  alAbrir: (destino: Destino) => void;
  alVerMovimiento: (transaccionId: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const buscado = useDeferredValue(texto).trim();
  const { ctx, version } = useSesion();
  // No es `useVista`: esa solo relee tras una escritura, y aquí también cambia lo buscado.
  const r = useMemo(
    () => buscarTodo(ctx, buscado, disponibles),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
    [ctx, version, buscado, disponibles],
  );
  const hoy = useVista((x) => x.reloj.hoy());
  const anuncio = r ? textoCuantos(r.total, buscado) : null;
  useEffect(() => {
    if (!anuncio) return;
    const t = setTimeout(() => anunciar(anuncio), ESPERA_ANUNCIO_MS);
    return () => clearTimeout(t);
  }, [anuncio, buscado]);

  return (
    <Pantalla
      testID="pantalla-buscar"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={{ gap: espacio.xl, paddingTop: 0 }}
    >
      <PlacaSeccion partes={FRASE_BUSCAR} testIDTitulo="buscar-titulo">
        <Campo valor={texto} alCambiar={setTexto} />
      </PlacaSeccion>
      {!r ? (
        <Seccion
          titulo={TITULO_IR}
          testID="buscar-comunes"
          filas={pantallasComunes(disponibles)}
          alAbrir={alAbrir}
        />
      ) : r.total === 0 ? (
        <View testID="buscar-vacio" style={{ gap: espacio.s }}>
          <Texto variante="subtitulo">{textoSinResultados(buscado)}</Texto>
          <Texto tono="secundario">{AYUDA_VACIO}</Texto>
        </View>
      ) : (
        <>
          <Seccion titulo={TITULO_DINERO} testID="buscar-dinero" filas={r.dinero} alAbrir={alAbrir} />
          <Seccion titulo={TITULO_PERSONAS} testID="buscar-personas" filas={r.personas} alAbrir={alAbrir} />
          <Seccion titulo={TITULO_PLAN} testID="buscar-plan" filas={r.plan} alAbrir={alAbrir} />
          <Seccion titulo={TITULO_IR} testID="buscar-pantallas" filas={r.pantallas} alAbrir={alAbrir} />
          {r.movimientos.length > 0 ? (
            <View testID="buscar-movimientos" style={{ gap: espacio.xs }}>
              <Texto variante="subtitulo" accessibilityRole="header">
                {TITULO_MOVIMIENTOS}
              </Texto>
              <UltimosMovimientos dias={r.movimientos} hoy={hoy} alAbrir={alVerMovimiento} />
              {r.hayMas ? (
                <Texto variante="secundario" tono="secundario" testID="buscar-hay-mas">
                  {NOTA_LIMITE}
                </Texto>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}

function Seccion({
  titulo,
  filas,
  alAbrir,
  testID,
}: {
  titulo: string;
  filas: readonly Hallazgo[];
  alAbrir: (destino: Destino) => void;
  testID: string;
}) {
  if (filas.length === 0) return null;
  return (
    <View testID={testID} style={{ gap: espacio.m }}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {titulo}
      </Texto>
      <Grupo>
        {filas.map((f) => (
          <Fila
            key={f.clave}
            testID={`buscar-fila-${f.clave}`}
            titulo={f.titulo}
            apoyo={f.apoyo ?? null}
            valor={f.monto !== undefined ? formatearCentavos(f.monto) : null}
            icono={f.icono}
            familia={f.familia}
            alPresionar={() => alAbrir(f.destino)}
          />
        ))}
      </Grupo>
    </View>
  );
}

function Campo({ valor, alCambiar }: { valor: string; alCambiar: (t: string) => void }) {
  const h = heroeDia[useTema().esquema];
  return (
    <View
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espacio.s,
        paddingLeft: espacio.l,
        paddingRight: espacio.xs,
        borderRadius: radio.xl,
        borderWidth: 1,
        borderColor: h.textoSecundario,
        backgroundColor: h.pastilla,
      }}
    >
      <Icono nombre="buscar" color={h.textoSecundario} tamano={20} />
      <TextInput
        testID="campo-buscar"
        value={valor}
        onChangeText={alCambiar}
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        maxLength={80}
        placeholder={EJEMPLO_CAMPO}
        placeholderTextColor={h.textoSecundario}
        selectionColor={h.entra}
        accessibilityLabel={ETIQUETA_CAMPO}
        style={{ flex: 1, minHeight: OBJETIVO_TACTIL_MIN, fontFamily: FUENTE, fontSize: 17, color: h.texto }}
      />
      {valor !== '' ? (
        <Pressable
          testID="buscar-borrar"
          onPress={() => alCambiar('')}
          accessibilityRole="button"
          accessibilityLabel={ETIQUETA_BORRAR}
          style={{
            width: OBJETIVO_TACTIL_MIN,
            height: OBJETIVO_TACTIL_MIN,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre="cerrar" color={h.texto} tamano={18} />
        </Pressable>
      ) : null}
    </View>
  );
}
