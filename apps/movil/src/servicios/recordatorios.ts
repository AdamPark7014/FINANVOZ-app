import { asc, eq, inArray } from 'drizzle-orm';
import { ErrorDominio, proximasFechas, type PlainDate, type Regla } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { planificarAvisosRecordatorios } from '../avisos/recordatorios';
import type { HoraDelDia } from '../avisos/planificar';
import type { NotificacionLocal } from '../avisos/puerto';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { cambiarEstadoRegla, listarReglas, type EjecucionVista } from './apartados';
import { obtenerPreferenciasAvisos } from './avisos-tarjetas';
import { enTransaccion, type Contexto } from './contexto';
import { etiquetaFecha, mesLargo } from './formato';

const { recordatorio } = esquema;

/**
 * Recordatorios que pide la persona y la lista única de automatizaciones (reglas de ingreso y recordatorios). Ninguna
 * mueve dinero real. Pausar o borrar siempre se puede deshacer.
 */
export const MAX_RECORDATORIOS = 20;
const MAX_TEXTO = 120;
/** Próximas veces que se dejan programadas: al abrir la app se vuelven a planear. */
const VECES_PROGRAMADAS = 2;

export type EstadoAutomatizacion = 'activa' | 'pausada' | 'borrada';

export interface RecordatorioVista {
  readonly id: string;
  readonly texto: string;
  readonly regla: Regla;
  readonly estado: 'activa' | 'pausada';
  /** El próximo día que toca, hoy incluido. */
  readonly proxima: PlainDate;
  /** «Cada mes, el día 15» · «El lun 12 de octubre». */
  readonly cuando: string;
}

const SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const conMes = (f: PlainDate) => `${etiquetaFecha(f)} de ${mesLargo(f)}`;

function fraseCuando(r: Regla): string {
  switch (r.tipo) {
    case 'unica':
      return `El ${conMes(r.fecha)}`;
    case 'semanal':
      return `Cada ${SEMANA[r.dia_semana - 1] ?? 'semana'}`;
    case 'mensual':
      return `Cada mes, el día ${r.dia}`;
    case 'anual':
      return `Cada año, el ${r.dia} de ${mesLargo(`2028-${String(r.mes).padStart(2, '0')}-01`)}`;
    case 'quincenal_15_ultimo':
    case 'quincenal_dias':
      return 'Cada quincena';
    case 'catorcenal':
      return 'Cada catorce días';
  }
}

/** Una fecha única puede quedar más lejos de lo que mira `proximasFechas`. */
function fechasDe(regla: Regla, hoy: PlainDate, veces: number): readonly PlainDate[] {
  if (regla.tipo === 'unica') return regla.fecha >= hoy ? [regla.fecha] : [];
  return proximasFechas(regla, hoy, veces);
}

export function crearRecordatorio(
  ctx: Contexto,
  e: { texto: string; regla: Regla },
): { recordatorio: RecordatorioVista; deshacer: string } {
  exigirConsentimiento(ctx);
  const texto = e.texto.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (texto === '' || texto.length > MAX_TEXTO) {
    throw new ErrorDominio('recordatorio_invalido', `el texto va de 1 a ${MAX_TEXTO} letras`);
  }
  const hoy = ctx.reloj.hoy();
  // Hoy ya pudo pasar la hora de los avisos: no se promete uno que quizá no salga.
  if (e.regla.tipo === 'unica' && e.regla.fecha <= hoy) {
    throw new ErrorDominio('recordatorio_pasado', 'el recordatorio es desde mañana');
  }
  if (fechasDe(e.regla, hoy, 1).length === 0) {
    throw new ErrorDominio('recordatorio_invalido', 'esa regla no tiene próximas fechas');
  }
  return enTransaccion(ctx, () => {
    const vivos = listarRecordatorios(ctx);
    const regla = JSON.stringify(e.regla);
    if (
      vivos.some((r) => r.texto.toLowerCase() === texto.toLowerCase() && JSON.stringify(r.regla) === regla)
    ) {
      throw new ErrorDominio('recordatorio_repetido', 'ya existe ese recordatorio');
    }
    if (vivos.length >= MAX_RECORDATORIOS) {
      throw new ErrorDominio('demasiados_recordatorios', `hasta ${MAX_RECORDATORIOS} recordatorios`);
    }
    const id = ctx.generarId();
    ctx.db.insert(recordatorio).values({ id, texto, regla, creadoEn: ctx.reloj.ahora() }).run();
    const nuevo = listarRecordatorios(ctx).find((r) => r.id === id);
    if (!nuevo) throw new ErrorDominio('recordatorio_invalido', 'no se pudo guardar');
    return { recordatorio: nuevo, deshacer: `q:${id}:borrada` };
  });
}

/** Los que siguen vigentes, por la próxima fecha. Uno de una sola vez deja de salir cuando pasa su día. */
export function listarRecordatorios(ctx: Contexto): RecordatorioVista[] {
  const hoy = ctx.reloj.hoy();
  return ctx.db
    .select()
    .from(recordatorio)
    .where(inArray(recordatorio.estado, ['activa', 'pausada']))
    .orderBy(asc(recordatorio.creadoEn), asc(recordatorio.id))
    .all()
    .flatMap((f) => {
      const regla = JSON.parse(f.regla) as Regla;
      const [proxima] = fechasDe(regla, hoy, 1);
      if (proxima === undefined) return [];
      return [
        {
          id: f.id,
          texto: f.texto,
          regla,
          estado: f.estado === 'pausada' ? ('pausada' as const) : ('activa' as const),
          proxima,
          cuando: fraseCuando(regla),
        },
      ];
    })
    .sort((a, b) => (a.proxima < b.proxima ? -1 : a.proxima > b.proxima ? 1 : 0));
}

export function cambiarEstadoRecordatorio(
  ctx: Contexto,
  id: string,
  estado: EstadoAutomatizacion,
): { deshacer: string } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const f = ctx.db.select().from(recordatorio).where(eq(recordatorio.id, id)).get();
    if (!f) throw new ErrorDominio('recordatorio_inexistente', 'ese recordatorio ya no existe');
    ctx.db.update(recordatorio).set({ estado }).where(eq(recordatorio.id, id)).run();
    return { deshacer: `q:${id}:${f.estado}` };
  });
}

export function deshacerRecordatorio(ctx: Contexto, id: string, estado: string): void {
  if (estado !== 'activa' && estado !== 'pausada' && estado !== 'borrada') {
    throw new ErrorDominio('recordatorio_invalido', 'ese estado no existe');
  }
  cambiarEstadoRecordatorio(ctx, id, estado);
}

export function planAvisosRecordatorios(ctx: Contexto, horaActual: HoraDelDia): NotificacionLocal[] {
  const hoy = ctx.reloj.hoy();
  const activos = ctx.db.select().from(recordatorio).where(eq(recordatorio.estado, 'activa')).all();
  if (activos.length === 0) return [];
  const pref = obtenerPreferenciasAvisos(ctx);
  return planificarAvisosRecordatorios({
    hoy,
    horaActual,
    recordatorios: activos.map((f) => ({
      id: f.id,
      texto: f.texto,
      fechas: fechasDe(JSON.parse(f.regla) as Regla, hoy, VECES_PROGRAMADAS),
    })),
    silencio: pref.silencio,
    horaPreferida: pref.hora,
  });
}

// ——— Lista única ———

export interface AutomatizacionVista {
  readonly id: string;
  readonly tipo: 'regla_ingreso' | 'recordatorio';
  /** Qué hace y cuándo, en una frase. */
  readonly frase: string;
  readonly estado: 'activa' | 'pausada';
  /** Lo último que hizo (reglas de ingreso); un recordatorio no deja historial. */
  readonly ejecuciones: readonly EjecucionVista[];
  /** Próximo día (recordatorios); una regla de ingreso espera a que llegue el dinero. */
  readonly proxima: PlainDate | null;
}

export function listarAutomatizaciones(ctx: Contexto): AutomatizacionVista[] {
  return [
    ...listarReglas(ctx).map((r) => ({
      id: r.id,
      tipo: 'regla_ingreso' as const,
      frase: r.frase,
      estado: r.estado,
      ejecuciones: r.ejecuciones,
      proxima: null,
    })),
    ...listarRecordatorios(ctx).map((r) => ({
      id: r.id,
      tipo: 'recordatorio' as const,
      frase: `${r.cuando}, te recuerdo: ${r.texto}.`,
      estado: r.estado,
      ejecuciones: [],
      proxima: r.proxima,
    })),
  ];
}

/** Pausa, reanuda o borra. Lo que una regla ya apartó se queda apartado. */
export function cambiarEstadoAutomatizacion(
  ctx: Contexto,
  a: Pick<AutomatizacionVista, 'id' | 'tipo'>,
  estado: EstadoAutomatizacion,
): { deshacer: string } {
  return a.tipo === 'regla_ingreso'
    ? cambiarEstadoRegla(ctx, a.id, estado)
    : cambiarEstadoRecordatorio(ctx, a.id, estado);
}
