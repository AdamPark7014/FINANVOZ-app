import { useState } from 'react';
import { View } from 'react-native';
import {
  etiquetaDiaMes,
  listarAccionesAsistente,
  listarMemoria,
  mensajeError,
  olvidar,
  olvidarTodo,
  type Contexto,
  type Recuerdo,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, espacio, Pantalla, Tarjeta, Texto } from '../../ui';
import { AccionPildora, Grupo } from '../../ui/componentes/Lista';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../navegacion/PlacaDetalle';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import {
  BAJADA,
  BTN_NO_OLVIDAR,
  BTN_OLVIDAR,
  BTN_OLVIDAR_TODO,
  BTN_SI_OLVIDAR,
  FRASE_ACCION,
  fraseRecuerdo,
  MENSAJE_OLVIDADO,
  MENSAJE_OLVIDE_TODO,
  NOTA_HICE,
  PREGUNTA_OLVIDAR_TODO,
  SECCION_CATEGORIAS,
  SECCION_HICE,
  SECCION_NOMBRES,
  TEXTO_OLVIDAR_TODO,
  TITULO,
  usosDe,
  VACIO_HICE,
  VACIO_MEMORIA,
} from './textos';

/** Lo último que hizo el asistente, con su día y hora del teléfono. */
function loQueHizo(ctx: Contexto) {
  return listarAccionesAsistente(ctx, 20).map((a) => {
    const f = new Date(a.en);
    const dos = (n: number) => String(n).padStart(2, '0');
    const dia = `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
    const cuando =
      dia === ctx.reloj.hoy() ? 'Hoy' : etiquetaDiaMes(dia as Parameters<typeof etiquetaDiaMes>[0]);
    return {
      id: a.id,
      frase: FRASE_ACCION[a.accion],
      detalle: `${cuando}, ${f.getHours()}:${dos(f.getMinutes())} · ${a.origen === 'voz' ? 'me lo dijiste' : 'lo escribiste'}`,
    };
  });
}

/** Lo que Finanvoz aprendió de la persona, para verlo y olvidarlo, y lo último que hizo por ella. */
export function PantallaMemoria() {
  const { ctx, refrescar } = useSesion();
  const recuerdos = useVista(listarMemoria);
  const hechas = useVista(loQueHizo);
  const [preguntando, setPreguntando] = useState(false);
  const [mensaje, setMensajeBase] = useState<{ texto: string; error: boolean } | null>(null);
  const setTexto = conAnuncio((texto: string | null) =>
    setMensajeBase(texto === null ? null : { texto, error: false }),
  );
  const alias = recuerdos.filter((r) => r.tipo === 'alias');
  const categorias = recuerdos.filter((r) => r.tipo === 'categoria');

  const hacer = (accion: () => unknown, listo: string) => {
    try {
      accion();
      refrescar();
      setTexto(listo);
    } catch (e) {
      setMensajeBase({ texto: mensajeError(e), error: true });
    }
  };

  const lista = (titulo: string, items: readonly Recuerdo[], testID: string) =>
    items.length === 0 ? null : (
      <SeccionAbierta titulo={titulo} testID={testID}>
        <Grupo>
          {items.map((r) => {
            const clave = r.tipo === 'alias' ? `${r.cuentaId}-${r.dicho}` : r.dicho;
            return (
              <View
                key={clave}
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: espacio.m,
                  padding: espacio.l,
                }}
              >
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 2 }}>
                  <Texto>{fraseRecuerdo(r)}</Texto>
                  {r.tipo === 'categoria' && r.usos > 0 ? (
                    <Texto variante="secundario" tono="secundario">
                      {usosDe(r.usos)}
                    </Texto>
                  ) : null}
                </View>
                <AccionPildora
                  testID={`olvidar-${clave}`}
                  icono="cerrar"
                  etiqueta={BTN_OLVIDAR}
                  etiquetaAccesible={`${BTN_OLVIDAR}: ${fraseRecuerdo(r)}`}
                  alPresionar={() => hacer(() => olvidar(ctx, r), MENSAJE_OLVIDADO)}
                />
              </View>
            );
          })}
        </Grupo>
      </SeccionAbierta>
    );

  return (
    <Pantalla
      testID="pantalla-memoria"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaDetalle titulo={TITULO} testIDTitulo="memoria-titulo" bajada={BAJADA} />
      <MensajeEnLinea
        texto={mensaje?.texto ?? null}
        error={mensaje?.error ?? false}
        testID="memoria-mensaje"
      />
      {recuerdos.length === 0 ? (
        <Texto tono="secundario" testID="memoria-vacia">
          {VACIO_MEMORIA}
        </Texto>
      ) : null}
      {lista(SECCION_NOMBRES, alias, 'memoria-nombres')}
      {lista(SECCION_CATEGORIAS, categorias, 'memoria-categorias')}
      {recuerdos.length === 0 ? null : preguntando ? (
        <Tarjeta testID="memoria-confirmar">
          <Texto variante="cuerpoFuerte" accessibilityRole="header">
            {PREGUNTA_OLVIDAR_TODO}
          </Texto>
          <Texto tono="secundario">{TEXTO_OLVIDAR_TODO}</Texto>
          <Boton
            testID="memoria-si-olvidar"
            etiqueta={BTN_SI_OLVIDAR}
            variante="secundario"
            alPresionar={() => {
              setPreguntando(false);
              hacer(() => olvidarTodo(ctx), MENSAJE_OLVIDE_TODO);
            }}
          />
          <Boton
            testID="memoria-no-olvidar"
            etiqueta={BTN_NO_OLVIDAR}
            variante="texto"
            alPresionar={() => setPreguntando(false)}
          />
        </Tarjeta>
      ) : (
        <Boton
          testID="memoria-olvidar-todo"
          etiqueta={BTN_OLVIDAR_TODO}
          variante="texto"
          alPresionar={() => setPreguntando(true)}
        />
      )}

      <SeccionAbierta titulo={SECCION_HICE} testID="memoria-hice">
        {hechas.length === 0 ? (
          <Texto tono="secundario">{VACIO_HICE}</Texto>
        ) : (
          <>
            <Grupo>
              {hechas.map((a) => (
                <View key={a.id} accessible style={{ padding: espacio.l, gap: 2 }}>
                  <Texto>{a.frase}</Texto>
                  <Texto variante="secundario" tono="secundario">
                    {a.detalle}
                  </Texto>
                </View>
              ))}
            </Grupo>
            <Texto variante="secundario" tono="secundario">
              {NOTA_HICE}
            </Texto>
          </>
        )}
      </SeccionAbierta>
    </Pantalla>
  );
}
