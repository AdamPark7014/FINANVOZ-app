import { indiceTarjetaAccion } from '../../asistente/conversacion';
import { useContext, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';
import { dockVoz, espacio, margenPantalla, useTema } from '../../ui';
import { useReservarEspacioAviso } from '../../ui/componentes/Aviso';
import { InvitacionAvisos } from '../avisos/InvitacionAvisos';
import { useMedidasDock } from '../navegacion/DockVoz';
import { useAlTocarInicio, useAltoBarra } from '../navegacion/MicrofonoBarra';
import { EnlaceAnaliticaCorreccion } from '../principal/ConfirmacionRegistro';
import { AvisosUnaVez } from './AvisosUnaVez';
import { BarraVoz } from './BarraVoz';
import { Conversacion, useTurnosNuevos, type ModoConversacion } from './Conversacion';
import { PanelDesglose } from './PanelDesglose';
import { PildoraDia } from './PildoraDia';
import { Reposo } from './Reposo';
import { useAsistente, type Asistente, type OpcionesAsistente } from './useAsistente';

/**
 * El asistente (dirección B «Plática», tableros B1–B3; testID `pantalla-hoy` para Maestro). Mientras no hay turnos de
 * esta sesión está en reposo: la Esfera con la cifra del día y las secciones de Inicio (`Reposo`). Con conversación, la
 * placa arriba con la cifra del día y la conversación debajo; la X o «Inicio» en la barra regresan a la Esfera. El micrófono es el de la barra de abajo; el teclado empuja
 * todo.
 */
export function PantallaAsistente(props: OpcionesAsistente) {
  const a = useAsistente(props);
  const { c } = useTema();
  return (
    <SafeAreaView
      {...a.cortarAlTocar}
      testID="pantalla-hoy"
      // Arriba, la placa o la píldora cubren la barra de estado; abajo, la barra de pestañas.
      edges={['left', 'right']}
      style={{ flex: 1, backgroundColor: c.fondo }}
    >
      <EnlaceAnaliticaCorreccion />
      <Contenedor>
        <Cuerpo a={a} props={props} />
      </Contenedor>
    </SafeAreaView>
  );
}

/**
 * La conversación con su dock, sin reposo ni píldora: la usa la envoltura `PanelRegistrar` que conservan las
 * pantallas que dictan dentro de otra (pruebas de compartido, micrófonos).
 */
export function PanelConversacion(props: OpcionesAsistente) {
  const a = useAsistente({ ...props, soloSesion: true });
  return (
    <View style={{ gap: espacio.m }} testID="panel-registrar">
      <EnlaceAnaliticaCorreccion />
      <Cuerpo a={a} props={props} enPanel />
    </View>
  );
}

function Contenedor({ children }: { children: ReactNode }) {
  // El teclado se dibuja encima en los dos sistemas: en Android la app va de borde a borde y `adjustResize` ya no
  // encoge la ventana (las capturas de CI del 25-10 mostraban «¿Qué registro?» bajo el teclado). El contenedor se
  // encoge y el dock queda pegado al teclado.
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}

function Cuerpo({
  a,
  props,
  enPanel = false,
}: {
  a: Asistente;
  props: OpcionesAsistente;
  enPanel?: boolean;
}) {
  const nav = props.navegacion;
  const { abajo } = useMedidasDock();
  const arriba = useContext(SafeAreaInsetsContext)?.top ?? 0;
  // Con la barra de pestañas debajo, el pie no repite el área segura y el aviso sube también lo que mide la barra.
  const altoBarra = useAltoBarra();
  const enPestanas = altoBarra > 0;
  // El dock de voz va fijo al pie: el aviso inferior sube para no taparlo.
  const [altoPie, setAltoPie] = useState(0);
  useReservarEspacioAviso(altoPie + altoBarra);
  // Reposo (B1) mientras no hay turnos de esta sesión; en panel (dentro de otra pantalla) siempre conversación.
  // Al cerrar la conversación, lo dicho hasta ahí ya no la vuelve a abrir; un turno nuevo sí.
  const [cerrados, setCerrados] = useState<ReadonlySet<string>>(() => new Set());
  const abiertos = a.turnos.filter((t) => a.idsSesion.has(t.id) && !cerrados.has(t.id));
  // Una frase que no entendió queda guardada: su aviso acompaña a la plática (lo demás del día espera en Inicio).
  const dichos = abiertos.some((t) => t.de === 'asistente' && t.clase === 'no_entendi')
    ? a.turnos.filter((t) => abiertos.includes(t) || esAvisoPorRevisar(a, t.id))
    : abiertos;
  const enReposo = !enPanel && abiertos.length === 0;
  // Mientras algo espera respuesta no se cierra: se perdería a medias.
  const ultimo = abiertos.filter((t) => t.de === 'asistente').at(-1);
  const esperaRespuesta =
    a.interpretando ||
    (ultimo?.de === 'asistente' &&
      (ultimo.clase === 'entendi' || ultimo.clase === 'pregunta' || ultimo.clase === 'tarjeta'));
  const volver = () => {
    setCerrados(new Set(a.idsSesion));
    a.setVerDesglose(() => false);
  };
  useAlTocarInicio(!enPanel && !enReposo && !esperaRespuesta ? volver : null);
  // Cada turno nuevo del asistente se anuncia (también los que llegan mientras se ve el reposo).
  const esNuevo = useTurnosNuevos(a.turnos);
  const encabezado = enPanel ? null : (
    <View style={{ gap: espacio.m }}>
      <AvisosUnaVez avisos={a.vista.avisos} />
      <InvitacionAvisos />
      {/* La lista no separa su encabezado del primer turno: este hueco lo hace, solo si hay algún aviso. */}
      {enReposo ? null : <View />}
    </View>
  );
  const alAbrirArqueo = nav.alAbrirArqueo;
  // Lo ya registrado hoy está en «Últimos movimientos»: en reposo solo se dice lo que pide algo.
  const turnosReposo = a.turnos.filter(
    (t) => !a.idsSesion.has(t.id) && (t.de === 'persona' || t.clase !== 'registro'),
  );
  const desglose =
    a.verDesglose && a.vista.estado !== 'sin_ingreso' ? (
      <PanelDesglose
        vista={a.vista}
        probabilidad={a.plus.probabilidad}
        conCandado={!a.plus.probabilidad && a.conTienda}
        {...(props.bloques ? { bloques: props.bloques } : {})}
        {...(nav.alAbrirMeAlcanza && (a.plus.meAlcanza || a.conTienda)
          ? { alMeAlcanza: () => nav.alAbrirMeAlcanza?.() }
          : {})}
      />
    ) : null;
  const conversacion = (modo: ModoConversacion, virtualizada: boolean) => (
    <Conversacion
      virtualizada={virtualizada}
      modo={modo}
      esNuevo={esNuevo}
      alEscribir={() => a.setEscribiendo(true)}
      turnos={modo === 'reposo' ? turnosReposo : modo === 'panel' ? a.turnos : dichos}
      idsSesion={a.idsSesion}
      tarjetasAccion={a.vista.tarjetasAccion}
      observaciones={a.observaciones}
      alVerMovimientosFiltro={(filtro) => nav.alVerMovimientos(filtro)}
      encabezado={enReposo ? null : encabezado}
      alVerMovimientos={() => nav.alVerMovimientos()}
      {...(alAbrirArqueo ? { alAbrirArqueo: () => alAbrirArqueo() } : {})}
      alResultadoTarjeta={a.alResultadoTarjeta}
      alListoTarjeta={a.alListoTarjeta}
      alDescartarEntendi={a.descartarTarjeta}
      alCancelarTarjeta={a.resolver}
    />
  );
  return (
    <>
      {enReposo ? (
        <Reposo
          a={a}
          navegacion={{
            alConfigurarIngreso: nav.alConfigurarIngreso,
            alVerMovimientos: () => nav.alVerMovimientos(),
            alVerMovimiento: nav.alVerMovimiento,
            ...(alAbrirArqueo ? { alAbrirArqueo: () => alAbrirArqueo() } : {}),
            alAbrirRuta: nav.alAbrirRuta,
          }}
          desglose={desglose}
          pendientes={
            <View style={{ gap: espacio.l }}>
              {encabezado}
              {(enPanel ? a.turnos : turnosReposo).length > 0
                ? conversacion(enPanel ? 'panel' : 'reposo', false)
                : null}
            </View>
          }
        />
      ) : enPanel ? (
        conversacion(enPanel ? 'panel' : 'reposo', false)
      ) : (
        <View style={{ flex: 1, paddingTop: a.vista.estado === 'sin_ingreso' ? arriba + espacio.m : 0 }}>
          {a.vista.estado !== 'sin_ingreso' ? (
            <PildoraDia
              arriba={arriba}
              alCerrar={esperaRespuesta ? null : volver}
              vista={a.vista}
              abierto={a.verDesglose}
              alPresionar={() => a.setVerDesglose((v) => !v)}
              delta={deltaDelDia(abiertos)}
            />
          ) : null}
          {desglose ? (
            <View style={{ paddingHorizontal: margenPantalla, paddingTop: espacio.m }}>{desglose}</View>
          ) : null}
          <View style={{ flex: 1 }}>{conversacion('conversacion', true)}</View>
        </View>
      )}
      <View
        testID="hoy-pie-registrar"
        onLayout={(e) => setAltoPie(Math.round(e.nativeEvent.layout.height))}
        style={{
          paddingHorizontal: enPanel ? 0 : dockVoz.margenLateral,
          // En reposo y sin nada que decir, el pie no ocupa lugar.
          ...(enReposo && enPestanas
            ? {}
            : {
                paddingTop: a.escribiendo ? espacio.m : espacio.s,
                paddingBottom: enPanel ? 0 : enPestanas ? espacio.s : abajo,
              }),
        }}
      >
        {/* B+ (D2): fuera de un panel, «Te escucho» tapa toda la pantalla mientras escucha. */}
        <BarraVoz a={a} pantallaCompleta={!enPanel} enReposo={enReposo} />
      </View>
    </>
  );
}

/** El aviso «Tienes 1 frase por revisar.» entre los turnos del día. */
function esAvisoPorRevisar(a: Asistente, id: string): boolean {
  const i = indiceTarjetaAccion(id);
  return i !== null && a.vista.tarjetasAccion[i]?.tipo === 'por_interpretar';
}

/** B+ (D3): lo que cambió el día con el último registro de esta sesión (el «−$7» de la píldora); `null` si no hay. */
function deltaDelDia(turnos: Asistente['turnos']): number | null {
  for (let i = turnos.length - 1; i >= 0; i--) {
    const t = turnos[i];
    if (!t || t.de !== 'asistente' || t.clase !== 'registro') continue;
    return t.dia ? t.dia.delta : null;
  }
  return null;
}
