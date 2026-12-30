import { avisoCompartidoEncendido } from '../../compartido/avisar-push';
import type { Contexto } from '../../servicios';
import {
  gruposAbiertos,
  obtenerAjustesWidget,
  obtenerBloqueo,
  obtenerEstadoCaptura,
  obtenerPreferenciasAvisos,
  obtenerVozRespuesta,
} from '../../servicios';
import type { FamiliaCategoria, NombreIcono } from '../../ui';
import { SECCION_AVISOS } from './avisos-textos';
import { SECCION_CAPTURA } from './captura-textos';
import { SECCION_BLOQUEO } from './textos';
import { SECCION_VOZ } from './voz-textos';
import { SECCION_WIDGET } from './widget-textos';

/** Las partes de Ajustes que tienen su propia pantalla (`/ajustes/<clave>`). */
export type ClaveSeccion = 'voz' | 'avisos' | 'captura' | 'widget' | 'bloqueo';

export interface SeccionAjustes {
  readonly titulo: string;
  readonly icono: NombreIcono;
  readonly familia: FamiliaCategoria;
  /** La frase de su placa; las partes impares van resaltadas. */
  readonly frase: readonly string[];
  /** Cómo está ahora, para su renglón en Ajustes. */
  readonly estado: (ctx: Contexto) => string;
  readonly pista: string;
  /** En iPhone no hay captura de avisos ni este widget (`02 §25`). */
  readonly soloAndroid?: boolean;
}

export const SECCIONES: Readonly<Record<ClaveSeccion, SeccionAjustes>> = {
  voz: {
    titulo: SECCION_VOZ,
    icono: 'microfono',
    familia: 'super',
    frase: ['Cómo te ', 'escucho', ' y cómo te ', 'contesto', '.'],
    estado: (ctx) =>
      obtenerVozRespuesta(ctx).activa ? 'Te contesto en voz' : 'Te contesto solo en pantalla',
    pista: 'Abre la voz, su velocidad y cómo confirmas',
  },
  avisos: {
    titulo: SECCION_AVISOS,
    icono: 'campana',
    familia: 'antojos',
    frase: ['Te aviso ', 'antes', ' de que algo te cueste.'],
    estado: (ctx) => estadoAvisos(ctx),
    pista: 'Abre qué avisos recibes y a qué hora',
  },
  captura: {
    titulo: SECCION_CAPTURA,
    icono: 'destello',
    familia: 'salidas',
    frase: ['Anoto lo que dicen ', 'los avisos de tu banco', '.'],
    estado: (ctx) => (obtenerEstadoCaptura(ctx).activada ? 'Activa' : 'Apagada'),
    pista: 'Abre la lectura de los avisos de tu banco',
    soloAndroid: true,
  },
  widget: {
    titulo: SECCION_WIDGET,
    icono: 'celular',
    familia: 'transporte',
    frase: ['Tu día, ', 'sin abrir la app', '.'],
    estado: (ctx) => (obtenerAjustesWidget(ctx).ocultarMontos ? 'Montos ocultos' : 'Montos a la vista'),
    pista: 'Abre cómo se ve Finanvoz en la pantalla de tu teléfono',
    soloAndroid: true,
  },
  bloqueo: {
    titulo: SECCION_BLOQUEO,
    icono: 'candado',
    familia: 'casa',
    frase: ['Solo ', 'tú', ' abres Finanvoz.'],
    estado: (ctx) => (obtenerBloqueo(ctx).activo ? 'Encendido' : 'Apagado'),
    pista: 'Abre el bloqueo de la app y lo que se ve en multitarea',
  },
};

export function esClaveSeccion(v: unknown): v is ClaveSeccion {
  return typeof v === 'string' && Object.hasOwn(SECCIONES, v);
}

function estadoAvisos(ctx: Contexto): string {
  const p = obtenerPreferenciasAvisos(ctx);
  const compartido = avisoCompartidoEncendido() && p.compartido && gruposAbiertos(ctx).length > 0;
  const n = [
    p.corte,
    p.fechaLimite,
    p.riesgo,
    p.respaldo,
    p.tanda,
    p.compromiso,
    p.ingreso,
    compartido,
  ].filter(Boolean).length;
  return n === 0 ? 'Todos apagados' : n === 1 ? '1 aviso encendido' : `${n} avisos encendidos`;
}

/** La frase de la placa de Ajustes: dónde viven tus datos y si falta respaldarlos. */
export function fraseAjustes(respaldoPendiente: boolean): readonly string[] {
  return respaldoPendiente
    ? ['Tus datos viven solo en este teléfono. ', 'Respáldalos', ' para no perderlos.']
    : ['Tus datos viven ', 'cifrados en tu teléfono', '.'];
}
