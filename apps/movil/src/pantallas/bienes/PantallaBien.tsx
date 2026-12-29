import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { deshacer, editarPartida, listarPartidas, quitarPartida } from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  CampoMonto,
  CampoTexto,
  espacio,
  EstadoVacio,
  etiquetaHablada,
  FUENTE,
  heroeDia,
  Pantalla,
  Texto,
  useTema,
} from '../../ui';
import { conAnuncio, Encabezado } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA, MarcaPlaca, PlacaDetalle, RenglonPlaca } from '../navegacion/PlacaDetalle';
import { Avisado } from '../planear/PantallaMeta';
import { tasaEnBp } from '../simulador/textos';
import {
  AVISO_VIEJO,
  AYUDA_PAGO,
  AYUDA_TASA,
  ayudaMonto,
  BTN_CANCELAR,
  BTN_COMPARAR,
  BTN_GUARDAR_CAMBIOS,
  BTN_QUITAR,
  BTN_QUITAR_SI,
  caraDe,
  cifra,
  condiciones,
  confirmacionQuitado,
  cuandoSeDijo,
  ERROR_GUARDAR,
  ERROR_PAGO,
  ERROR_TASA,
  errorMonto,
  ETIQUETA_PAGO,
  ETIQUETA_TASA,
  etiquetaMonto,
  LISTO_CAMBIOS,
  LISTO_DESHECHO,
  tasaEscrita,
  TEXTO_NO_ENCONTRADO,
  textoQuitar,
  TITULO_NO_ENCONTRADO,
} from './textos';

type Mensaje = { texto: string; error: boolean; deshacer?: string };

/** Un bien, inversión o crédito: cuánto vale o debes, cambiarlo (con «Deshacer») o quitarlo. */
export function PantallaBien({
  partidaId,
  alQuitado,
  alComparar,
}: {
  partidaId: string;
  alQuitado: (confirmacion: string) => void;
  alComparar: () => void;
}) {
  const h = heroeDia[useTema().esquema];
  const { ctx, refrescar } = useSesion();
  const p = useVista((x) => listarPartidas(x).find((v) => v.id === partidaId) ?? null);
  // `undefined` = sin tocar.
  const [monto, setMonto] = useState<Centavos | null | undefined>(undefined);
  const [tasa, setTasa] = useState<string | undefined>(undefined);
  const [pago, setPago] = useState<Centavos | null | undefined>(undefined);
  const [quitando, setQuitando] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const avisar = (m: Mensaje) => conAnuncio((t) => setMensaje(t ? m : null))(m.texto);

  if (!p) {
    return (
      <Pantalla
        testID="bien-detalle"
        bordes={['left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <Encabezado titulo={TITULO_NO_ENCONTRADO} testID="bien-detalle" placa />
        <EstadoVacio texto={TEXTO_NO_ENCONTRADO} testID="bien-detalle-no-encontrado" />
      </Pantalla>
    );
  }

  const limpiar = () => {
    setMonto(undefined);
    setTasa(undefined);
    setPago(undefined);
  };
  const cambio =
    (monto !== undefined && monto !== p.monto) ||
    (tasa !== undefined && tasa !== tasaEscrita(p.tasaAnualBp)) ||
    (pago !== undefined && pago !== p.pagoMensual);

  const guardar = () => {
    if (monto !== undefined && (monto === null || monto <= 0)) {
      return avisar({ texto: errorMonto(p.clase), error: true });
    }
    const bp = tasa === undefined ? undefined : tasaEnBp(tasa);
    if (bp === null && !(tasa === '' && p.tasaAnualBp === null)) {
      return avisar({ texto: ERROR_TASA, error: true });
    }
    if (pago !== undefined && pago !== p.pagoMensual && (pago === null || pago <= 0)) {
      return avisar({ texto: ERROR_PAGO, error: true });
    }
    try {
      const r = editarPartida(ctx, p.id, {
        ...(monto === undefined || monto === p.monto ? {} : { monto }),
        ...(bp === undefined || bp === null || bp === p.tasaAnualBp ? {} : { tasaAnualBp: bp }),
        ...(pago === undefined || pago === null || pago === p.pagoMensual ? {} : { pagoMensual: pago }),
      });
      limpiar();
      avisar({ texto: LISTO_CAMBIOS, error: false, ...(r.deshacer ? { deshacer: r.deshacer } : {}) });
      refrescar();
    } catch {
      avisar({ texto: ERROR_GUARDAR, error: true });
    }
  };

  const { icono, familia, etiqueta } = caraDe(p.tipo);
  const trato = condiciones(p);
  return (
    <Pantalla
      testID="bien-detalle"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      {...(cambio
        ? {
            pie: <Boton testID="bien-guardar" etiqueta={BTN_GUARDAR_CAMBIOS} alPresionar={guardar} />,
          }
        : {})}
    >
      <PlacaDetalle
        titulo={p.nombre}
        testIDTitulo="bien-detalle-titulo"
        {...(etiqueta === p.nombre ? {} : { bajada: etiqueta })}
        marca={<MarcaPlaca icono={icono} familia={familia} />}
      >
        <View style={{ gap: espacio.xs }}>
          <Text
            testID="bien-detalle-monto"
            accessibilityLabel={etiquetaHablada(cifra(p.monto))}
            style={{
              fontFamily: FUENTE,
              fontSize: 36,
              lineHeight: 44,
              fontWeight: '600',
              letterSpacing: -0.8,
              color: p.clase === 'deuda' ? h.faltante : h.texto,
              fontVariant: ['tabular-nums'],
            }}
          >
            {cifra(p.monto)}
          </Text>
          <Text
            testID="bien-detalle-fecha"
            style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.textoSecundario }}
          >
            {cuandoSeDijo(p, ctx.reloj.hoy())}
          </Text>
        </View>
        {trato ? <Trato texto={trato} /> : null}
        {p.porActualizar ? <RenglonPlaca icono="reloj" texto={AVISO_VIEJO} /> : null}
      </PlacaDetalle>
      <Avisado
        mensaje={mensaje}
        alDeshacer={(token) => {
          try {
            deshacer(ctx, token);
            limpiar();
            avisar({ texto: LISTO_DESHECHO, error: false });
            refrescar();
          } catch {
            avisar({ texto: ERROR_GUARDAR, error: true });
          }
        }}
      />
      <CampoMonto
        key={`monto-${p.monto}`}
        testID="bien-monto"
        etiqueta={etiquetaMonto(p.clase)}
        ayuda={ayudaMonto(p.clase)}
        valorInicial={p.monto}
        alCambiar={setMonto}
      />
      {p.clase === 'deuda' ? (
        <>
          <CampoTexto
            testID="bien-tasa"
            etiqueta={ETIQUETA_TASA}
            ejemplo="11"
            ayuda={AYUDA_TASA}
            teclado="decimal-pad"
            valor={tasa ?? tasaEscrita(p.tasaAnualBp)}
            alCambiar={setTasa}
            nativo={{ maxLength: 6 }}
          />
          <CampoMonto
            key={`pago-${p.pagoMensual}`}
            testID="bien-pago"
            etiqueta={ETIQUETA_PAGO}
            ayuda={AYUDA_PAGO}
            valorInicial={p.pagoMensual}
            alCambiar={setPago}
          />
          <Boton
            testID="bien-comparar"
            variante="secundario"
            etiqueta={BTN_COMPARAR}
            alPresionar={alComparar}
          />
        </>
      ) : null}
      {quitando ? (
        <View style={{ gap: espacio.m }}>
          <Texto testID="bien-quitar-texto">{textoQuitar(p.clase)}</Texto>
          <Boton
            testID="bien-quitar-si"
            etiqueta={BTN_QUITAR_SI}
            alPresionar={() => {
              try {
                quitarPartida(ctx, p.id);
                alQuitado(confirmacionQuitado(p.nombre));
                refrescar();
              } catch {
                avisar({ texto: ERROR_GUARDAR, error: true });
              }
            }}
          />
          <Boton
            testID="bien-quitar-no"
            variante="texto"
            etiqueta={BTN_CANCELAR}
            alPresionar={() => setQuitando(false)}
          />
        </View>
      ) : (
        <Boton
          testID="bien-quitar"
          variante="texto"
          ancho="contenido"
          etiqueta={BTN_QUITAR}
          alPresionar={() => setQuitando(true)}
        />
      )}
    </Pantalla>
  );
}

/** La tasa y el pago mensual, con las cifras en palabras para el lector. */
function Trato({ texto }: { texto: string }) {
  const h = heroeDia[useTema().esquema];
  return (
    <Text
      testID="bien-detalle-trato"
      accessibilityLabel={etiquetaHablada(texto)}
      style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.texto }}
    >
      {texto}
    </Text>
  );
}
