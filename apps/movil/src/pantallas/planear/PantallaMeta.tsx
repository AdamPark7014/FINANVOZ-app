import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  apartar,
  cambiarApartado,
  cerrarApartado,
  deshacer,
  listarApartados,
  obtenerApartado,
  retirarApartado,
  type MovimientoApartadoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import {
  Boton,
  CampoMonto,
  Cifra,
  espacio,
  EstadoVacio,
  etiquetaHablada,
  FUENTE,
  heroeDia,
  formatearCentavos,
  Pantalla,
  Texto,
  useTema,
} from '../../ui';
import { BotonPildora } from '../../ui/componentes/BotonPildora';
import { fechaLarga } from '../analisis/textos';
import { conAnuncio, Encabezado, MensajeEnLinea } from '../cuentas/Encabezado';
import { LecturaPlaca, PlacaSeccion } from '../navegacion/PlacaSeccion';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { errorDePlan, useFormularioMeta } from './FormularioMeta';
import {
  apoyoMeta,
  ayudaApartar,
  ayudaSacar,
  BTN_APARTAR,
  BTN_CAMBIAR_META,
  BTN_CANCELAR_PLAN,
  BTN_CERRAR_META,
  BTN_DESHACER_PLAN,
  BTN_GUARDAR_CAMBIOS,
  BTN_SACAR,
  confirmacionApartar,
  confirmacionMetaCerrada,
  confirmacionSacar,
  ERROR_MONTO_PLAN,
  ETIQUETA_CUANTO_APARTAR,
  ETIQUETA_CUANTO_SACAR,
  LISTO_CAMBIOS,
  LISTO_DESHECHO,
  noAlcanzaApartar,
  noAlcanzaSacar,
  partesMeta,
  TEXTO_META_NO_ENCONTRADA,
  TEXTO_META_SIN_MOVIMIENTOS,
  textoCerrarMeta,
  textoMovimientoMeta,
  TITULO_MOVIMIENTOS_META,
  TITULO_METAS,
} from './textos';

type Hoja = 'apartar' | 'sacar' | 'cambiar' | 'cerrar' | null;
interface Mensaje {
  readonly texto: string;
  readonly error: boolean;
  readonly deshacer?: string;
}

/** Detalle de una meta o apartado: cuánto llevas, apartar más, sacar, cambiarla o cerrarla. */
export function PantallaMeta({
  apartadoId,
  alCerrada,
}: {
  apartadoId: string;
  alCerrada: (confirmacion: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const a = useVista((x) =>
    listarApartados(x).apartados.some((v) => v.id === apartadoId) ? obtenerApartado(x, apartadoId) : null,
  );
  const hoy = useVista((x) => x.reloj.hoy());
  const [hoja, setHoja] = useState<Hoja>(null);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);

  if (!a) {
    return (
      <Pantalla testID="meta-detalle" bordes={['top', 'left', 'right', 'bottom']}>
        <Encabezado titulo={TITULO_METAS} testID="meta-detalle" />
        <EstadoVacio texto={TEXTO_META_NO_ENCONTRADA} testID="meta-detalle-no-encontrada" />
      </Pantalla>
    );
  }

  const avisar = (m: Mensaje) => conAnuncio((t) => setMensaje(t ? m : null))(m.texto);
  const abrir = (h: Hoja) => {
    setMensaje(null);
    setHoja(h);
  };

  const mover = (monto: Centavos | null) => {
    if (monto === null || monto <= 0) return avisar({ texto: ERROR_MONTO_PLAN, error: true });
    const entra = hoja === 'apartar';
    try {
      const r = (entra ? apartar : retirarApartado)(ctx, { apartadoId, monto });
      if (r.resultado === 'no_alcanza') {
        return avisar({ texto: entra ? noAlcanzaApartar(r.maximo) : noAlcanzaSacar(r.maximo), error: true });
      }
      setHoja(null);
      avisar({
        texto: entra ? confirmacionApartar(r.monto, r.nombre) : confirmacionSacar(r.monto, r.nombre),
        error: false,
        deshacer: r.deshacer,
      });
      refrescar();
    } catch (e) {
      avisar({ texto: errorDePlan(e), error: true });
    }
  };

  const cerrar = () => {
    try {
      const { liberado } = cerrarApartado(ctx, apartadoId);
      alCerrada(confirmacionMetaCerrada(a.nombre, liberado));
      refrescar();
    } catch (e) {
      avisar({ texto: errorDePlan(e), error: true });
    }
  };

  return (
    <Pantalla
      testID="meta-detalle"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={{ gap: espacio.xl, paddingTop: 0 }}
    >
      <PlacaSeccion partes={partesMeta(a)} testIDTitulo="meta-detalle-titulo">
        {a.avance !== null ? <Regla avance={a.avance} /> : null}
        <LecturaPlaca
          texto={apoyoMeta(a, hoy)}
          hablado={etiquetaHablada(apoyoMeta(a, hoy))}
          testID="meta-detalle-apoyo"
        />
      </PlacaSeccion>

      <Avisado
        mensaje={mensaje}
        alDeshacer={(token) => {
          try {
            deshacer(ctx, token);
            avisar({ texto: LISTO_DESHECHO, error: false });
            refrescar();
          } catch (e) {
            avisar({ texto: errorDePlan(e), error: true });
          }
        }}
      />

      {hoja === null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
          <BotonPildora
            variante="lleno"
            etiqueta={BTN_APARTAR}
            alPresionar={() => abrir('apartar')}
            testID="meta-apartar"
          />
          {a.saldo > 0 ? (
            <BotonPildora etiqueta={BTN_SACAR} alPresionar={() => abrir('sacar')} testID="meta-sacar" />
          ) : null}
          <BotonPildora
            etiqueta={BTN_CAMBIAR_META}
            alPresionar={() => abrir('cambiar')}
            testID="meta-cambiar"
          />
        </View>
      ) : hoja === 'cambiar' ? (
        <Cambiar
          a={a}
          alCancelar={() => abrir(null)}
          alGuardar={(cambios) => {
            try {
              const r = cambiarApartado(ctx, apartadoId, cambios);
              setHoja(null);
              avisar({ texto: LISTO_CAMBIOS, error: false, deshacer: r.deshacer });
              refrescar();
            } catch (e) {
              avisar({ texto: errorDePlan(e), error: true });
            }
          }}
          alError={(texto) => avisar({ texto, error: true })}
        />
      ) : hoja === 'cerrar' ? (
        <View style={{ gap: espacio.m }}>
          <Texto
            testID="meta-cerrar-texto"
            accessibilityLabel={etiquetaHablada(textoCerrarMeta(a.nombre, a.saldo))}
          >
            {textoCerrarMeta(a.nombre, a.saldo)}
          </Texto>
          <Boton testID="meta-cerrar-si" etiqueta={BTN_CERRAR_META} alPresionar={cerrar} />
          <Boton
            testID="meta-cancelar"
            variante="texto"
            etiqueta={BTN_CANCELAR_PLAN}
            alPresionar={() => abrir(null)}
          />
        </View>
      ) : (
        <Mover
          key={hoja}
          entra={hoja === 'apartar'}
          tope={hoja === 'apartar' ? a.disponible : a.saldo}
          sugerido={hoja === 'apartar' ? a.aportePorPago : null}
          alMover={mover}
          alCancelar={() => abrir(null)}
        />
      )}

      <SeccionAbierta titulo={TITULO_MOVIMIENTOS_META} testID="meta-movimientos">
        {a.movimientos.length === 0 ? (
          <Texto variante="secundario" tono="secundario" testID="meta-sin-movimientos">
            {TEXTO_META_SIN_MOVIMIENTOS}
          </Texto>
        ) : (
          <View accessibilityRole="list">
            {a.movimientos.map((m) => (
              <Movimiento key={m.id} m={m} />
            ))}
          </View>
        )}
      </SeccionAbierta>

      {hoja === null ? (
        <Boton
          testID="meta-cerrar"
          variante="texto"
          ancho="contenido"
          etiqueta={BTN_CERRAR_META}
          alPresionar={() => abrir('cerrar')}
        />
      ) : null}
    </Pantalla>
  );
}

/** La regla de la placa: en menta lo que ya llevas. */
export function Regla({ avance, alerta = false }: { avance: number; alerta?: boolean }) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const TRAZOS = 40;
  const llenos = Math.round((Math.min(100, Math.max(0, avance)) / 100) * TRAZOS);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 28 }}
    >
      {Array.from({ length: TRAZOS }, (_, i) => (
        <View
          key={i}
          style={{
            width: 3,
            height: i < llenos ? 24 : 14,
            borderRadius: 1.5,
            backgroundColor: i < llenos ? (alerta ? h.faltante : h.entra) : h.textoSecundario,
            opacity: i < llenos ? 1 : 0.35,
          }}
        />
      ))}
    </View>
  );
}

/** Lo que pasó y, si se puede, «Deshacer». */
export function Avisado({
  mensaje,
  alDeshacer,
}: {
  mensaje: Mensaje | null;
  alDeshacer: (token: string) => void;
}) {
  if (!mensaje) return null;
  const token = mensaje.deshacer;
  return (
    <View style={{ gap: espacio.s }}>
      <MensajeEnLinea texto={mensaje.texto} error={mensaje.error} testID="plan-mensaje" />
      {token ? (
        <BotonPildora
          variante="suave"
          etiqueta={BTN_DESHACER_PLAN}
          alPresionar={() => alDeshacer(token)}
          testID="plan-deshacer"
        />
      ) : null}
    </View>
  );
}

function Mover({
  entra,
  tope,
  sugerido,
  alMover,
  alCancelar,
}: {
  entra: boolean;
  tope: Centavos;
  sugerido: Centavos | null;
  alMover: (monto: Centavos | null) => void;
  alCancelar: () => void;
}) {
  const inicial = sugerido !== null && sugerido <= tope ? sugerido : null;
  const [monto, setMonto] = useState<Centavos | null>(inicial);
  return (
    <View style={{ gap: espacio.m }}>
      <CampoMonto
        testID="meta-monto"
        etiqueta={entra ? ETIQUETA_CUANTO_APARTAR : ETIQUETA_CUANTO_SACAR}
        ayuda={entra ? ayudaApartar(tope) : ayudaSacar(tope)}
        valorInicial={inicial}
        alCambiar={setMonto}
        autoFocus
      />
      <Boton
        testID="meta-mover"
        etiqueta={entra ? BTN_APARTAR : BTN_SACAR}
        alPresionar={() => alMover(monto)}
      />
      <Boton testID="meta-cancelar" variante="texto" etiqueta={BTN_CANCELAR_PLAN} alPresionar={alCancelar} />
    </View>
  );
}

function Cambiar({
  a,
  alGuardar,
  alCancelar,
  alError,
}: {
  a: ReturnType<typeof obtenerApartado>;
  alGuardar: (cambios: Parameters<typeof cambiarApartado>[2]) => void;
  alCancelar: () => void;
  alError: (texto: string) => void;
}) {
  const { ctx } = useSesion();
  const f = useFormularioMeta({ hoy: ctx.reloj.hoy(), inicial: a, testID: 'meta-cambio' });
  const guardar = () => {
    const d = f.leer();
    if (typeof d === 'string') return alError(d);
    // Solo viaja lo que cambió; una meta no pierde su cantidad por dejar el campo vacío.
    alGuardar({
      ...(d.nombre !== a.nombre ? { nombre: d.nombre } : {}),
      ...(d.meta !== null && d.meta !== a.meta ? { meta: d.meta } : {}),
      ...(d.meta !== null && d.fechaMeta !== a.fechaMeta ? { fechaMeta: d.fechaMeta } : {}),
    });
  };
  return (
    <View style={{ gap: espacio.l }}>
      {f.campos}
      <Boton testID="meta-guardar-cambios" etiqueta={BTN_GUARDAR_CAMBIOS} alPresionar={guardar} />
      <Boton testID="meta-cancelar" variante="texto" etiqueta={BTN_CANCELAR_PLAN} alPresionar={alCancelar} />
    </View>
  );
}

function Movimiento({ m }: { m: MovimientoApartadoVista }) {
  const { c } = useTema();
  const texto = textoMovimientoMeta(m);
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={etiquetaHablada(
        `${texto}, ${formatearCentavos(Math.abs(m.monto))}, ${fechaLarga(m.fecha)}`,
      )}
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: espacio.m,
        paddingVertical: espacio.s,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 22, color: c.texto }}>{texto}</Text>
        <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
          {fechaLarga(m.fecha)}
        </Text>
      </View>
      <Cifra centavos={Math.abs(m.monto)} contexto={texto} style={m.monto > 0 ? { color: c.acento } : {}} />
    </View>
  );
}
