import { desc, eq } from 'drizzle-orm';
import { ErrorDominio } from '@cartera/core';
import { esquema } from '@cartera/datos';
import type { Interpretacion } from '@cartera/nlu';
import type { Contexto } from './contexto';
import type { OrigenDictado, ResultadoTexto } from './registrar';

const { auditoria } = esquema;

type Ajuste = Extract<Interpretacion, { intencion: 'configurar' }>['ajuste'];
/** Una acción del asistente: la intención o, al configurar, el tipo de ajuste; `repartir`, `anotar` y `recordar` solo existen en el teléfono (§9.8, 9.10 y 9.11). */
export type ClaveAccion =
  | Exclude<Interpretacion['intencion'], 'configurar'>
  | Ajuste['tipo']
  | 'repartir'
  | 'anotar'
  | 'recordar'
  | 'patrimonio'
  | 'declarar';

export interface PoliticaAccion {
  /**
   * `lectura`: no escribe. `virtual`: organiza (sobres, topes); no toca el libro. `registro`: escribe en el libro o
   * en lo programado y se deshace. `cambia_pasado`: cambia algo ya registrado. Ninguna mueve dinero real.
   */
  readonly riesgo: 'lectura' | 'virtual' | 'registro' | 'cambia_pasado';
  /** `segun_caso`: monto alto, cuenta dudosa o varias coincidencias preguntan (`06 §7`). */
  readonly confirma: 'nunca' | 'segun_caso' | 'siempre';
  /** Si una frase que esperó internet puede aplicarse sola, sin la persona enfrente. */
  readonly enCola: boolean;
}

const LECTURA: PoliticaAccion = { riesgo: 'lectura', confirma: 'nunca', enCola: true };
const VIRTUAL: PoliticaAccion = { riesgo: 'virtual', confirma: 'nunca', enCola: true };
const REGISTRO: PoliticaAccion = { riesgo: 'registro', confirma: 'segun_caso', enCola: true };
const PASADO: PoliticaAccion = { riesgo: 'cambia_pasado', confirma: 'segun_caso', enCola: false };
const PREGUNTA: PoliticaAccion = { riesgo: 'registro', confirma: 'siempre', enCola: false };

/**
 * Catálogo de lo que el asistente puede hacer (`06 §7.1`). Es la única lista: TypeScript exige una entrada por cada
 * intención y ajuste del esquema, y `vigilar` detiene lo que se aplique sin la confirmación que pide.
 */
export const CATALOGO_ACCIONES: Readonly<Record<ClaveAccion, PoliticaAccion>> = {
  consultar: LECTURA,
  simular: LECTURA,
  aclarar: LECTURA,
  fuera_de_alcance: LECTURA,
  registrar: REGISTRO,
  corregir: PASADO,
  anular: PASADO,
  repartir: PASADO,
  anotar: { ...VIRTUAL, enCola: false },
  recordar: { ...VIRTUAL, enCola: false },
  patrimonio: { ...VIRTUAL, enCola: false },
  declarar: PREGUNTA,
  revisar_duplicados: { ...PASADO, confirma: 'siempre' },
  arqueo: PREGUNTA,
  gasto_compartido: PREGUNTA,
  tarjeta_ciclo: REGISTRO,
  colchon: VIRTUAL,
  ingreso_recurrente: PREGUNTA,
  saldo_cuenta: PREGUNTA,
  compromiso: REGISTRO,
  tanda: PREGUNTA,
  apartar: VIRTUAL,
  sacar_apartado: VIRTUAL,
  meta: VIRTUAL,
  regla_apartado: VIRTUAL,
  presupuesto: VIRTUAL,
  mover_presupuesto: VIRTUAL,
  aviso_presupuesto: VIRTUAL,
};

export const claveDe = (i: Interpretacion): ClaveAccion =>
  i.intencion === 'configurar' ? i.ajuste.tipo : i.intencion;

export const politicaDe = (i: Interpretacion): PoliticaAccion => CATALOGO_ACCIONES[claveDe(i)];

/** Si el resultado ya escribió algo (y por eso trae con qué deshacerlo). */
function escribio(r: ResultadoTexto): boolean {
  return 'deshacer' in r && typeof r.deshacer === 'string';
}

/**
 * Revisa el resultado contra el catálogo y, si escribió, lo anota en `auditoria`: qué acción, cuándo y cómo se dijo.
 * Nunca guarda la frase, montos ni nombres. Va en la transacción de la escritura: si algo falla, no queda nada.
 */
export function vigilar<R extends ResultadoTexto>(
  ctx: Contexto,
  accion: Interpretacion | ClaveAccion,
  r: R,
  origen: OrigenDictado,
): R {
  if (!escribio(r)) return r;
  const clave = typeof accion === 'string' ? accion : claveDe(accion);
  const politica = CATALOGO_ACCIONES[clave];
  if (politica.riesgo === 'lectura' || politica.confirma === 'siempre') {
    throw new ErrorDominio('accion_sin_confirmar', `«${clave}» no puede aplicarse sin confirmación`);
  }
  ctx.db
    .insert(auditoria)
    .values({
      id: ctx.generarId(),
      en: ctx.reloj.ahora(),
      entidad: 'asistente',
      entidadId: clave,
      accion: r.resultado,
      despues: JSON.stringify({ origen, riesgo: politica.riesgo }),
    })
    .run();
  return r;
}

export interface AccionHecha {
  readonly id: string;
  /** Milisegundos (`ctx.reloj.ahora`). */
  readonly en: number;
  readonly accion: ClaveAccion;
  readonly origen: OrigenDictado;
}

/** Lo que el asistente aplicó solo, de lo más nuevo a lo más viejo. */
export function listarAccionesAsistente(ctx: Contexto, limite = 50): AccionHecha[] {
  return ctx.db
    .select()
    .from(auditoria)
    .where(eq(auditoria.entidad, 'asistente'))
    .orderBy(desc(auditoria.en), desc(auditoria.id))
    .limit(limite)
    .all()
    .map((f) => ({
      id: f.id,
      en: f.en,
      accion: f.entidadId as ClaveAccion,
      origen: (JSON.parse(f.despues ?? '{}') as { origen?: OrigenDictado }).origen ?? 'texto',
    }));
}
