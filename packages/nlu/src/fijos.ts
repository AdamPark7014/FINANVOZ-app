import type { Centavos } from '@cartera/core';
import type { ContextoInterprete } from './contexto';
import type { Categoria } from './esquema';
import { interpretarPaso, type LecturaDe } from './pasos';
import { buscarEnDiccionario } from './reglas/diccionario';
import type { ReglaRecurrente } from './reglas/configurar';
import { tokenizar } from './reglas/tokens';

/**
 * Lo que se repite, dicho fuera del onboarding (docs/06-NLU.md §9.18): «pago Netflix 299 al mes», «la renta son 4,500 el
 * día primero de cada mes», «gano 20 mil al mes», «entré a una tanda de 500 a la quincena, somos 12 y soy el 5», «mi
 * Banorte corta el 28 y pago el 18». Reutiliza los lectores por paso (§13). Lo que falte (el día) se pregunta.
 */
export type LecturaFijo =
  | {
      readonly clase: 'pagos';
      readonly pagos: readonly {
        readonly concepto: string;
        readonly monto: Centavos;
        readonly categoria?: Categoria;
        /** `null`: se sabe cada cuándo, no qué día. */
        readonly regla: ReglaRecurrente | null;
        readonly frecuencia: 'mensual' | 'quincenal' | 'semanal' | 'anual' | 'cada_dos_meses';
      }[];
    }
  | {
      readonly clase: 'ingreso';
      readonly monto: Centavos;
      readonly regla: ReglaRecurrente | null;
      readonly frecuencia: 'mensual' | 'semanal' | 'catorcenal' | 'quincena';
    }
  | { readonly clase: 'tanda'; readonly lectura: LecturaDe<'tanda'> }
  | { readonly clase: 'tarjeta'; readonly lectura: LecturaDe<'tarjeta'> };

const REPITE =
  /(?<!\p{L})(?:cada (?:mes|semana|quincena|a[nñ]o|d[ií]a|catorce|dos meses|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d)|(?:al|por) (?:mes|a[nñ]o)|a la (?:semana|quincena)|mensual(?:es|mente)?|quincenal(?:es|mente)?|semanal(?:es|mente)?|anual(?:es)?|todos los (?:meses|\p{L}+)|todas las (?:semanas|quincenas)|los d[ií]as)(?!\p{L})/iu;
const PASADO =
  /(?<!\p{L})(?:ayer|antier|pagu[eé]|gast[eé]|compr[eé]|di|me (?:pagaron|depositaron|lleg[oó]|cay[oó])|cobr[eé]|prest[eé]|a meses|msi|meses sin)(?!\p{L})/iu;
const GANA =
  /^(?:yo )?(?:gano|cobro|me (?:pagan|depositan|dan|caen?|llegan?)|recibo|mi (?:sueldo|salario|n[oó]mina|quincena|ingreso)|mis ingresos)(?!\p{L})/iu;
const TANDA = /(?<!\p{L})tanda(?!\p{L})/iu;
const ALTA_TANDA =
  /(?<!\p{L})(?:entr[eé]|met[ií]|estoy|tengo|agrega|empec[eé]|empiezo|inici[eé]|somos)(?!\p{L})/iu;
const CORTE = /(?<!\p{L})corta(?!\p{L})/iu;
/** «…, el 5», «…, día 5», «…, los viernes»: lo que se contesta a «¿qué día?». */
const DIA_AL_FINAL =
  /,? (?:el )?(?:d[ií]a )?(\d{1,2}|primero|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)$/iu;

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const plano = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '');

function conDia(frecuencia: string, dicho: string | undefined): ReglaRecurrente | null {
  if (frecuencia === 'quincenal' || frecuencia === 'quincena') return { tipo: 'quincenal_15_ultimo' };
  if (dicho === undefined) return null;
  const semana = DIAS.indexOf(plano(dicho));
  if (frecuencia === 'semanal')
    return semana < 0 ? null : { tipo: 'semanal', dia_semana: (semana + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 };
  const dia = plano(dicho) === 'primero' ? 1 : Number(dicho);
  return frecuencia === 'mensual' && dia >= 1 && dia <= 31 ? { tipo: 'mensual', dia } : null;
}

export function leerFijo(texto: string, contexto: ContextoInterprete): LecturaFijo | null {
  const dicho = texto
    .normalize('NFC')
    .replace(/[.!\s]+$/u, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (dicho === '' || dicho.length > 200 || /[¿?]/.test(dicho)) return null;
  if (TANDA.test(dicho)) {
    if (!ALTA_TANDA.test(dicho)) return null;
    const arreglada = dicho
      .replace(/a la quincena/giu, 'cada quincena')
      .replace(/a la semana/giu, 'cada semana')
      .replace(/(?:al|por) mes/giu, 'cada mes')
      .replace(/(\d)(?: pesos)? somos/giu, '$1, somos')
      .replace(/(quincena|semana|mes) (?=somos|con \d)/giu, '$1, ')
      .replace(/con (\d+) personas/giu, 'somos $1')
      .replace(/(?:me toca el|soy el) (?:n[uú]mero |turno )/giu, 'me toca el ')
      .replace(/(somos \d+),? (?:y )?(?:soy el|me toca el)/giu, '$1 y me toca el');
    const lectura = interpretarPaso('tanda', arreglada, contexto);
    return lectura?.paso === 'tanda' ? { clase: 'tanda', lectura } : null;
  }
  if (CORTE.test(dicho)) {
    const lectura = interpretarPaso('tarjeta', dicho, contexto);
    return lectura?.paso === 'tarjeta' && (lectura.diaCorte ?? lectura.diaLimitePago) !== undefined
      ? { clase: 'tarjeta', lectura }
      : null;
  }
  if (!REPITE.test(dicho) || PASADO.test(dicho)) return null;
  // Primero la frase completa; si no se lee, sin el día contestado al final.
  const final = DIA_AL_FINAL.exec(dicho);
  const intentos: readonly (readonly [string, string | undefined])[] = [
    [dicho, undefined],
    ...(final ? [[dicho.slice(0, final.index), final[1]] as const] : []),
  ];
  for (const [frase, dia] of intentos) {
    if (GANA.test(frase)) {
      const arreglada = frase
        .replace(/los d[ií]as 15 y (?:el )?[uú]ltimo|los 15 y (?:los )?[uú]ltimos?/iu, 'cada quincena')
        .replace(/^me (?:dan|caen?|llegan?) /iu, 'me pagan ');
      const l = interpretarPaso('ingreso', arreglada, contexto);
      if (l?.paso !== 'ingreso' || !l.monto || !l.frecuencia || l.frecuencia === 'varia') continue;
      return {
        clase: 'ingreso',
        monto: l.monto.monto,
        regla: l.regla ?? conDia(l.frecuencia, dia),
        frecuencia: l.frecuencia,
      };
    }
    const formas = [
      frase,
      frase.replace(/^(?:yo )?(?:pago|pagamos|me cobran|tengo que pagar) (?=\p{L})/iu, ''),
      // «la renta de 4500 el día 1 de cada mes» → «la renta 4500 el día 1 de cada mes»
      frase
        .replace(/^(?:yo )?(?:pago|pagamos|me cobran|tengo que pagar) (?=\p{L})/iu, '')
        .replace(/ de (?=\$?\d)/u, ' '),
    ];
    for (const forma of formas) {
      const l = interpretarPaso('pagos_fijos', forma, contexto);
      if (l?.paso !== 'pagos_fijos') continue;
      const pagos = l.pagos.map((p) => {
        const frecuencia = p.avisos ? ('cada_dos_meses' as const) : p.frecuencia;
        const { categorias } = buscarEnDiccionario(tokenizar(p.concepto).t);
        const [unica] = categorias;
        return {
          concepto: p.concepto,
          monto: p.monto.monto,
          ...(categorias.size === 1 && unica ? { categoria: unica } : {}),
          regla: p.regla ?? (frecuencia ? conDia(frecuencia, dia) : null),
          frecuencia: frecuencia ?? ('mensual' as const),
        };
      });
      return { clase: 'pagos', pagos };
    }
  }
  return null;
}
