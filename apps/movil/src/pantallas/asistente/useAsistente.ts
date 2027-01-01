import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Centavos } from '@cartera/core';
import { interpretarReglas, type Interpretacion, type TurnoAnterior } from '@cartera/nlu';
import { abrirDestino, destinoVoz, RESPUESTA_ABRIR } from '../../asistente/abrir';
import { compartirReporte } from '../../reportes/compartir';
import { obtenerReporte, textoReporte } from '../../reportes/datos';
import { RESPUESTA_DESPEDIDA, RESPUESTA_GRACIAS, respuestaCharla } from '../../asistente/charla';
import { chipsIntencion, unirPrefijo, type ChipIntencion } from '../../asistente/chips';
import { leerConfirmacion, useConfirmacionPorVoz } from '../../asistente/confirmacion-voz';
import { leerPuedoGastar, turnoPuedoGastar, turnosPuedoGastar } from '../../asistente/puedo-gastar';
import {
  derivarTurnosDelDia,
  idTurnoRegistro,
  preguntaAbierta,
  respuestaDeTexto,
  ultimaRespuesta,
  useConversacion,
  type TurnoConversacion,
} from '../../asistente/conversacion';
import type { FlujoConversacional } from '../../asistente/flujos';
import {
  corregirEntendi,
  movimientoDeEntendi,
  textoDeAviso,
  turnoDeExplicacion,
  turnoRegistro,
  turnosDeFlujo,
  turnosDesdeResultado,
  type AccionesRegistro,
  type PrellenadoR2,
} from '../../asistente/registro';
import type { IdFlujo, Turno } from '../../asistente/tipos';
import {
  bucketLatencia,
  contarEsperandoConexion,
  deshacer as deshacerServicio,
  descartarPorInterpretar,
  explicar,
  funcionesPlan,
  listarCuentas,
  listarMovimientos,
  listarPorInterpretar,
  marcarObservacionVista,
  meAlcanza,
  mensajeError,
  obtenerHoy,
  obtenerObservaciones,
  obtenerPlan,
  registrarTexto,
  registrarTextoLocal,
  anotarPorVoz,
  declararPorVoz,
  patrimonioPorVoz,
  recordarPorVoz,
  repartirPorVoz,
  simularPorVoz,
  revisarPorInterpretar,
  type ConsultaMeAlcanza,
  type FiltroMovimientos,
  type Observacion,
  type OpcionesBloques,
  type OrigenDictado,
  type ResultadoTexto,
  type VistaHoy,
} from '../../servicios';
import { contextoInterprete } from '../../servicios/registrar';
import { useAnalitica } from '../../sesion/ProveedorAnalitica';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { useAppBloqueada } from '../../seguridad/ContextoBloqueo';
import { usePlanTienda } from '../../suscripciones/ProveedorPlan';
import {
  MENSAJES_DICTADO,
  useMicrofono,
  useSeguirPlatica,
  useVozAsistente,
  type FinHabla,
  type Microfono,
  type MotorDictado,
} from '../../voz';
import { lineaCambioDia } from '../principal/textos';
import { cifraHoyMostrada, useRecordarHoyVisto } from '../principal/useAvisoRegistro';
import {
  dejarTarjetaAbierta,
  suscribirGuardadosR2,
  suscribirPedidosAsistente,
  tomarGuardadosR2,
  tomarPedidoAsistente,
} from './r2';
import { PREFIJO_ME_ALCANZA, PREFIJO_ME_ALCANZA_ESCRITO } from './textos';
import { useProbabilidadDelDia } from './useProbabilidadDelDia';

/** Navegación que el asistente necesita de la ruta (`app/(tabs)/hoy.tsx`). */
export interface NavegacionAsistente {
  /** Movimientos; con filtro desde «Ver movimientos» de una consulta (`06 §6`). */
  alVerMovimientos: (filtro?: FiltroMovimientos) => void;
  /** Detalle de un movimiento registrado. */
  alVerMovimiento?: (transaccionId: string) => void;
  alConfigurarIngreso: () => void;
  /** R2 vacío («Registrar con formulario»). */
  alAbrirFormulario: () => void;
  /** R2 con lo dicho («Cambiar», reparación); sin esto abre R2 vacío. */
  alAbrirR2?: (p: PrellenadoR2) => void;
  /** Arqueo de efectivo (`02 §7`): insignia, «Contar efectivo» sin flujo o «traigo 300». */
  alAbrirArqueo?: (efectivoReal?: Centavos) => void;
  /** «¿Me alcanza?» (`02 §9`): con el botón del desglose (sin consulta) o diciendo «¿me alcanza para…?». */
  alAbrirMeAlcanza?: (consulta?: ConsultaMeAlcanza) => void;
  alAbrirAjustes?: () => void;
  /** Formulario largo de un flujo conversacional («Cambiar algo»). */
  alAbrirRuta?: (ruta: string | { pathname: string; params: Record<string, string> }) => void;
}

export interface OpcionesAsistente {
  navegacion: NavegacionAsistente;
  /** Reconocedor inyectable (pruebas). */
  motor?: MotorDictado;
  /** Abre con el campo de texto a la vista (y el foco). */
  abiertoAlInicio?: boolean;
  /** Micrófono del widget: empieza a escuchar al abrir. */
  dictarAlAbrir?: boolean;
  /** Id de una frase de «Por revisar» que se vuelve a interpretar al abrir. */
  fraseRevision?: string;
  /** Tras un «Entendí» que vino por voz, escucha un turno para «sí» / «no» (encendido por omisión). */
  confirmarPorVoz?: boolean;
  /** Opciones del cálculo por bloques de la probabilidad (pruebas). */
  bloques?: Omit<OpcionesBloques, 'senal'>;
  /** Solo los turnos de esta sesión (el panel dentro de otra pantalla no repite el día). */
  soloSesion?: boolean;
  /** Flujos conversacionales inyectables (pruebas); por omisión `FLUJOS`. */
  flujos?: Partial<Record<IdFlujo, FlujoConversacional<unknown>>>;
}

export interface Asistente {
  readonly vista: VistaHoy;
  /** «Lo que veo» ya calculado (se muestran dos). */
  readonly observaciones: readonly Observacion[];
  readonly turnos: readonly TurnoConversacion[];
  readonly idsSesion: ReadonlySet<string>;
  readonly microfono: Microfono;
  readonly escribiendo: boolean;
  readonly setEscribiendo: (v: boolean | ((x: boolean) => boolean)) => void;
  readonly texto: string;
  readonly setTexto: (t: string) => void;
  readonly interpretando: boolean;
  /** Escuchando el «sí» / «no» de una tarjeta «Entendí» que vino por voz. */
  readonly escuchandoConfirmacion: boolean;
  readonly parcialConfirmacion: string;
  readonly esperandoConexion: number;
  readonly chips: readonly ChipIntencion[];
  readonly enviar: (frase: string, origen: OrigenDictado) => void;
  readonly tocarChip: (chip: ChipIntencion) => void;
  /** «¿Me alcanza?» del dock: escucha (o escribe) con «me alcanza para…». */
  readonly preguntarMeAlcanza: () => void;
  readonly abrirFormulario: () => void;
  /** Turnos de tarjeta: lo que guardó la tarjeta vuelve como resultado o como mensaje. */
  readonly alResultadoTarjeta: (id: string, r: ResultadoTexto) => void;
  readonly alListoTarjeta: (id: string, mensaje: string) => void;
  readonly resolver: (id: string) => void;
  /** «No guardar» en una tarjeta «Entendí»: lo mismo que decir «cancela». */
  readonly descartarTarjeta: (id: string) => void;
  readonly verDesglose: boolean;
  readonly setVerDesglose: (v: boolean | ((x: boolean) => boolean)) => void;
  readonly plus: ReturnType<typeof funcionesPlan>;
  readonly conTienda: boolean;
  /** El asistente está hablando (para el indicador). */
  readonly hablando: boolean;
  /** Para la raíz de la pantalla: cualquier toque calla la voz. */
  readonly cortarAlTocar: ReturnType<typeof useVozAsistente>['cortarAlTocar'];
}

/** Se dijo algo que suena a corrección de la tarjeta, pero no se leyó qué fila cambiar. */
const NO_SUPE_QUE_CAMBIAR = 'No supe qué cambiar. Toca «Cambiar» para corregirlo o dímelo de otra forma.';

/** «Cancela», «no lo guardes»: la tarjeta se retira sin guardar. */
const NO_LO_GUARDE = 'Va, no lo guardé.';

/** Desde cuántas palabras lo oído mientras se espera el «sí» se toma como otra frase. */
const PALABRAS_DE_UNA_FRASE = 3;

/** La tarjeta «Entendí» que sigue esperando respuesta: es lo último que dijo el asistente. */
function entendiPendiente(turnos: readonly TurnoConversacion[]): Extract<Turno, { clase: 'entendi' }> | null {
  for (let i = turnos.length - 1; i >= 0; i--) {
    const t = turnos[i];
    if (!t || t.de !== 'asistente') continue;
    // «No supe qué cambiar» habla de la tarjeta: sigue esperando.
    if (t.clase === 'texto' && t.texto === NO_SUPE_QUE_CAMBIAR) continue;
    return t.clase === 'entendi' ? t : null;
  }
  return null;
}

/**
 * Toda la conversación del asistente sin UI (Ola 7 §4): turnos derivados del día + sesión, envío de frases (nivel 0
 * al instante; nube si hay), resultados → turnos, preguntas abiertas que se contestan hablando, confirmación por voz,
 * chips de intención, R2 y flujos. La pantalla (`PantallaAsistente`) solo pinta.
 */
export function useAsistente(o: OpcionesAsistente): Asistente {
  const { navegacion: nav, confirmarPorVoz = true } = o;
  const { ctx, refrescar, nube } = useSesion();
  const registrarEvento = useAnalitica();
  const { abrirPlan } = usePlanTienda();
  const vista = useVista(obtenerHoy);
  const plus = useVista(funcionesPlan);
  const plan = useVista(obtenerPlan).plan;
  // La voz del asistente (V-2): «Contestarte en voz», la voz y la velocidad guardadas en Ajustes › Voz.
  const voz = useVozAsistente();
  const observaciones = useVista(obtenerObservaciones);
  // «N frases esperan internet» solo si hay intérprete en internet: sin nube nunca se promete (criterio 12).
  const enCola = useVista(contarEsperandoConexion);
  const esperandoConexion = nube ? enCola : 0;
  const movimientosHoy = useVista((c) => {
    const hoy = c.reloj.hoy();
    return listarMovimientos(c, { desde: hoy, hasta: hoy }).flatMap((d) => d.movimientos);
  });
  const cuentas = useVista(listarCuentas);
  const probabilidad = useProbabilidadDelDia(plus.probabilidad && vista.estado !== 'sin_ingreso', o.bloques);

  const [verDesglose, setVerDesglose] = useState(false);
  const [escribiendo, setEscribiendo] = useState(o.abiertoAlInicio ?? false);
  const [texto, setTexto] = useState('');
  const [interpretando, setInterpretando] = useState(o.fraseRevision !== undefined);
  /** Tarjeta «Entendí» que vino por voz y espera «sí» / «no» hablado; `clave` vuelve a escuchar tras un cambio. */
  const [confirmacion, setConfirmacion] = useState<{ id: string; clave: number } | null>(null);
  const confirmacionRef = useRef(confirmacion);

  // La cifra que se ve ahora: el «antes» de «Tu día pasa de $220 a $214».
  const cifraVista = cifraHoyMostrada(vista);
  useRecordarHoyVisto(cifraVista);
  const cifraRef = useRef(cifraVista);

  // La navegación va por referencia (cambia en cada render de la ruta) y se lee solo al tocar algo.
  const navRef = useRef(nav);
  useEffect(() => {
    navRef.current = nav;
    cifraRef.current = cifraVista;
    confirmacionRef.current = confirmacion;
  });
  const conArqueo = nav.alAbrirArqueo !== undefined;
  const irMovimientos = useCallback((f?: FiltroMovimientos) => navRef.current.alVerMovimientos(f), []);
  const irMovimiento = useCallback((id: string) => navRef.current.alVerMovimiento?.(id), []);
  const irArqueo = useCallback(() => navRef.current.alAbrirArqueo?.(), []);

  const soloSesion = o.soloSesion === true;
  const derivados = useMemo(
    () =>
      soloSesion
        ? []
        : derivarTurnosDelDia(
            // Las acciones solo se guardan en los turnos y se llaman al tocar (no durante el render).
            // eslint-disable-next-line react-hooks/refs
            {
              movimientosHoy,
              observaciones,
              probabilidad: plus.probabilidad ? probabilidad : null,
              tarjetaDelDia: plus.tarjetaDelDia ? (vista.tarjetaDelDia?.texto ?? null) : null,
              acciones: {
                verMovimientos: irMovimientos,
                verMovimiento: irMovimiento,
                ocultarObservacion: (clave) => {
                  marcarObservacionVista(ctx, clave);
                  refrescar();
                },
                ...(conArqueo ? { abrirArqueo: irArqueo } : {}),
                verDesglose: () => setVerDesglose(true),
              },
            },
            vista,
          ),
    [
      vista,
      movimientosHoy,
      observaciones,
      probabilidad,
      plus,
      ctx,
      refrescar,
      conArqueo,
      soloSesion,
      irMovimientos,
      irMovimiento,
      irArqueo,
    ],
  );
  const { turnos, sesion, agregar, reemplazar, resolver, sustituir, nuevoId } = useConversacion(derivados);
  const turnosRef = useRef(turnos);
  useEffect(() => {
    turnosRef.current = turnos;
  }, [turnos]);

  /** El último turno entendido de esta sesión (`06 §15`); no se guarda: al relanzar la app la plática empieza de cero. */
  const anteriorRef = useRef<TurnoAnterior | null>(null);
  /** Solo para la analítica (`03 §8`): cuándo empezó, qué nivel respondió y si hubo que preguntar. */
  const medicion = useRef<{ inicio: number; nivel: 'reglas' | 'nube'; pregunto: boolean } | null>(null);
  const enRevision = useRef<string | null>(o.fraseRevision ?? null);
  const prefijo = useRef<string | null>(null);
  /** Deja de esperar el «sí» hablado (cualquier toque, o la tarjeta ya se contestó). */
  const cancelarConfirmacion = useRef<() => void>(() => {});

  const contarRegistro = useCallback(
    (origen: OrigenDictado) => {
      const m = medicion.current;
      medicion.current = null;
      registrarEvento({
        nombre: 'movimiento_registrado',
        propiedades: {
          origen,
          pregunto: m?.pregunto ?? false,
          espacio: 'personal',
          ...(m ? { nivel_interprete: m.nivel } : {}),
          ...(m && !m.pregunto ? { latencia_bucket: bucketLatencia(Date.now() - m.inicio) } : {}),
        },
      });
    },
    [registrarEvento],
  );

  /** La frase en revisión ya no hace falta: se quita de «Por revisar». */
  const terminarRevision = useCallback(() => {
    const id = enRevision.current;
    enRevision.current = null;
    if (!id) return;
    try {
      descartarPorInterpretar(ctx, id);
    } catch {
      // Ya no existe.
    }
  }, [ctx]);

  const cambioDia = useCallback((): string | null => {
    const antes = cifraRef.current;
    if (antes === null) return null;
    try {
      const despues = cifraHoyMostrada(obtenerHoy(ctx));
      return despues === null || despues === antes ? null : lineaCambioDia(antes, despues);
    } catch {
      return null;
    }
  }, [ctx]);

  const abrirR2 = useCallback((p: PrellenadoR2) => {
    const n = navRef.current;
    if (n.alAbrirR2) n.alAbrirR2(p);
    else n.alAbrirFormulario();
  }, []);

  /**
   * La respuesta hablada, en un solo lugar (`voz.decirTurno`, la frase corta de `fraseHablada`): qué se registró o
   * qué pasa con tu día y, tras un registro, cuánto puedes gastar hoy. Resuelve al terminar de hablar.
   */
  const decirTurno = voz.decirTurno;
  const seguirRef = useRef<() => void>(() => {});
  const contestarEnVoz = useCallback(
    (turno: TurnoConversacion): Promise<FinHabla> => {
      if (turno.de !== 'asistente' || turno.clase === 'tarjeta') return Promise.resolve('omitida');
      let hoyPuedes: number | null = null;
      if (turno.clase === 'registro') {
        try {
          hoyPuedes = obtenerHoy(ctx).hoyPuedesCentavos;
        } catch {
          hoyPuedes = null;
        }
      }
      return decirTurno(turno, { hoyPuedes }).then((fin) => {
        // «Seguir la plática»: no tras «gracias», ni si no se entendió (podría ser ruido), ni antes del «sí» de una tarjeta.
        const cierra =
          turno.clase === 'entendi' ||
          turno.clase === 'no_entendi' ||
          (turno.clase === 'texto' &&
            (turno.texto === RESPUESTA_GRACIAS || turno.texto === RESPUESTA_DESPEDIDA));
        if (fin === 'dicha' && !cierra) seguirRef.current();
        return fin;
      });
    },
    [ctx, decirTurno],
  );

  // `enviar` y `mostrar` se llaman entre sí (aclarar, reparación, «Sí, regístralo»): van por referencia.
  const enviarRef = useRef<(frase: string, origen: OrigenDictado, nueva?: boolean, dicho?: string) => void>(
    () => {},
  );
  const mostrarRef = useRef<
    (r: ResultadoTexto, origen: OrigenDictado, oido: string, reemplaza?: string) => void
  >(() => {});

  const conPlusMeAlcanza = plus.meAlcanza;
  const acciones = useCallback(
    (origen: OrigenDictado, oido: string): AccionesRegistro => {
      const a: AccionesRegistro = {
        porVoz: origen === 'voz',
        oido,
        plan,
        nuevoId,
        cambioDia,
        deshacer: (token) => {
          deshacerServicio(ctx, token);
          refrescar();
        },
        agregar,
        reemplazar,
        refrescar,
        mostrar: (r, reemplaza) => mostrarRef.current(r, origen, oido, reemplaza),
        enviar: (frase, dicho) => enviarRef.current(frase, origen, true, dicho),
        corregirOido: (frase) => {
          setTexto(frase);
          setEscribiendo(true);
        },
        abrirR2,
        verMovimientos: (filtro) => navRef.current.alVerMovimientos(filtro),
        verMovimiento: (id) => navRef.current.alVerMovimiento?.(id),
        ...(navRef.current.alAbrirMeAlcanza
          ? { abrirMeAlcanza: (c: ConsultaMeAlcanza) => navRef.current.alAbrirMeAlcanza?.(c) }
          : {}),
        abrirArqueo: (efectivo) => navRef.current.alAbrirArqueo?.(efectivo),
        abrirIngreso: () => navRef.current.alConfigurarIngreso(),
        abrirRuta: (ruta, reemplaza) => {
          // Solo los formularios de `/registrar` avisan aquí lo que guardan.
          const camino = typeof ruta === 'string' ? ruta : ruta.pathname;
          if (reemplaza && camino.startsWith('/registrar')) dejarTarjetaAbierta(reemplaza);
          navRef.current.alAbrirRuta?.(ruta);
        },
        explicar: (pregunta, id) => {
          explicar(ctx, pregunta, { nube, registrarEvento })
            .then((e) =>
              reemplazar(
                turnoDeExplicacion(id, e, { verMovimientos: (f) => navRef.current.alVerMovimientos(f) }),
              ),
            )
            .catch((e: unknown) =>
              reemplazar({ id, de: 'asistente', clase: 'texto', texto: mensajeError(e) }),
            );
        },
        ...(o.flujos ? { flujos: o.flujos } : {}),
        // «¿Puedo gastar?» con Plus (o su prueba): las opciones se calculan aparte y el turno se rehace al tenerlas.
        ...(conPlusMeAlcanza
          ? {
              calcularPuedoGastar: (consulta: ConsultaMeAlcanza, id: string) => {
                meAlcanza(ctx, consulta, o.bloques ?? {})
                  .then((v) => reemplazar(turnoPuedoGastar(ctx, consulta, a, id, v)))
                  .catch(() => reemplazar(turnoPuedoGastar(ctx, consulta, a, id)));
              },
            }
          : {}),
      };
      return a;
    },
    [
      abrirR2,
      agregar,
      cambioDia,
      conPlusMeAlcanza,
      ctx,
      nube,
      nuevoId,
      plan,
      refrescar,
      reemplazar,
      registrarEvento,
      o.flujos,
      o.bloques,
    ],
  );

  const mostrar = useCallback(
    (r: ResultadoTexto, origen: OrigenDictado, oido: string, reemplaza?: string) => {
      const nuevos = turnosDesdeResultado(ctx, r, acciones(origen, oido));
      if (reemplaza) {
        // La tarjeta ya se contestó: ya no se espera el «sí» hablado.
        if (confirmacionRef.current?.id === reemplaza) cancelarConfirmacion.current();
      }
      // El resultado ocupa el lugar de su tarjeta; si pregunta algo más, va al final: es lo que sigue.
      const pregunta = nuevos.some(
        (t) =>
          t.de === 'asistente' && (t.clase === 'pregunta' || t.clase === 'entendi' || t.clase === 'tarjeta'),
      );
      if (reemplaza && !pregunta) sustituir(reemplaza, ...nuevos);
      else {
        if (reemplaza) resolver(reemplaza);
        agregar(...nuevos);
      }
      switch (r.resultado) {
        case 'registrado':
        case 'registrado_msi':
        case 'registrado_division':
        case 'registrado_tanda':
          contarRegistro(origen);
          terminarRevision();
          break;
        case 'corregido':
        case 'anulado':
        case 'pasar_a_meses':
        case 'configurado':
        case 'colchon_configurado':
        case 'plan':
        case 'tarjeta_configurada':
        case 'consulta':
        case 'explicar':
        case 'arqueo':
        case 'me_alcanza':
          terminarRevision();
          break;
        default:
          if (medicion.current) medicion.current.pregunto = true;
      }
      refrescar();
      const primero = nuevos[0];
      if (origen !== 'voz' || !primero || primero.de !== 'asistente') return;
      if (primero.clase === 'entendi' && confirmarPorVoz) {
        // Primero se dice la tarjeta y solo al terminar se abre el micrófono (abrirlo corta la voz); si un toque la
        // cortó, ya no se escucha el «sí».
        const id = primero.id;
        void contestarEnVoz(primero).then((fin) => {
          if (fin !== 'cortada') setConfirmacion({ id, clave: 0 });
        });
      } else void contestarEnVoz(primero);
    },
    [
      acciones,
      agregar,
      confirmarPorVoz,
      contarRegistro,
      contestarEnVoz,
      ctx,
      refrescar,
      resolver,
      sustituir,
      terminarRevision,
    ],
  );
  useEffect(() => {
    mostrarRef.current = mostrar;
  }, [mostrar]);

  /** La persona no quiere guardar lo de la tarjeta: se retira y se dice. */
  const descartarTarjeta = useCallback(
    (id: string) => {
      if (confirmacionRef.current?.id === id) cancelarConfirmacion.current();
      // Si después se habló de otra cosa, ese hilo sigue.
      if (entendiPendiente(turnosRef.current)?.id === id) anteriorRef.current = null;
      terminarRevision();
      sustituir(id, { id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: NO_LO_GUARDE });
      refrescar();
    },
    [nuevoId, refrescar, sustituir, terminarRevision],
  );

  /** Lo que se dictó mientras se interpretaba la frase anterior: espera su turno. */
  const enEspera = useRef<{ frase: string; origen: OrigenDictado }[]>([]);
  const enviar = useCallback(
    (frase: string, origen: OrigenDictado, nueva = false, dicho?: string) => {
      const limpio = frase.trim();
      if (limpio === '') return;
      if (interpretando) {
        enEspera.current.push({ frase: limpio, origen });
        return;
      }
      const porVoz = origen === 'voz';
      // Una pregunta abierta se contesta hablando o escribiendo (un chip o su campo); lo demás es frase nueva.
      const abierta = nueva ? null : preguntaAbierta(turnosRef.current);
      if (abierta) {
        const r = respuestaDeTexto(abierta, limpio, porVoz);
        if (r.tipo === 'chip' || abierta.campo) {
          setTexto('');
          abierta.responder(r);
          return;
        }
      }
      // Una tarjeta «Entendí» sin contestar: lo que se diga o se escriba le contesta primero a ella. Sin esto, «eran
      // 5,800», «no, en efectivo» o «cancélalo» corregían o borraban el movimiento anterior, que ya estaba guardado.
      let anterior = anteriorRef.current;
      const pendiente = nueva ? null : entendiPendiente(turnosRef.current);
      if (pendiente) {
        const propuesta = pendiente.propuesta;
        const contexto = contextoInterprete(ctx);
        // Un movimiento completo («tacos 80 en efectivo») es frase nueva, no respuesta a la tarjeta.
        const esNueva = interpretarReglas(limpio, contexto)?.intencion === 'registrar';
        const mov = movimientoDeEntendi(propuesta);
        const lectura = esNueva
          ? null
          : leerConfirmacion(limpio, {
              ...contexto,
              filas: [
                ...(propuesta.monto !== undefined ? ['monto'] : []),
                ...propuesta.filas.map((f) => f.clave),
              ],
              ...(mov ? { movimiento: mov } : {}),
            });
        if (lectura) {
          setTexto('');
          if (confirmacionRef.current) cancelarConfirmacion.current();
          if (lectura.tipo === 'si') {
            // Con «Sí» inactivo (falta elegir la cuenta) no guarda: la tarjeta espera el toque.
            if (!propuesta.confirmar.deshabilitado) {
              Promise.resolve()
                .then(() => propuesta.confirmar.accion())
                .catch((e: unknown) =>
                  agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) }),
                );
            }
          } else if (lectura.tipo === 'no' && lectura.descartar) {
            descartarTarjeta(pendiente.id);
          } else if (lectura.tipo === 'no') {
            void propuesta.cambiar?.accion();
          } else {
            const nuevo = lectura.cambios.length > 0 ? corregirEntendi(propuesta, lectura.cambios) : null;
            if (nuevo) reemplazar(nuevo);
            else
              agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: NO_SUPE_QUE_CAMBIAR });
          }
          return;
        }
        // Frase nueva con la tarjeta todavía abierta: no es seguimiento del movimiento de antes.
        anterior = null;
      }
      setTexto('');
      const previa = ultimaRespuesta(turnosRef.current);
      agregar({ id: nuevoId('persona'), de: 'persona', texto: dicho ?? limpio, porVoz });
      medicion.current = { inicio: Date.now(), nivel: 'reglas', pregunto: false };
      // El turno anterior (lo dicho y lo entendido) da sentido a «¿y la semana pasada?» o «no, en efectivo» (06 §15);
      // lo que se entienda ahora será el anterior de la siguiente frase.
      const conversacion = {
        anterior,
        alInterpretar: (i: Interpretacion) => {
          anteriorRef.current = { frase: limpio, interpretacion: i };
        },
      };
      // Lo que queda en una tarjeta por confirmar todavía no está guardado: no puede ser el «anterior» que una
      // corrección («no, eran 40») vaya a cambiar.
      const olvidarSiEsperaConfirmacion = (r: ResultadoTexto) => {
        if (r.resultado.startsWith('confirmar') || r.resultado === 'varios') anteriorRef.current = null;
      };
      let local: ResultadoTexto | null;
      try {
        local =
          registrarTextoLocal(ctx, limpio, origen, conversacion) ??
          repartirPorVoz(ctx, limpio, origen) ??
          anotarPorVoz(ctx, limpio, origen) ??
          recordarPorVoz(ctx, limpio, origen) ??
          patrimonioPorVoz(ctx, limpio, origen) ??
          declararPorVoz(ctx, limpio, origen) ??
          simularPorVoz(ctx, limpio);
      } catch (e) {
        agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) });
        return;
      }
      // «Abre mis tarjetas», «muéstrame mis gastos de comida»: se abre desde el teléfono (06 §9.7).
      const destino = local === null ? destinoVoz(ctx, limpio) : null;
      if (destino?.clase === 'pregunta') {
        local = registrarTextoLocal(ctx, destino.frase, origen, conversacion);
      } else if (destino?.clase === 'reporte') {
        const reporte = obtenerReporte(ctx, destino);
        const turno: Turno = {
          id: nuevoId('texto'),
          de: 'asistente',
          clase: 'texto',
          texto: textoReporte(reporte),
        };
        agregar(turno);
        if (porVoz) void contestarEnVoz(turno);
        if (reporte.cuantos > 0) {
          compartirReporte(reporte, /\bexcel\b/i.test(limpio) ? 'xlsx' : 'pdf').catch((e: unknown) =>
            agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) }),
          );
        }
        return;
      } else if (destino) {
        const nav = navRef.current;
        const abierto = abrirDestino(destino, {
          ...nav,
          alAbrirArqueo: nav.alAbrirArqueo && (() => nav.alAbrirArqueo?.()),
          alAbrirMeAlcanza: nav.alAbrirMeAlcanza && (() => nav.alAbrirMeAlcanza?.()),
        });
        if (abierto) {
          agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: RESPUESTA_ABRIR });
          return;
        }
      }
      // «Hola», «gracias», «¿qué puedes hacer?», «¿mande?»: charla corta en el teléfono, sin intérprete ni nube.
      const charla = local === null ? respuestaCharla(limpio, previa) : null;
      if (charla) {
        const turno: Turno = { id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: charla };
        agregar(turno);
        if (porVoz) void contestarEnVoz(turno);
        return;
      }
      // «¿Puedo gastar 500 en unos tenis?» se contesta en el teléfono (cero tokens) si el nivel 0 no la tomó.
      const puedo = local === null || local.resultado === 'no_entendi' ? leerPuedoGastar(limpio) : null;
      if (puedo) {
        // Es una simulación: «¿y a 6 meses?» o «¿y si espero a la quincena?» la siguen.
        if (puedo.precio !== null) {
          anteriorRef.current = {
            frase: limpio,
            interpretacion: {
              intencion: 'simular',
              compra: {
                precio: puedo.precio,
                ...(puedo.descripcion ? { descripcion: puedo.descripcion } : {}),
              },
            },
          };
        }
        const turnos = turnosPuedoGastar(ctx, puedo, acciones(origen, limpio));
        agregar(...turnos);
        const primero = turnos[0];
        if (porVoz && primero) void contestarEnVoz(primero);
        return;
      }
      if (local) {
        olvidarSiEsperaConfirmacion(local);
        mostrar(local, origen, limpio);
        return;
      }
      medicion.current.nivel = 'nube';
      setInterpretando(true);
      registrarTexto(ctx, limpio, origen, { nube, ...conversacion })
        .then((r) => {
          olvidarSiEsperaConfirmacion(r);
          mostrar(r, origen, limpio);
        })
        .catch((e: unknown) =>
          agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) }),
        )
        .finally(() => setInterpretando(false));
    },
    [
      acciones,
      agregar,
      contestarEnVoz,
      ctx,
      descartarTarjeta,
      interpretando,
      mostrar,
      nube,
      nuevoId,
      reemplazar,
    ],
  );
  useEffect(() => {
    enviarRef.current = enviar;
  }, [enviar]);
  // Al terminar la frase anterior sigue la que esperaba. Un «sí» dicho antes de ver la tarjeta no la confirma, y un
  // movimiento completo no contesta la pregunta que acaba de salir. Van de una en una: `vuelta` avisa que ya se mandó
  // la anterior (si esa pasó a la nube, `interpretando` detiene a la que sigue).
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (interpretando) return;
    let siguiente = enEspera.current.shift();
    while (siguiente && leerConfirmacion(siguiente.frase)?.tipo === 'si')
      siguiente = enEspera.current.shift();
    if (!siguiente) return;
    const { frase, origen } = siguiente;
    // Fuera del cuerpo del efecto: enviar actualiza estado.
    void Promise.resolve().then(() => {
      const completa = interpretarReglas(frase, contextoInterprete(ctx))?.intencion === 'registrar';
      enviarRef.current(frase, origen, completa);
      setVuelta((n) => n + 1);
    });
  }, [ctx, interpretando, vuelta]);

  // El micrófono de la pantalla: frase nueva o respuesta a una pregunta abierta (con chip de prefijo si se tocó).
  const microfonoBase = useMicrofono({
    ...(o.motor ? { motor: o.motor } : {}),
    alTerminar: (t) => {
      const p = prefijo.current;
      prefijo.current = null;
      enviarRef.current(p ? unirPrefijo(p, t) : t, 'voz');
    },
  });
  const { iniciar: iniciarMicrofono, cancelar: cancelarMicrofono } = microfonoBase;
  const { seguir, automatico, soltar } = useSeguirPlatica({
    activa: voz.seguirPlatica,
    iniciar: iniciarMicrofono,
    cancelar: cancelarMicrofono,
  });
  useEffect(() => {
    seguirRef.current = seguir;
  }, [seguir]);

  // Detrás de la cortina de bloqueo no se escucha: lo pedido (el micrófono del widget) espera a que se desbloquee.
  const bloqueada = useAppBloqueada();
  useEffect(() => {
    if (bloqueada) cancelarMicrofono();
  }, [bloqueada, cancelarMicrofono]);

  // Tras un «Entendí» que vino por voz: escucha un turno de hasta 6 s (`useConfirmacionPorVoz`, A-2). «Sí» confirma,
  // «no» abre «Cambiar», «no, fue con la Nu» / «eran 40» cambia la fila y vuelve a escuchar; si no oye nada, la
  // tarjeta espera el toque. Cualquier toque lo cancela.
  const turnoConfirmar = confirmacion
    ? turnos.find(
        (t): t is Extract<Turno, { clase: 'entendi' }> =>
          t.id === confirmacion.id && t.de === 'asistente' && t.clase === 'entendi',
      )
    : undefined;
  const propuestaConfirmar = turnoConfirmar?.propuesta;
  const movimiento = propuestaConfirmar ? movimientoDeEntendi(propuestaConfirmar) : null;
  const contextoConfirmacion = useMemo(
    () =>
      propuestaConfirmar
        ? {
            ...contextoInterprete(ctx),
            // La cifra grande también se corrige hablando («eran 40»): cuenta como fila `monto`.
            filas: [
              ...(propuestaConfirmar.monto !== undefined ? ['monto'] : []),
              ...propuestaConfirmar.filas.map((f) => f.clave),
            ],
            ...(movimiento ? { movimiento } : {}),
          }
        : {},
    [ctx, propuestaConfirmar, movimiento],
  );
  const porVoz = useConfirmacionPorVoz({
    activo: propuestaConfirmar !== undefined && !bloqueada,
    clave: `${confirmacion?.id ?? ''}:${confirmacion?.clave ?? 0}`,
    contexto: contextoConfirmacion,
    ...(o.motor ? { motor: o.motor } : {}),
    alSi: () => {
      setConfirmacion(null);
      // Con «Sí» inactivo (falta elegir la cuenta) un «sí» dicho no guarda: la tarjeta espera el toque.
      if (!propuestaConfirmar || propuestaConfirmar.confirmar.deshabilitado) return;
      Promise.resolve()
        .then(() => propuestaConfirmar.confirmar.accion())
        .catch((e: unknown) =>
          agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) }),
        );
    },
    alNo: (descartar) => {
      const id = confirmacion?.id;
      setConfirmacion(null);
      if (descartar && id !== undefined) {
        descartarTarjeta(id);
        return;
      }
      void propuestaConfirmar?.cambiar?.accion();
    },
    alCambio: ({ cambios }) => {
      const nuevo = propuestaConfirmar ? corregirEntendi(propuestaConfirmar, cambios) : null;
      if (!nuevo) {
        setConfirmacion(null);
        return;
      }
      reemplazar(nuevo);
      // La tarjeta cambió: se escucha otro turno para el «sí».
      setConfirmacion((c) => (c ? { id: c.id, clave: c.clave + 1 } : c));
    },
    alOtro: (dicho) => {
      setConfirmacion(null);
      // Habló de otra cosa: se atiende y la tarjeta sigue ahí. Una o dos palabras sueltas pueden ser ruido.
      if (dicho.trim().split(/\s+/).length >= PALABRAS_DE_UNA_FRASE) enviarRef.current(dicho, 'voz');
    },
  });
  const cancelarPorVoz = porVoz.cancelar;
  useEffect(() => {
    cancelarConfirmacion.current = () => {
      cancelarPorVoz();
      setConfirmacion(null);
    };
  }, [cancelarPorVoz]);

  // Cualquier toque en el micrófono deja de esperar el «sí» hablado.
  const microfono: Microfono = useMemo(
    () => ({
      ...microfonoBase,
      // Se abrió solo y nadie habló: la plática termina sin reclamo.
      aviso: automatico && microfonoBase.aviso === MENSAJES_DICTADO.sin_voz ? null : microfonoBase.aviso,
      boton: {
        ...microfonoBase.boton,
        alPresionarDentro: () => {
          if (confirmacionRef.current) cancelarConfirmacion.current();
          soltar();
          microfonoBase.boton.alPresionarDentro();
        },
        // Con el lector de pantalla pasa lo mismo: si no, los dos oyen la frase.
        alAccionAccesible: (e) => {
          if (confirmacionRef.current) cancelarConfirmacion.current();
          soltar();
          microfonoBase.boton.alAccionAccesible(e);
        },
      },
    }),
    [automatico, microfonoBase, soltar],
  );

  /** «Revisar» desde «Por revisar»: se interpreta de nuevo con la fecha en que se dijo. */
  const vigenteRevision = useRef(true);
  useEffect(
    () => () => {
      vigenteRevision.current = false;
    },
    [],
  );
  const revisarFrase = useCallback(
    (id: string) => {
      enRevision.current = id;
      setInterpretando(true);
      const frase = listarPorInterpretar(ctx).find((f) => f.id === id);
      revisarPorInterpretar(ctx, id, nube)
        .then((r) => {
          if (!vigenteRevision.current) return;
          if (frase) agregar({ id: nuevoId('persona'), de: 'persona', texto: frase.texto, porVoz: false });
          if (r) mostrar(r, frase?.origen ?? 'texto', frase?.texto ?? '');
          refrescar();
        })
        .catch((e: unknown) => {
          if (vigenteRevision.current)
            agregar({ id: nuevoId('texto'), de: 'asistente', clase: 'texto', texto: mensajeError(e) });
        })
        .finally(() => {
          if (vigenteRevision.current) setInterpretando(false);
        });
    },
    [agregar, ctx, mostrar, nube, nuevoId, refrescar],
  );

  const dictarAlAbrir = useRef(o.dictarAlAbrir === true);
  useEffect(() => {
    if (bloqueada || !dictarAlAbrir.current) return;
    dictarAlAbrir.current = false;
    void iniciarMicrofono();
  }, [bloqueada, iniciarMicrofono]);
  useEffect(() => {
    const frase = o.fraseRevision;
    // Fuera del cuerpo del efecto: revisar actualiza estado.
    if (frase) void Promise.resolve().then(() => revisarFrase(frase));
    // Solo al montar: «Revisar» abre la pantalla una vez por toque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enlaces de antes (`/registrar?dictar=1`, `/registrar?frase=<id>`): la ruta los deja y aquí se atienden.
  useEffect(() => {
    if (bloqueada) return;
    const atender = () => {
      const p = tomarPedidoAsistente();
      if (!p) return;
      if (p.tipo === 'dictar') void iniciarMicrofono();
      else if (p.tipo === 'escribir') setEscribiendo(true);
      else revisarFrase(p.frase);
    };
    atender();
    return suscribirPedidosAsistente(atender);
  }, [bloqueada, iniciarMicrofono, revisarFrase]);

  // Lo que se guardó en `/registrar` (R2 o un formulario largo) vuelve como turno «Registré…» con Deshacer.
  useEffect(() => {
    const recoger = () => {
      const guardados = tomarGuardadosR2();
      if (guardados.length === 0) return;
      const a = acciones('texto', '');
      for (const g of guardados) {
        if (g.tipo === 'resultado') {
          mostrarRef.current(g.resultado, 'texto', '', g.tarjeta);
          continue;
        }
        // Salió de «Cambiar»: ya quedó guardado aquí. Con la tarjeta viva, su «Sí» lo registraría otra vez.
        if (g.tarjeta !== undefined) {
          if (confirmacionRef.current?.id === g.tarjeta) cancelarConfirmacion.current();
          terminarRevision();
        }
        const poner = (t: TurnoConversacion) =>
          g.tarjeta === undefined ? agregar(t) : sustituir(g.tarjeta, t);
        if (g.tipo === 'mensaje') {
          poner(turnoRegistro(a, { id: nuevoId('listo'), texto: g.mensaje }));
          continue;
        }
        const m = g.movimiento;
        poner(
          turnoRegistro(a, {
            id: idTurnoRegistro([m.transaccionId]),
            texto: textoDeAviso(m.mensaje),
            deshacer: m.deshacer,
            transaccionId: m.transaccionId,
          }),
        );
      }
      refrescar();
    };
    recoger();
    return suscribirGuardadosR2(recoger);
  }, [acciones, agregar, nuevoId, refrescar, sustituir, terminarRevision]);

  const hayEfectivo = cuentas.tienes.some((c) => c.subtipo === 'efectivo');
  const hayTarjetas = cuentas.debes.some((d) => d.tipo === 'tarjeta');
  const chips = chipsIntencion({ hayEfectivo, hayTarjetas });

  const tocarChip = useCallback(
    (chip: ChipIntencion) => {
      if (confirmacionRef.current) cancelarConfirmacion.current();
      if (chip.accion.tipo === 'prefijo') {
        if (escribiendo) {
          setTexto(chip.accion.texto);
          return;
        }
        prefijo.current = chip.accion.texto;
        void iniciarMicrofono();
        return;
      }
      const flujo = turnosDeFlujo(ctx, chip.accion.flujo, null, acciones('texto', ''));
      if (flujo) {
        agregar(...flujo);
        return;
      }
      if (chip.accion.flujo === 'arqueo') navRef.current.alAbrirArqueo?.();
      else abrirR2({ tipo: 'pago_tarjeta' });
    },
    [abrirR2, acciones, agregar, ctx, escribiendo, iniciarMicrofono],
  );

  /**
   * «¿Me alcanza?» del dock (dirección B): escucha con «me alcanza para…» (o lo escribe en el campo abierto), como el
   * chip «¿Puedo gastar…?»; la respuesta llega a la conversación (`asistente/puedo-gastar`).
   */
  const preguntarMeAlcanza = useCallback(() => {
    if (confirmacionRef.current) cancelarConfirmacion.current();
    if (escribiendo) {
      setTexto(PREFIJO_ME_ALCANZA_ESCRITO);
      return;
    }
    prefijo.current = PREFIJO_ME_ALCANZA;
    void iniciarMicrofono();
  }, [escribiendo, iniciarMicrofono]);

  const alResultadoTarjeta = useCallback(
    (id: string, r: ResultadoTexto) => mostrar(r, 'texto', '', id),
    [mostrar],
  );
  const alListoTarjeta = useCallback(
    (id: string, mensaje: string) => {
      sustituir(id, turnoRegistro(acciones('texto', ''), { id: nuevoId('listo'), texto: mensaje }));
      terminarRevision();
      refrescar();
    },
    [acciones, nuevoId, refrescar, sustituir, terminarRevision],
  );

  const idsSesion = useMemo(() => new Set(sesion.map((t) => t.id)), [sesion]);

  return {
    vista,
    observaciones,
    turnos,
    idsSesion,
    microfono,
    escribiendo,
    setEscribiendo: (v) => {
      if (confirmacionRef.current) cancelarConfirmacion.current();
      setEscribiendo(v);
    },
    texto,
    setTexto,
    interpretando,
    escuchandoConfirmacion: porVoz.escuchando,
    parcialConfirmacion: porVoz.parcial,
    esperandoConexion,
    chips,
    enviar: (frase, origen) => {
      if (confirmacionRef.current) cancelarConfirmacion.current();
      // Ya contestó por escrito: «No te escuché» de antes no se queda en la pantalla.
      cancelarMicrofono();
      enviar(frase, origen);
    },
    tocarChip,
    preguntarMeAlcanza,
    abrirFormulario: () => navRef.current.alAbrirFormulario(),
    alResultadoTarjeta,
    alListoTarjeta,
    resolver,
    descartarTarjeta,
    verDesglose,
    setVerDesglose,
    plus,
    conTienda: abrirPlan !== null,
    hablando: voz.hablando,
    cortarAlTocar: voz.cortarAlTocar,
  };
}
