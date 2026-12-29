import type { Centavos } from '@cartera/core';
import { Lector } from './reglas/lector';
import { leerMonto } from './reglas/montos';
import { tokenizar } from './reglas/tokens';

/**
 * «Mi coche vale 180 mil», «debo 900 mil de la hipoteca al 11 %», «ya no tengo la moto» (docs/06-NLU.md §9.14): lo que
 * se tiene y se debe fuera de las cuentas. Se lee en el teléfono después del nivel 0; consume la frase completa o `null`.
 * Una tasa mensual, un bien que no está en la lista o un «debo» sin decir de qué crédito dan `null`: no se adivina.
 */
export type TipoBien = 'inmueble' | 'vehiculo' | 'inversion' | 'negocio' | 'otro_bien';
export type TipoCredito = 'hipoteca' | 'credito_auto' | 'prestamo';

export interface CosaPatrimonio {
  readonly clase: 'activo' | 'deuda';
  readonly tipo: TipoBien | TipoCredito;
  /** Nombre para guardar: «Coche», «Crédito del coche». Los sinónimos (carro, auto) comparten nombre. */
  readonly nombre: string;
}
export interface CondicionesCredito {
  /** Puntos base al año: 11 % = 1100. */
  readonly tasaAnualBp?: number;
  readonly pagoMensual?: Centavos;
}
export type LecturaPatrimonio =
  | ({
      readonly accion: 'guardar';
      readonly cosa: CosaPatrimonio;
      readonly monto: Centavos;
    } & CondicionesCredito)
  /** «Mi hipoteca es al 11 %»: completa un crédito que ya se dijo. */
  | ({ readonly accion: 'condiciones'; readonly cosa: CosaPatrimonio } & CondicionesCredito)
  | { readonly accion: 'quitar'; readonly cosa: CosaPatrimonio };

type Tabla = readonly (readonly [tipo: TipoBien | TipoCredito, nombre: string, formas: readonly string[]])[];

const BIENES: Tabla = [
  ['vehiculo', 'Coche', ['coche', 'carro', 'auto', 'automovil']],
  ['vehiculo', 'Camioneta', ['camioneta', 'troca']],
  ['vehiculo', 'Moto', ['moto', 'motocicleta', 'motoneta']],
  ['inmueble', 'Casa', ['casa']],
  ['inmueble', 'Departamento', ['departamento', 'depa', 'depto']],
  ['inmueble', 'Terreno', ['terreno', 'lote']],
  ['negocio', 'Negocio', ['negocio']],
  ['otro_bien', 'Joyas', ['joyas', 'alhajas']],
];
const INVERSIONES: Tabla = [
  ['inversion', 'Fondos de inversión', ['fondos de inversion', 'un fondo de inversion']],
  ['inversion', 'Inversiones', ['inversiones', 'inversion', 'una inversion', 'fondos', 'la bolsa']],
  ['inversion', 'Cetes', ['cetes', 'cetesdirecto']],
  ['inversion', 'Acciones', ['acciones']],
  ['inversion', 'Bitcoin', ['bitcoin', 'bitcoins']],
  ['inversion', 'Criptomonedas', ['criptomonedas', 'criptos', 'cripto']],
  ['inversion', 'Afore', ['afore', 'el afore', 'la afore', 'mi afore']],
];
const VEHICULO = '(?:coche|carro|auto|automovil|camioneta|moto|motocicleta)';
const CREDITOS: readonly (readonly [TipoCredito, string, RegExp])[] = [
  ['hipoteca', 'Infonavit', /^(?:credito (?:de |del )?)?infonavit$/],
  [
    'hipoteca',
    'Hipoteca',
    /^(?:hipoteca(?: de (?:la|mi) casa)?|credito hipotecario|credito de (?:la |mi )?casa)$/,
  ],
  [
    'credito_auto',
    'Crédito del coche',
    new RegExp(
      `^(?:(?:credito|prestamo|financiamiento) (?:del?|de la|de mi) ${VEHICULO}|(?:credito|prestamo) automotriz)$`,
    ),
  ],
  ['prestamo', 'Crédito de nómina', /^(?:credito|prestamo) de (?:la |mi )?nomina$/],
  ['prestamo', 'Préstamo', /^(?:prestamo|credito)(?: personal| (?:del|con el|en el) banco| bancario)?$/],
];
/** Solo tras «debo … de»: «debo 120 mil del coche» es su crédito; «mi coche» a secas es el coche. */
const DEBO_DE: readonly (readonly [TipoCredito, string, RegExp])[] = [
  ['credito_auto', 'Crédito del coche', new RegExp(`^${VEHICULO}$`)],
  ['hipoteca', 'Hipoteca', /^(?:casa|departamento|depa)$/],
];

/** Lee una de las formas de la tabla, la más larga primero. */
function deTabla(l: Lector, tabla: Tabla): CosaPatrimonio | null {
  const formas = tabla
    .flatMap(([tipo, nombre, fs]) => fs.map((f) => ({ tipo, nombre, palabras: f.split(' ') })))
    .sort((a, b) => b.palabras.length - a.palabras.length);
  for (const f of formas) {
    if (l.secuencia(...f.palabras)) return { clase: 'activo', tipo: f.tipo, nombre: f.nombre };
  }
  return null;
}

const MAX_PALABRAS_CREDITO = 5;
function credito(l: Lector, tablas: typeof CREDITOS): CosaPatrimonio | null {
  const inicio = l.marca();
  for (let n = MAX_PALABRAS_CREDITO; n >= 1; n--) {
    const frase = l.t.slice(inicio, inicio + n).join(' ');
    const x = tablas.find(([, , patron]) => patron.test(frase));
    if (x) {
      l.pos = Math.min(inicio + n, l.largo);
      return { clase: 'deuda', tipo: x[0], nombre: x[1] };
    }
  }
  return null;
}

function monto(l: Lector): Centavos | null {
  l.palabra('como', 'unos', 'unas', 'aproximadamente');
  const m = leerMonto(l);
  return m && m.monto > 0 ? m.monto : null;
}

/** «al 11 %», «con una tasa del 14.5 por ciento anual». Una tasa mensual no se convierte: `null`. */
function tasa(l: Lector): number | null {
  const inicio = l.marca();
  l.palabra('con', 'a');
  l.palabra('una', 'un', 'la');
  if (l.palabra('tasa', 'interes', 'intereses')) l.palabra('anual', 'fija');
  l.palabra('al', 'del', 'de');
  const m = /^(\d{1,3}(?:\.\d{1,2})?)(%?)$/.exec(l.ver() ?? '');
  if (m) {
    l.pos++;
    const conSigno = m[2] === '%' || l.palabra('%') || l.secuencia('por', 'ciento');
    const bp = Math.round(Number(m[1]) * 100);
    const mensual = l.alguna(['mensual'], ['al', 'mes'], ['por', 'mes'], ['cada', 'mes']);
    if (conSigno && !mensual && bp > 0 && bp <= 20_000) {
      l.alguna(['anual'], ['al', 'año'], ['de', 'interes', 'anual'], ['de', 'interes'], ['de', 'intereses']);
      return bp;
    }
  }
  l.volver(inicio);
  return null;
}

/** «y pago 8 mil al mes», «con pagos de 8 mil al mes». */
function pagoMensual(l: Lector): Centavos | null {
  const inicio = l.marca();
  if (l.alguna(['pago'], ['pagando'], ['con', 'pagos', 'de'], ['doy'], ['abono'])) {
    const m = monto(l);
    if (m !== null && l.alguna(['al', 'mes'], ['por', 'mes'], ['cada', 'mes'], ['mensuales'], ['mensual']))
      return m;
  }
  l.volver(inicio);
  return null;
}

/** Tasa y pago en cualquier orden hasta el final de la frase; `null` si sobra algo o se repite un dato. */
function condiciones(l: Lector): CondicionesCredito | null {
  let bp: number | undefined;
  let pago: Centavos | undefined;
  while (!l.fin) {
    l.sep();
    l.palabra('y');
    const t = bp === undefined ? tasa(l) : null;
    if (t !== null) {
      bp = t;
      continue;
    }
    const p = pago === undefined ? pagoMensual(l) : null;
    if (p === null) return null;
    pago = p;
  }
  return {
    ...(bp !== undefined ? { tasaAnualBp: bp } : {}),
    ...(pago !== undefined ? { pagoMensual: pago } : {}),
  };
}

function guardarCredito(
  l: Lector,
  cosa: CosaPatrimonio | null,
  m: Centavos | null,
): LecturaPatrimonio | null {
  if (cosa === null || m === null) return null;
  const c = condiciones(l);
  return c && { accion: 'guardar', cosa, monto: m, ...c };
}

const guardarBien = (l: Lector, cosa: CosaPatrimonio | null, m: Centavos | null): LecturaPatrimonio | null =>
  cosa !== null && m !== null && l.fin ? { accion: 'guardar', cosa, monto: m } : null;

/** «Debo 900 mil de la hipoteca al 11 %». */
function debo(l: Lector): LecturaPatrimonio | null {
  if (!l.alguna(['todavia', 'debo'], ['aun', 'debo'], ['debo'])) return null;
  const m = monto(l);
  if (m === null || !l.palabra('de', 'del', 'por', 'en')) return null;
  l.palabra('la', 'el', 'mi', 'un', 'una');
  return guardarCredito(l, credito(l, [...CREDITOS, ...DEBO_DE]), m);
}

/** «Tengo una hipoteca de 900 mil», «tengo un coche que vale 180 mil», «tengo 50 mil en cetes». */
function tengo(l: Lector): LecturaPatrimonio | null {
  if (!l.palabra('tengo')) return null;
  const inicio = l.marca();
  if (l.palabra('un', 'una', 'unas')) {
    const c = credito(l, CREDITOS);
    if (c) return l.alguna(['de'], ['por']) ? guardarCredito(l, c, monto(l)) : null;
    const b = deTabla(l, BIENES);
    if (!b || !l.alguna(['que', 'vale'], ['que', 'valen'], ['valuado', 'en'], ['valuada', 'en'], ['de']))
      return null;
    return guardarBien(l, b, monto(l));
  }
  l.volver(inicio);
  const m = monto(l);
  if (m === null) return null;
  const invertidos = l.palabra('invertidos', 'invertido', 'metidos');
  if (invertidos && l.fin)
    return guardarBien(l, { clase: 'activo', tipo: 'inversion', nombre: 'Inversiones' }, m);
  return l.palabra('en', 'de') ? guardarBien(l, deTabla(l, INVERSIONES), m) : null;
}

/** «Mi coche vale 180 mil», «mi hipoteca es de 900 mil», «mi hipoteca es al 11 %». */
function mi(l: Lector): LecturaPatrimonio | null {
  l.alguna(['ahora'], ['hoy']);
  const conTasa = l.alguna(['la', 'tasa', 'de'], ['el', 'interes', 'de'], ['la', 'tasa', 'del']);
  if (!l.palabra('mi', 'mis') && !(conTasa && l.palabra('la', 'el')) && !conTasa) return null;
  const c = credito(l, CREDITOS);
  if (c) {
    if (conTasa) {
      if (!l.palabra('es')) return null;
      const bp = tasa(l);
      return bp !== null && l.fin ? { accion: 'condiciones', cosa: c, tasaAnualBp: bp } : null;
    }
    const tras = l.marca();
    if (l.alguna(['es', 'de'], ['va', 'en'], ['es', 'por'])) {
      const m = monto(l);
      const r = m !== null && l.ver() !== '%' && l.ver() !== 'por' ? guardarCredito(l, c, m) : null;
      if (r) return r;
    }
    l.volver(tras);
    if (!l.palabra('es', 'esta', 'tiene', 'va')) return null;
    const x = condiciones(l);
    return x && Object.keys(x).length > 0 ? { accion: 'condiciones', cosa: c, ...x } : null;
  }
  if (conTasa) return null;
  const b = deTabla(l, BIENES) ?? deTabla(l, INVERSIONES);
  if (!b) return null;
  l.alguna(['ahora'], ['hoy'], ['ya']);
  if (
    !l.alguna(
      ['vale'],
      ['valen'],
      ['va', 'en'],
      ['van', 'en'],
      ['esta', 'valuado', 'en'],
      ['esta', 'valuada', 'en'],
    )
  )
    return null;
  return guardarBien(l, b, monto(l));
}

/** «Ya no tengo la moto», «terminé de pagar el coche». «Ya pagué la hipoteca» puede ser la de este mes: `null`. */
function yaNo(l: Lector): LecturaPatrimonio | null {
  l.palabra('ya');
  const bien = l.secuencia('no', 'tengo');
  if (!bien && !l.alguna(['termine', 'de', 'pagar'], ['liquide'], ['no', 'debo'])) return null;
  l.palabra('el', 'la', 'mi', 'mis', 'las', 'nada');
  if (bien) l.palabra('dinero');
  l.alguna(['de', 'la'], ['de', 'mi'], ['del'], ['en']);
  const cosa =
    credito(l, bien ? CREDITOS : [...CREDITOS, ...DEBO_DE]) ??
    (bien ? (deTabla(l, BIENES) ?? deTabla(l, INVERSIONES)) : null);
  return cosa && l.fin ? { accion: 'quitar', cosa } : null;
}

/** «Oye, mi carro vale…», «anota que debo…». */
const MULETILLAS: readonly (readonly string[])[] = [
  ['oye'],
  ['bueno'],
  ['pues'],
  ['mira'],
  ['fijate', 'que'],
  ['anota', 'que'],
  ['apunta', 'que'],
  ['por', 'favor'],
];

export function leerPatrimonio(texto: string): LecturaPatrimonio | null {
  const l = new Lector(tokenizar(texto));
  while (l.sep() || l.alguna(...MULETILLAS));
  const inicio = l.marca();
  for (const produccion of [debo, tengo, mi, yaNo]) {
    l.volver(inicio);
    const r = produccion(l);
    if (r) return r;
  }
  return null;
}
