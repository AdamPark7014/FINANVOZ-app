import { sumarDias, type DiaSemana, type Regla } from '@cartera/core';
import { fechaProximaDeMes, leerFechaSimulacion, MESES } from './reglas/fechas';
import { Lector } from './reglas/lector';
import { tokenizar } from './reglas/tokens';

/**
 * «Recuérdame el 15 pagar el seguro», «recuérdame cada lunes revisar mis gastos», «¿qué recordatorios tengo?»
 * (docs/06-NLU.md §9.11). Se lee en el teléfono después del nivel 0. El texto conserva las palabras de la persona.
 */
export type LecturaRecordar =
  | { readonly accion: 'crear'; readonly texto: string; readonly regla: Regla }
  /** Falta decir qué día; `texto` es lo que sí dijo. */
  | { readonly accion: 'sin_fecha'; readonly texto: string }
  | { readonly accion: 'listar' }
  | { readonly accion: 'borrar'; readonly texto: string };

/** Minúsculas y sin acentos, letra por letra: conserva las posiciones para recortar el texto original. */
const plano = (s: string) =>
  Array.from(s, (c) => {
    const n = c
      .normalize('NFD')
      .replace(/\p{Mn}/gu, '')
      .toLowerCase();
    return n.length === c.length ? n : c;
  }).join('');

const DIA = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?';
const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const MES = `(${Object.keys(MESES).join('|')})`;
const N = '(\\d{1,2}|primero)';
const numero = (s: string | undefined) => (s === 'primero' ? 1 : Number(s));

type Grupos = readonly (string | undefined)[];
/** De la más larga a la más corta: «el 15 de cada mes» antes que «el 15». */
const CUANDO: readonly (readonly [patron: string, leer: (g: Grupos, hoy: string) => Regla | null])[] = [
  [
    `(?:cada ano el (?:dia )?${N} de ${MES}|el (?:dia )?${N} de ${MES} de cada ano)`,
    (g) => ({ tipo: 'anual', dia: numero(g[0] ?? g[2]), mes: MESES[g[1] ?? g[3] ?? ''] ?? 0 }),
  ],
  [
    `(?:cada mes el (?:dia )?${N}|(?:el )?(?:dia )?${N} de cada mes|cada (?:dia )?${N})`,
    (g) => ({ tipo: 'mensual', dia: numero(g[0] ?? g[1] ?? g[2]) }),
  ],
  ['cada quincena', () => ({ tipo: 'quincenal_15_ultimo' })],
  [
    `(?:cada|todos los) ${DIA}`,
    (g) => ({ tipo: 'semanal', dia_semana: (DIAS.indexOf(g[0] ?? '') + 1) as DiaSemana }),
  ],
  [
    `el (?:dia )?${N} de ${MES}`,
    (g, hoy) => unica(fechaProximaDeMes(hoy, numero(g[0]), MESES[g[1] ?? ''] ?? 0)),
  ],
  ['pasado manana', (_, hoy) => unica(sumarDias(hoy, 2))],
  ['manana', (_, hoy) => unica(sumarDias(hoy, 1))],
  ['hoy', (_, hoy) => unica(hoy)],
  [
    '(?:en|dentro de) (\\d{1,3}|un|una) (dias?|semanas?)',
    (g, hoy) =>
      unica(sumarDias(hoy, (/^un/.test(g[0] ?? '') ? 1 : Number(g[0])) * (g[1]?.startsWith('s') ? 7 : 1))),
  ],
  [`el (?:proximo )?${DIA}`, (g, hoy) => unica(proxima(`el ${g[0] ?? ''}`, hoy))],
  [`el (?:dia )?${N}`, (g, hoy) => unica(proxima(`el ${numero(g[0])}`, hoy))],
];

const unica = (fecha: string | null): Regla | null => (fecha === null ? null : { tipo: 'unica', fecha });
const proxima = (frase: string, hoy: string) =>
  leerFechaSimulacion(new Lector(tokenizar(frase)), hoy, undefined);

function reglaValida(r: Regla | null): Regla | null {
  if (r === null) return null;
  if ((r.tipo === 'mensual' || r.tipo === 'anual') && (r.dia < 1 || r.dia > 31)) return null;
  return r;
}

const INICIO =
  /^(?:por favor,? )?(?:recuerdame|acuerdame|recordarme|hazme acordar|(?:no (?:dejes|permitas) que )?(?:no )?se me (?:vaya a )?olvid[ea]r?|que no se me (?:olvide|pase)|no me dejes olvidar|(?:ponme|hazme|crea|creame|agrega|agregame|pon|quiero) (?:un|otro) recordatorio)(?: (?:para|de))?,?(?: |$)/;
/** «Avísame cada día 5 que pague la renta»: solo con la fecha, para no confundirlo con un aviso de presupuesto. */
const AVISAME = /^(?:por favor,? )?avisame (?=(?:cada|todos los|el|manana|pasado manana|en \d) ?)/;
const LISTAR =
  /^(?:(?:que|cuales) recordatorios (?:tengo|hay)|(?:cuales son |dime |muestrame |ver )?mis recordatorios)$/;
const BORRAR =
  /^(?:borra|quita|elimina|cancela)(?:me)? (?:el |mi )?recordatorio(?: de(?: que)?| para)? (.+)$/;
/** «Recuérdame cuánto gasté»: es una pregunta, no un recordatorio. */
const PREGUNTA = /^(?:cuanto|cuanta|cuantos|cuantas|que dia|cual|cuales|cuando|donde|quien|si )\b/;

export function leerRecordar(texto: string, hoy: string): LecturaRecordar | null {
  const frase = texto
    .normalize('NFC')
    .replace(/^[¿¡\s]+|[?!.\s]+$/gu, '')
    .replace(/\s+/gu, ' ');
  const p = plano(frase);
  if (LISTAR.test(p)) return { accion: 'listar' };
  const borrar = BORRAR.exec(p)?.[1];
  if (borrar) return { accion: 'borrar', texto: frase.slice(-borrar.length) };
  const inicio = (INICIO.exec(p) ?? AVISAME.exec(p))?.[0];
  if (inicio === undefined) return null;
  const resto = frase.slice(inicio.length);
  const r = p.slice(inicio.length);
  if (PREGUNTA.test(r)) return null;

  for (const [patron, leer] of CUANDO) {
    const alInicio = new RegExp(`^${patron}(?=[ ,:]|$)`).exec(r);
    const alFinal = alInicio ? null : new RegExp(`(?:^|,? )(?:para )?${patron}$`).exec(r);
    const m = alInicio ?? alFinal;
    if (!m) continue;
    const regla = reglaValida(leer(m.slice(1), hoy));
    if (regla === null) continue;
    const que = limpiar(alInicio ? resto.slice(m[0].length) : resto.slice(0, m.index));
    return que === '' ? null : { accion: 'crear', texto: que, regla };
  }
  if (AVISAME.test(p)) return null;
  const que = limpiar(resto);
  return que === '' ? null : { accion: 'sin_fecha', texto: que };
}

const limpiar = (s: string) => s.replace(/^[\s,:]*(?:(?:que|de) )?/iu, '').replace(/[\s,:]+$/u, '');
