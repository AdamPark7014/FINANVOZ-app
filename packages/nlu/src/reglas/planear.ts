/**
 * PLANEAR del nivel 0 (docs/06-NLU.md §9.6): apartar y sacar de una meta, metas, reglas de ingreso, presupuestos,
 * pasar de un presupuesto a una meta y las preguntas sobre todo eso. Nada de aquí mueve dinero real. Como las demás
 * producciones, consume la frase completa o devuelve `null`.
 */
import { sumarMeses, type Centavos } from '@cartera/core';
import type { Ajuste, Interpretacion } from '../esquema';
import { leerCategoriaConsulta } from './categorias';
import type { Entorno } from './entorno';
import { fechaProximaDeMes, MESES } from './fechas';
import { Lector } from './lector';
import { leerEntero, leerMonto } from './montos';
import { SEP, type Tokens } from './tokens';

type Consulta = Extract<Interpretacion, { intencion: 'consultar' }>['consulta'];
type Formas = readonly (readonly string[])[];

const configurar = (ajuste: Ajuste): Interpretacion => ({ intencion: 'configurar', ajuste });
const consultar = (consulta: Consulta): Interpretacion => ({ intencion: 'consultar', consulta });

const APARTA: Formas = [
  ['quiero', 'apartar'],
  ['quiero', 'guardar'],
  ['quiero', 'separar'],
  ['aparta'],
  ['apartame'],
  ['guarda'],
  ['guardame'],
  ['separa'],
  ['separame'],
  ['ahorra'],
  ['ahorrame'],
];
const SACA: Formas = [
  ['saca'],
  ['sacame'],
  ['quita'],
  ['quitale'],
  ['regresa'],
  ['regresame'],
  ['libera'],
  ['retira'],
];
const JUNTAR: Formas = [
  ['quiero', 'juntar'],
  ['quiero', 'ahorrar'],
  ['quiero', 'reunir'],
  ['necesito', 'juntar'],
  ['necesito', 'ahorrar'],
  ['mi', 'meta', 'es', 'juntar'],
  ['mi', 'meta', 'es', 'ahorrar'],
  ['crea', 'una', 'meta', 'de'],
  ['ponme', 'una', 'meta', 'de'],
  ['nueva', 'meta', 'de'],
];
/** Solo lo que claramente se repite: «cuando me paguen» puede ser una sola vez y va a la nube. */
const CADA_QUE: Formas = [
  ['cada', 'vez', 'que'],
  ['cada', 'que'],
  ['siempre', 'que'],
];
const ME_PAGAN: Formas = [
  ['me', 'paguen'],
  ['me', 'pagan'],
  ['me', 'depositen'],
  ['me', 'depositan'],
  ['cobre'],
  ['cobro'],
  ['me', 'caiga', 'la', 'quincena'],
  ['me', 'cae', 'la', 'quincena'],
  ['me', 'llegue', 'la', 'quincena'],
  ['reciba', 'mi', 'quincena'],
  ['reciba', 'mi', 'sueldo'],
];
const ME_ENTRA: Formas = [
  ['reciba', 'dinero'],
  ['me', 'entre', 'dinero'],
  ['me', 'llegue', 'dinero'],
  ['tenga', 'un', 'ingreso'],
  ['reciba', 'un', 'ingreso'],
];

/** Palabras que nunca nombran una meta: fechas, cuentas, periodos o partes de otra frase. */
const NO_ES_NOMBRE = new Set([
  'colchon',
  'cajero',
  'banco',
  'efectivo',
  'tarjeta',
  'cuenta',
  'negocio',
  'tienda',
  'caja',
  'hoy',
  'ayer',
  'mañana',
  'cada',
  'mes',
  'semana',
  'quincena',
  'que',
  'y',
  'por',
  'con',
  'en',
  'a',
  'al',
  'me',
  'si',
  'no',
  'pagar',
]);
const ENLACES = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'mi', 'mis']);
const AHORRO = new Set(['ahorrar', 'ahorro', 'ahorros']);

/** Monto exacto o aproximado mayor que cero. */
function monto(l: Lector): Centavos | null {
  const m = leerMonto(l);
  return m && m.monto > 0 ? m.monto : null;
}

/** «mi meta de», «el sobre de», «mis», «un»… antes del nombre. */
function saltarPosesivo(l: Lector): void {
  l.palabra('mi', 'mis', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas');
  l.alguna(
    ['meta', 'de'],
    ['objetivo', 'de'],
    ['sobre', 'de'],
    ['apartado', 'de'],
    ['apartado', 'para'],
    ['lo', 'del'],
    ['lo', 'de'],
  );
}

/** Nombre de una meta en `[cursor, fin)`, de 1 a 5 palabras; lo consume completo o devuelve `null`. */
function nombre(l: Lector, env: Entorno, fin: number): string | null {
  const antes = l.marca();
  saltarPosesivo(l);
  const inicio = l.marca();
  const palabras = l.t.slice(inicio, fin);
  const valido =
    palabras.length >= 1 &&
    palabras.length <= 5 &&
    palabras.every((p) => /^[a-zñ]+$/.test(p) && !NO_ES_NOMBRE.has(p)) &&
    palabras.some((p) => !ENLACES.has(p)) &&
    !ENLACES.has(palabras.at(-1) ?? '') &&
    !env.esAliasCuenta(palabras);
  if (!valido) {
    l.volver(antes);
    return null;
  }
  l.pos = fin;
  if (palabras.length === 1 && AHORRO.has(palabras[0] ?? '')) return 'ahorro';
  return l.original(inicio, fin);
}

/** `(para|en|a) NOMBRE` hasta el final; `undefined` si la frase ya terminó y `null` si sobra algo. */
function destino(l: Lector, env: Entorno): string | undefined | null {
  if (l.fin) return undefined;
  // La respuesta a «¿para cuál?» llega pegada tras una coma: «aparta 500, viaje».
  const coma = l.t.lastIndexOf(SEP);
  if (coma >= l.pos) l.pos = coma + 1;
  else if (!l.palabra('para', 'en', 'a')) return null;
  return nombre(l, env, l.largo);
}

/** «el 20 %», «20 por ciento», «20%». Entero de 1 a 100. */
function porcentaje(l: Lector): number | null {
  const inicio = l.marca();
  l.palabra('el', 'un');
  const pegado = /^(\d{1,3})%$/.exec(l.ver() ?? '');
  let n: number | null;
  if (pegado) {
    l.pos++;
    n = Number(pegado[1]);
  } else {
    n = leerEntero(l, 100);
    if (!l.palabra('%') && !l.secuencia('por', 'ciento')) n = null;
  }
  if (n === null || n < 1 || n > 100) {
    l.volver(inicio);
    return null;
  }
  return n;
}

/**
 * Cuándo se quiere tener la meta: `(para|en|antes de) MES`, `(para|antes de) el N de MES`, `en N meses`. Un mes sin día
 * es el primer día de ese mes: el dinero tiene que estar antes de que empiece.
 */
function fechaMeta(l: Lector, hoy: string): string | null {
  const inicio = l.marca();
  if (l.secuencia('en')) {
    const n = leerEntero(l, 120);
    if (n !== null && l.palabra('meses', 'mes')) return sumarMeses(hoy, n);
    l.volver(inicio);
  }
  if (l.alguna(['antes', 'de'], ['antes', 'del'], ['para'], ['en'])) {
    l.palabra('el');
    const dia = leerEntero(l, 31);
    if (dia !== null && !l.palabra('de')) {
      l.volver(inicio);
      return null;
    }
    const mes = MESES[l.ver() ?? ''];
    if (mes !== undefined) {
      l.pos++;
      const fecha = fechaProximaDeMes(hoy, dia ?? 1, mes);
      if (fecha !== null && fecha > hoy) return fecha;
    }
  }
  l.volver(inicio);
  return null;
}

function meta(l: Lector, env: Entorno): Interpretacion | null {
  if (!l.alguna(...JUNTAR)) return null;
  const m = monto(l);
  if (m === null) return null;
  if (l.fin) return configurar({ tipo: 'meta', monto: m });
  // «20 mil en diciembre para un viaje» y «20 mil para un viaje en diciembre».
  const antes = fechaMeta(l, env.hoy);
  if (antes !== null && l.fin) return configurar({ tipo: 'meta', monto: m, fecha: antes });
  if (!l.palabra('para')) return null;
  const inicio = l.marca();
  for (let fin = l.largo; fin > inicio; fin--) {
    l.volver(inicio);
    const n = nombre(l, env, fin);
    if (n === null) continue;
    if (l.fin) {
      // «para diciembre» a secas no es un nombre.
      if (MESES[n] !== undefined) return null;
      return configurar({ tipo: 'meta', nombre: n, monto: m, ...(antes ? { fecha: antes } : {}) });
    }
    const fecha = antes === null ? fechaMeta(l, env.hoy) : null;
    if (fecha !== null && l.fin) return configurar({ tipo: 'meta', nombre: n, monto: m, fecha });
  }
  return null;
}

/** Lo que aparta una regla: `el 20 %` o `500`. */
function accion(l: Lector): { porcentaje: number } | { monto: Centavos } | null {
  const p = porcentaje(l);
  if (p !== null) return { porcentaje: p };
  const m = monto(l);
  return m === null ? null : { monto: m };
}

function regla(l: Lector, env: Entorno): Interpretacion | null {
  const inicio = l.marca();
  const armar = (a: { porcentaje: number } | { monto: Centavos }, todo: boolean) => {
    const n = destino(l, env);
    if (n === null || !l.fin) return null;
    return configurar({
      tipo: 'regla_apartado',
      ...a,
      ...(n !== undefined ? { nombre: n } : {}),
      ...(todo ? { alcance: 'todo' as const } : {}),
    });
  };
  if (l.alguna(...CADA_QUE)) {
    const todo = l.alguna(...ME_ENTRA);
    if (!todo && !l.alguna(...ME_PAGAN)) return null;
    l.sep();
    if (!l.alguna(...APARTA)) return null;
    const a = accion(l);
    return a && armar(a, todo);
  }
  l.volver(inicio);
  // «aparta el 20 % de cada quincena para mi viaje»
  if (!l.alguna(...APARTA)) return null;
  const a = accion(l);
  if (!a || !l.secuencia('de', 'cada')) return null;
  const todo = l.palabra('ingreso');
  if (!todo && !l.palabra('pago', 'quincena', 'sueldo', 'nomina')) return null;
  return armar(a, todo);
}

type Periodo = 'semanal' | 'quincenal' | 'mensual';

function periodo(l: Lector): Periodo | null {
  if (l.alguna(['al', 'mes'], ['por', 'mes'], ['cada', 'mes'], ['mensual'], ['mensuales'])) return 'mensual';
  if (l.alguna(['a', 'la', 'semana'], ['por', 'semana'], ['cada', 'semana'], ['semanal'], ['semanales']))
    return 'semanal';
  if (
    l.alguna(
      ['a', 'la', 'quincena'],
      ['por', 'quincena'],
      ['cada', 'quincena'],
      ['quincenal'],
      ['quincenales'],
    )
  )
    return 'quincenal';
  return null;
}

function categoriaPresupuesto(l: Lector) {
  if (l.alguna(['todo'], ['total'])) return 'todo' as const;
  return leerCategoriaConsulta(l);
}

function presupuesto(l: Lector, env: Entorno): Interpretacion | null {
  const inicio = l.marca();
  const armar = (
    categoria: ReturnType<typeof categoriaPresupuesto>,
    m: Centavos | null,
    p: Periodo | null,
  ) =>
    categoria !== null && m !== null && l.fin
      ? configurar({ tipo: 'presupuesto', categoria, monto: m, ...(p ? { periodo: p } : {}) })
      : null;

  // «ponme un presupuesto de 3 mil para comida al mes», «no quiero gastar más de 800 en antojos a la semana»
  if (
    l.alguna(
      ['ponme', 'un', 'presupuesto', 'de'],
      ['pon', 'un', 'presupuesto', 'de'],
      ['crea', 'un', 'presupuesto', 'de'],
      ['quiero', 'un', 'presupuesto', 'de'],
      ['fija', 'un', 'presupuesto', 'de'],
      ['ponme', 'un', 'limite', 'de'],
      ['pon', 'un', 'limite', 'de'],
      ['no', 'quiero', 'gastar', 'mas', 'de'],
      ['quiero', 'gastar', 'maximo'],
      ['quiero', 'gastar', 'maximo', 'de'],
    )
  ) {
    const m = monto(l);
    const antes = periodo(l);
    if (!l.palabra('para', 'en', 'de')) return null;
    const c = categoriaPresupuesto(l);
    return armar(c, m, antes ?? periodo(l));
  }
  // «mi presupuesto de comida es de 3 mil al mes»
  l.volver(inicio);
  if (l.alguna(['mi', 'presupuesto', 'de'], ['mi', 'presupuesto', 'para'], ['presupuesto', 'de'])) {
    const c = categoriaPresupuesto(l);
    if (c === null) return null;
    l.alguna(['es', 'de'], ['es'], ['son'], ['de'], ['va', 'a', 'ser', 'de']);
    const m = monto(l);
    return armar(c, m, periodo(l));
  }
  // «pasa 2 mil de mi presupuesto de entretenimiento a mi objetivo de ahorro»
  l.volver(inicio);
  if (l.palabra('pasa', 'pasame', 'mueve', 'transfiere')) {
    l.palabra('virtualmente');
    const m = monto(l);
    if (m === null || !l.palabra('de', 'del')) return null;
    l.alguna(['mi', 'presupuesto', 'de'], ['el', 'presupuesto', 'de'], ['presupuesto', 'de'], ['lo', 'de']);
    const c = categoriaPresupuesto(l);
    if (c === null || !l.palabra('a', 'para')) return null;
    const n = nombre(l, env, l.largo);
    return n === null ? null : configurar({ tipo: 'mover_presupuesto', categoria: c, monto: m, nombre: n });
  }
  // «avísame cuando mi presupuesto de comida esté por agotarse»
  l.volver(inicio);
  if (l.alguna(['avisame', 'cuando'], ['avisame', 'si'])) {
    l.palabra('mi', 'el');
    if (!l.secuencia('presupuesto', 'de')) return null;
    const c = categoriaPresupuesto(l);
    if (
      c === null ||
      !l.alguna(
        ['este', 'por', 'agotarse'],
        ['este', 'por', 'acabarse'],
        ['este', 'por', 'terminarse'],
        ['se', 'este', 'acabando'],
        ['se', 'este', 'agotando'],
        ['se', 'vaya', 'a', 'acabar'],
        ['se', 'acabe'],
      )
    )
      return null;
    return l.fin ? configurar({ tipo: 'aviso_presupuesto', categoria: c }) : null;
  }
  return null;
}

const LIBRE_HASTA_INGRESO: Formas = [
  ['cuanto', 'puedo', 'gastar', 'hasta'],
  ['cuanto', 'puedo', 'gastar', 'de', 'aqui', 'a'],
  ['cuanto', 'puedo', 'gastar', 'antes', 'de'],
  ['cuanto', 'me', 'queda', 'hasta'],
  ['cuanto', 'me', 'queda', 'libre', 'hasta'],
  ['cuanto', 'tengo', 'libre', 'hasta'],
];
const EL_INGRESO: Formas = [
  ['mi', 'proxima', 'quincena'],
  ['la', 'proxima', 'quincena'],
  ['la', 'quincena'],
  ['mi', 'quincena'],
  ['que', 'me', 'paguen'],
  ['mi', 'proximo', 'pago'],
  ['el', 'proximo', 'pago'],
];
const FIJAS: readonly (readonly [Consulta['tipo'], Formas])[] = [
  [
    'apartados',
    [
      ['como', 'van', 'mis', 'metas'],
      ['como', 'voy', 'con', 'mis', 'metas'],
      ['cuales', 'son', 'mis', 'metas'],
      ['cuanto', 'llevo', 'ahorrado'],
      ['cuanto', 'tengo', 'ahorrado'],
      ['cuanto', 'he', 'ahorrado'],
      ['cuanto', 'tengo', 'apartado'],
      ['cuanto', 'llevo', 'apartado'],
    ],
  ],
  [
    'presupuestos',
    [
      ['como', 'van', 'mis', 'presupuestos'],
      ['como', 'voy', 'con', 'mis', 'presupuestos'],
      ['como', 'voy', 'con', 'mi', 'presupuesto'],
      ['como', 'va', 'mi', 'presupuesto'],
    ],
  ],
  [
    'pronostico',
    [
      ['como', 'voy', 'a', 'cerrar', 'el', 'mes'],
      ['como', 'voy', 'a', 'terminar', 'el', 'mes'],
      ['cuanto', 'voy', 'a', 'tener', 'a', 'fin', 'de', 'mes'],
      ['con', 'cuanto', 'voy', 'a', 'llegar', 'a', 'fin', 'de', 'mes'],
      ['voy', 'a', 'llegar', 'a', 'fin', 'de', 'mes'],
      ['llego', 'a', 'fin', 'de', 'mes'],
    ],
  ],
  [
    'patrimonio',
    [
      ['cual', 'es', 'mi', 'patrimonio'],
      ['cuanto', 'es', 'mi', 'patrimonio'],
      ['cuanto', 'vale', 'mi', 'patrimonio'],
      ['cual', 'es', 'mi', 'patrimonio', 'neto'],
      ['como', 'esta', 'mi', 'patrimonio'],
    ],
  ],
  [
    'autonomia',
    [
      ['cuanto', 'tiempo', 'podria', 'vivir', 'si', 'dejara', 'de', 'recibir', 'ingresos'],
      ['cuanto', 'tiempo', 'podria', 'vivir', 'sin', 'ingresos'],
      ['cuanto', 'tiempo', 'puedo', 'vivir', 'sin', 'ingresos'],
      ['cuanto', 'tiempo', 'puedo', 'vivir', 'sin', 'trabajar'],
      ['cuanto', 'tiempo', 'podria', 'vivir', 'sin', 'trabajar'],
      ['cuanto', 'aguanto', 'sin', 'trabajar'],
      ['cuanto', 'aguanto', 'sin', 'ingresos'],
      ['cuanto', 'me', 'dura', 'el', 'dinero', 'si', 'me', 'quedo', 'sin', 'trabajo'],
    ],
  ],
  [
    'plan_deudas',
    [
      ['como', 'salgo', 'de', 'mis', 'deudas'],
      ['como', 'salgo', 'de', 'deudas'],
      ['como', 'pago', 'mis', 'deudas'],
      ['que', 'deuda', 'pago', 'primero'],
      ['que', 'deuda', 'me', 'conviene', 'pagar', 'primero'],
    ],
  ],
];

function pregunta(l: Lector, env: Entorno): Interpretacion | null {
  const inicio = l.marca();
  if (l.alguna(...LIBRE_HASTA_INGRESO) && l.alguna(...EL_INGRESO) && l.fin)
    return consultar({ tipo: 'libre_hasta_ingreso' });
  for (const [tipo, formas] of FIJAS) {
    for (const f of formas) {
      l.volver(inicio);
      if (l.secuencia(...f) && l.fin) return consultar({ tipo });
    }
  }
  // «¿cómo va mi meta de viaje?», «¿cuánto llevo para el viaje?»
  l.volver(inicio);
  if (
    l.alguna(
      ['como', 'va', 'mi', 'meta', 'de'],
      ['como', 'va', 'mi', 'meta', 'del'],
      ['cuanto', 'llevo', 'para'],
      ['cuanto', 'tengo', 'apartado', 'para'],
      ['cuanto', 'llevo', 'ahorrado', 'para'],
      ['cuanto', 'me', 'falta', 'para', 'mi', 'meta', 'de'],
    )
  ) {
    const n = nombre(l, env, l.largo);
    return n === null ? null : consultar({ tipo: 'apartados', apartado: n });
  }
  // «¿cuánto me queda de mi presupuesto de comida?»
  l.volver(inicio);
  if (
    l.alguna(
      ['cuanto', 'me', 'queda', 'de', 'mi', 'presupuesto', 'de'],
      ['cuanto', 'me', 'queda', 'del', 'presupuesto', 'de'],
      ['cuanto', 'me', 'queda', 'de', 'presupuesto', 'para'],
      ['como', 'va', 'mi', 'presupuesto', 'de'],
      ['como', 'voy', 'con', 'mi', 'presupuesto', 'de'],
    )
  ) {
    const c = leerCategoriaConsulta(l);
    return c !== null && l.fin ? consultar({ tipo: 'presupuestos', categoria: c }) : null;
  }
  return null;
}

export function planear(tokens: Tokens, env: Entorno): Interpretacion | null {
  const l = new Lector(tokens);
  for (const produccion of [pregunta, regla, presupuesto, meta]) {
    l.volver(0);
    const r = produccion(l, env);
    if (r) return r;
  }
  l.volver(0);
  if (l.alguna(...APARTA)) {
    const m = monto(l);
    // Sin decir para qué, solo con un verbo que no es de gasto ni de colchón.
    const n = m === null ? null : destino(l, env);
    return m === null || n === null
      ? null
      : configurar({ tipo: 'apartar', monto: m, ...(n !== undefined ? { nombre: n } : {}) });
  }
  if (l.alguna(...SACA)) {
    const m = monto(l);
    if (m === null || !l.palabra('de', 'del', 'a')) return null;
    const n = nombre(l, env, l.largo);
    return n === null ? null : configurar({ tipo: 'sacar_apartado', monto: m, nombre: n });
  }
  return null;
}
