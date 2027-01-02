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
import { Boton, espacio, EstadoVacio, Mosaico, Pantalla, Tarjeta, Texto, type NombreIcono } from '../../ui';
import { AccionPildora, Fila, Grupo } from '../../ui/componentes/Lista';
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

/** Lo que más se repite, con su dibujo; el resto lleva la palomita de «hecho». */
const ICONO_ACCION: Partial<Record<keyof typeof FRASE_ACCION, NombreIcono>> = {
  consultar: 'buscar',
  simular: 'grafica',
  aclarar: 'pregunta',
  fuera_de_alcance: 'cerrar',
  registrar: 'mas',
  corregir: 'lapiz',
  anular: 'basura',
  recordar: 'campana',
  arqueo: 'billete',
  gasto_compartido: 'personas',
  tarjeta_ciclo: 'tarjeta',
  colchon: 'escudo',
  ingreso_recurrente: 'moneda',
  saldo_cuenta: 'banco',
  compromiso: 'calendario',
  tanda: 'personas',
};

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
      icono: ICONO_ACCION[a.accion] ?? 'palomita',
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
                {r.tipo === 'alias' ? (
                  <Mosaico familia="casa" icono="banco" />
                ) : (
                  <Mosaico familia="super" icono="cuadricula" />
                )}
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, gap: 2 }}>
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
        <EstadoVacio icono="destello" texto={VACIO_MEMORIA} testID="memoria-vacia" />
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
          <EstadoVacio compacto icono="reloj" texto={VACIO_HICE} testID="memoria-hice-vacio" />
        ) : (
          <>
            <Grupo>
              {hechas.map((a) => (
                <Fila key={a.id} icono={a.icono} familia="otros" titulo={a.frase} apoyo={a.detalle} />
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
