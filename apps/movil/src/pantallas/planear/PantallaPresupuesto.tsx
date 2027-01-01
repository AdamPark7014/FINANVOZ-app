import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { View } from 'react-native';
import {
  deshacer,
  fijarPresupuesto,
  listarPresupuestos,
  quitarPresupuesto,
  type PresupuestoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, CampoMonto, espacio, EstadoVacio, etiquetaHablada, Pantalla, Texto } from '../../ui';
import { conAnuncio, Encabezado, MensajeEnLinea } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { LecturaPlaca, PlacaSeccion } from '../navegacion/PlacaSeccion';
import { Chips } from '../onboarding/componentes';
import { errorDePlan } from './FormularioMeta';
import { Avisado, Regla } from './PantallaMeta';
import {
  apoyoPresupuesto,
  AYUDA_LIMITE,
  BTN_CANCELAR_PLAN,
  BTN_GUARDAR_CAMBIOS,
  BTN_GUARDAR_PRESUPUESTO,
  BTN_QUITAR_PRESUPUESTO,
  confirmacionPresupuesto,
  confirmacionPresupuestoQuitado,
  ERROR_LIMITE,
  ERROR_PARA_QUE,
  ETIQUETA_LIMITE,
  INTRO_NUEVO_PRESUPUESTO,
  LISTO_CAMBIOS,
  LISTO_DESHECHO,
  notaReemplazo,
  OPCIONES_PARA_QUE,
  OPCIONES_PERIODO,
  partesPresupuesto,
  PREGUNTA_PARA_QUE,
  PREGUNTA_PERIODO,
  TEXTO_PRESUPUESTO_NO_ENCONTRADO,
  TEXTO_QUITAR_PRESUPUESTO,
  TITULO_NUEVO_PRESUPUESTO,
  TITULO_PRESUPUESTOS,
  tituloPresupuesto,
} from './textos';

type Periodo = PresupuestoVista['periodo'];

/** Plan › Nuevo presupuesto: para qué, cada cuándo y de cuánto. */
export function PantallaNuevoPresupuesto({ alGuardar }: { alGuardar: (confirmacion: string) => void }) {
  const { ctx, refrescar } = useSesion();
  const actuales = useVista(listarPresupuestos);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>('mensual');
  const [limite, setLimite] = useState<Centavos | null>(null);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const previo = actuales.find((p) => p.categoria === categoria);

  const guardar = () => {
    if (categoria === null) return setError(ERROR_PARA_QUE);
    if (limite === null || limite <= 0) return setError(ERROR_LIMITE);
    try {
      const { presupuesto } = fijarPresupuesto(ctx, { categoria, periodo, limite });
      refrescar();
      alGuardar(confirmacionPresupuesto(presupuesto));
    } catch (e) {
      setError(errorDePlan(e));
    }
  };

  return (
    <Pantalla
      testID="presupuesto-nuevo"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      pie={
        <>
          <MensajeEnLinea texto={error} error testID="presupuesto-nuevo-error" />
          <Boton
            testID="presupuesto-nuevo-guardar"
            etiqueta={BTN_GUARDAR_PRESUPUESTO}
            alPresionar={guardar}
          />
        </>
      }
    >
      <Encabezado
        placa={{ bajada: INTRO_NUEVO_PRESUPUESTO }}
        titulo={TITULO_NUEVO_PRESUPUESTO}
        testID="presupuesto-nuevo"
      >
        <CampoMonto
          enPlaca
          testID="presupuesto-nuevo-limite"
          etiqueta={ETIQUETA_LIMITE}
          ayuda={AYUDA_LIMITE}
          alCambiar={setLimite}
        />
      </Encabezado>
      <Chips
        forma="mosaicos"
        testID="presupuesto-nuevo-categoria"
        etiqueta={PREGUNTA_PARA_QUE}
        opciones={OPCIONES_PARA_QUE}
        valor={categoria}
        alCambiar={setCategoria}
      />
      {previo ? (
        <Texto
          variante="secundario"
          tono="secundario"
          testID="presupuesto-nuevo-reemplazo"
          accessibilityLabel={etiquetaHablada(notaReemplazo(previo))}
        >
          {notaReemplazo(previo)}
        </Texto>
      ) : null}
      <Chips
        testID="presupuesto-nuevo-periodo"
        etiqueta={PREGUNTA_PERIODO}
        opciones={OPCIONES_PERIODO}
        valor={periodo}
        alCambiar={setPeriodo}
      />
    </Pantalla>
  );
}

/** Detalle de un presupuesto: cuánto te queda, cambiarle el tope o el periodo, o quitarlo. */
export function PantallaPresupuesto({
  presupuestoId,
  alQuitado,
  alReemplazado,
}: {
  presupuestoId: string;
  alQuitado: (confirmacion: string) => void;
  /** Cambiarlo escribe uno nuevo; la ruta sigue con su id. */
  alReemplazado?: (presupuestoId: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const [id, setId] = useState(presupuestoId);
  const p = useVista((x) => listarPresupuestos(x).find((v) => v.id === id) ?? null);
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const [limite, setLimite] = useState<Centavos | null | undefined>(undefined);
  const [quitando, setQuitando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean; deshacer?: string } | null>(null);
  const avisar = (m: { texto: string; error: boolean; deshacer?: string }) =>
    conAnuncio((t) => setMensaje(t ? m : null))(m.texto);

  if (!p) {
    return (
      <Pantalla testID="presupuesto-detalle" bordes={['top', 'left', 'right', 'bottom']}>
        <Encabezado titulo={TITULO_PRESUPUESTOS} testID="presupuesto-detalle" />
        <EstadoVacio texto={TEXTO_PRESUPUESTO_NO_ENCONTRADO} testID="presupuesto-detalle-no-encontrado" />
      </Pantalla>
    );
  }

  const anterior = p.id;
  const cambio = (periodo !== null && periodo !== p.periodo) || (limite !== undefined && limite !== p.limite);

  const guardar = () => {
    const nuevo = limite === undefined ? p.limite : limite;
    if (nuevo === null || nuevo <= 0) return avisar({ texto: ERROR_LIMITE, error: true });
    try {
      const r = fijarPresupuesto(ctx, {
        categoria: p.categoria,
        periodo: periodo ?? p.periodo,
        limite: nuevo,
      });
      setId(r.presupuesto.id);
      setPeriodo(null);
      setLimite(undefined);
      avisar({ texto: LISTO_CAMBIOS, error: false, deshacer: r.deshacer });
      alReemplazado?.(r.presupuesto.id);
      refrescar();
    } catch (e) {
      avisar({ texto: errorDePlan(e), error: true });
    }
  };

  return (
    <Pantalla
      testID="presupuesto-detalle"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={{ gap: espacio.xl, paddingTop: 0 }}
    >
      <PlacaSeccion partes={partesPresupuesto(p)} testIDTitulo="presupuesto-detalle-titulo">
        <Regla avance={p.tope > 0 ? (p.gastado / p.tope) * 100 : 100} alerta={p.estado !== 'bien'} />
        <LecturaPlaca
          texto={apoyoPresupuesto(p)}
          hablado={etiquetaHablada(apoyoPresupuesto(p))}
          testID="presupuesto-detalle-apoyo"
        />
      </PlacaSeccion>
      <Avisado
        mensaje={mensaje}
        alDeshacer={(token) => {
          try {
            deshacer(ctx, token);
            // El que regresa es el de antes; se busca por su categoría.
            const vuelve = listarPresupuestos(ctx).find((v) => v.categoria === p.categoria);
            setId(vuelve?.id ?? anterior);
            avisar({ texto: LISTO_DESHECHO, error: false });
            refrescar();
          } catch (e) {
            avisar({ texto: errorDePlan(e), error: true });
          }
        }}
      />
      <CampoMonto
        key={p.id}
        testID="presupuesto-limite"
        etiqueta={ETIQUETA_LIMITE}
        valorInicial={p.limite}
        alCambiar={setLimite}
      />
      <Chips
        testID="presupuesto-periodo"
        etiqueta={PREGUNTA_PERIODO}
        opciones={OPCIONES_PERIODO}
        valor={periodo ?? p.periodo}
        alCambiar={setPeriodo}
      />
      {cambio ? (
        <Boton testID="presupuesto-guardar" etiqueta={BTN_GUARDAR_CAMBIOS} alPresionar={guardar} />
      ) : null}
      {quitando ? (
        <View style={{ gap: espacio.m }}>
          <Texto testID="presupuesto-quitar-texto">{TEXTO_QUITAR_PRESUPUESTO}</Texto>
          <Boton
            testID="presupuesto-quitar-si"
            etiqueta={BTN_QUITAR_PRESUPUESTO}
            alPresionar={() => {
              try {
                quitarPresupuesto(ctx, p.id);
                alQuitado(confirmacionPresupuestoQuitado(tituloPresupuesto(p)));
                refrescar();
              } catch (e) {
                avisar({ texto: errorDePlan(e), error: true });
              }
            }}
          />
          <Boton
            testID="presupuesto-cancelar"
            variante="texto"
            etiqueta={BTN_CANCELAR_PLAN}
            alPresionar={() => setQuitando(false)}
          />
        </View>
      ) : (
        <Boton
          testID="presupuesto-quitar"
          variante="texto"
          ancho="contenido"
          etiqueta={BTN_QUITAR_PRESUPUESTO}
          alPresionar={() => setQuitando(true)}
        />
      )}
    </Pantalla>
  );
}
