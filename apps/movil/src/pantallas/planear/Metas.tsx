import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  listarApartados,
  listarPresupuestos,
  type ApartadoVista,
  type PresupuestoVista,
} from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import {
  AnilloUso,
  cifraEnPalabras,
  coloresCategoria,
  espacio,
  etiquetaHablada,
  familiaDeCategoria,
  formatearCentavos,
  FUENTE,
  Icono,
  OBJETIVO_TACTIL_MIN,
  radio,
  useTema,
  type NombreIcono,
} from '../../ui';
import { BotonPildora } from '../../ui/componentes/BotonPildora';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import {
  apoyoMeta,
  apoyoPresupuesto,
  BTN_NUEVA_META,
  BTN_NUEVO_PRESUPUESTO,
  TEXTO_METAS_VACIO,
  TEXTO_PRESUPUESTOS_VACIO,
  TITULO_METAS,
  TITULO_PRESUPUESTOS,
  tituloPresupuesto,
} from './textos';

/** Metas y apartados: cuánto llevas, cuánto falta y qué apartar en cada pago. */
export function Metas({ alAbrir, alNueva }: { alAbrir: (id: string) => void; alNueva: () => void }) {
  const { apartados, total } = useVista(listarApartados);
  const hoy = useVista((ctx) => ctx.reloj.hoy());
  return (
    <SeccionAbierta
      titulo={TITULO_METAS}
      testID="planear-metas"
      {...(total > 0 ? { cifra: formatearCentavos(total) } : {})}
    >
      {apartados.length === 0 ? (
        <Invitacion texto={TEXTO_METAS_VACIO} icono="diana" testID="metas-vacio">
          <BotonPildora etiqueta={BTN_NUEVA_META} alPresionar={alNueva} testID="boton-nueva-meta" />
        </Invitacion>
      ) : (
        <>
          <View accessibilityRole="list" style={{ gap: espacio.l }}>
            {apartados.map((a) => (
              <Meta key={a.id} a={a} apoyo={apoyoMeta(a, hoy)} alAbrir={() => alAbrir(a.id)} />
            ))}
          </View>
          <BotonPildora etiqueta={BTN_NUEVA_META} alPresionar={alNueva} testID="boton-nueva-meta" />
        </>
      )}
    </SeccionAbierta>
  );
}

/** Presupuestos: primero los que piden atención (ya vienen en ese orden). */
export function Presupuestos({ alAbrir, alNuevo }: { alAbrir: (id: string) => void; alNuevo: () => void }) {
  const lista = useVista(listarPresupuestos);
  return (
    <SeccionAbierta titulo={TITULO_PRESUPUESTOS} testID="planear-presupuestos">
      {lista.length === 0 ? (
        <Invitacion texto={TEXTO_PRESUPUESTOS_VACIO} icono="grafica" testID="presupuestos-vacio">
          <BotonPildora
            etiqueta={BTN_NUEVO_PRESUPUESTO}
            alPresionar={alNuevo}
            testID="boton-nuevo-presupuesto"
          />
        </Invitacion>
      ) : (
        <>
          <View accessibilityRole="list" style={{ gap: espacio.xl }}>
            {lista.map((p) => (
              <Presupuesto key={p.id} p={p} alAbrir={() => alAbrir(p.id)} />
            ))}
          </View>
          <BotonPildora
            etiqueta={BTN_NUEVO_PRESUPUESTO}
            alPresionar={alNuevo}
            testID="boton-nuevo-presupuesto"
          />
        </>
      )}
    </SeccionAbierta>
  );
}

/** La sección sin nada todavía: para qué sirve, con su ícono, y el botón para empezar en la misma tarjeta. */
function Invitacion({
  texto,
  icono,
  testID,
  children,
}: {
  texto: string;
  icono: NombreIcono;
  testID: string;
  children: ReactNode;
}) {
  const { c } = useTema();
  return (
    <View
      style={{
        padding: espacio.l,
        gap: espacio.l,
        borderRadius: radio.xl,
        backgroundColor: c.superficie,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.borde,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: c.iconoFondo,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre={icono} color={c.acentoTexto} tamano={24} grosor={1.9} />
        </View>
        <Text
          testID={testID}
          style={{ flex: 1, fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: c.textoSecundario }}
        >
          {texto}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Meta({ a, apoyo, alAbrir }: { a: ApartadoVista; apoyo: string; alAbrir: () => void }) {
  const { c, esquema } = useTema();
  const verde = coloresCategoria[esquema].super;
  return (
    <View role="listitem">
      <Pressable
        testID={`meta-${a.id}`}
        onPress={alAbrir}
        accessibilityRole="button"
        accessibilityLabel={etiquetaHablada(
          `${a.nombre}. Llevas ${formatearCentavos(a.saldo)}${a.meta !== null ? ` de ${formatearCentavos(a.meta)}` : ''}. ${apoyo}`,
        )}
        accessibilityHint="Abre para apartar más, sacar o cambiarla"
        style={({ pressed }) => ({
          minHeight: OBJETIVO_TACTIL_MIN,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.l,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {a.avance !== null ? (
          <AnilloUso
            fraccion={a.avance / 100}
            texto={`${a.avance} %`}
            color={verde.barra}
            riel={verde.mosaico}
            tinta={c.texto}
            tamano={56}
          />
        ) : (
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: verde.mosaico,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono nombre="diana" color={verde.icono} tamano={24} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 24, fontWeight: '600', color: c.texto }}
          >
            {a.nombre}
          </Text>
          <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: c.texto }}>
            {formatearCentavos(a.saldo)}
            {a.meta !== null ? (
              <Text style={{ color: c.textoSecundario }}>{` de ${formatearCentavos(a.meta)}`}</Text>
            ) : null}
          </Text>
          <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
            {apoyo}
          </Text>
        </View>
        <Icono nombre="chevronDerecha" color={c.textoSecundario} tamano={16} />
      </Pressable>
    </View>
  );
}

function Presupuesto({ p, alAbrir }: { p: PresupuestoVista; alAbrir: () => void }) {
  const { c, esquema } = useTema();
  const familia = coloresCategoria[esquema][p.categoria === 'todo' ? 'casa' : familiaPresupuesto(p)];
  // En rojo solo lo que ya se pasó (02-UX §14); lo demás lo dice el texto.
  const alerta = p.estado === 'excedido';
  const apoyo = apoyoPresupuesto(p);
  const lleno = Math.min(1, p.tope > 0 ? p.gastado / p.tope : 1);
  const transcurrido = Math.min(1, Math.max(0, 1 - p.diasRestantes / diasPeriodo(p)));
  return (
    <View role="listitem">
      <Pressable
        testID={`presupuesto-${p.id}`}
        onPress={alAbrir}
        accessibilityRole="button"
        accessibilityLabel={`${etiquetaHablada(tituloPresupuesto(p))}: llevas ${cifraEnPalabras(p.gastado)} de ${cifraEnPalabras(p.tope)}. ${etiquetaHablada(apoyo)}`}
        accessibilityHint="Abre para cambiarlo o quitarlo"
        style={({ pressed }) => ({ minHeight: OBJETIVO_TACTIL_MIN, gap: 6, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio.m }}>
          <Text
            style={{
              fontFamily: FUENTE,
              flexShrink: 1,
              fontSize: 17,
              lineHeight: 24,
              fontWeight: '600',
              color: c.texto,
            }}
          >
            {tituloPresupuesto(p)}
          </Text>
          <Text
            style={{
              fontFamily: FUENTE,
              fontSize: 15,
              lineHeight: 24,
              color: c.textoSecundario,
              fontVariant: ['tabular-nums'],
            }}
          >
            {`${formatearCentavos(p.gastado, 'pesos')} de ${formatearCentavos(p.tope, 'pesos')}`}
          </Text>
        </View>
        {/* La marca vertical es el día en que vamos: si la barra la rebasa, el gasto va más rápido que el tiempo. */}
        <View style={{ height: 16, justifyContent: 'center' }}>
          <View
            style={{ height: 10, borderRadius: 5, backgroundColor: c.superficieAlterna, overflow: 'hidden' }}
          >
            <View
              style={{
                width: `${lleno * 100}%`,
                height: 10,
                borderRadius: 5,
                backgroundColor: alerta ? c.faltante : familia.barra,
              }}
            />
          </View>
          <View
            style={{
              position: 'absolute',
              left: `${transcurrido * 100}%`,
              width: 2,
              height: 16,
              borderRadius: 1,
              backgroundColor: c.texto,
            }}
          />
        </View>
        <Text
          style={{
            fontFamily: FUENTE,
            fontSize: 15,
            lineHeight: 20,
            color: alerta ? c.faltante : c.textoSecundario,
          }}
        >
          {apoyo}
        </Text>
      </Pressable>
    </View>
  );
}

const familiaPresupuesto = (p: PresupuestoVista) => familiaDeCategoria(p.categorias?.[0] ?? null);
const diasPeriodo = (p: PresupuestoVista) =>
  p.periodo === 'semanal' ? 7 : p.periodo === 'quincenal' ? 15 : 30;
