import type { Centavos } from '@cartera/core';
import { interpretarMonto } from './reglas/monto-dictado';

/**
 * «¿Qué pasa si me suben el sueldo 10 %?», «¿y si la renta sube a 9,000?», «¿qué pasa si pido un préstamo de 50 mil a 12
 * meses al 30 %?» (docs/06-NLU.md §9.9). Se lee en el teléfono después del nivel 0, que ya toma las compras.
 */
export type NuevoDicho = { readonly monto: Centavos } | { readonly bp: number };

export type CambioDicho =
  | { readonly tipo: 'ingreso'; readonly nuevo: NuevoDicho }
  | { readonly tipo: 'pago'; readonly concepto: string; readonly nuevo: NuevoDicho }
  | { readonly tipo: 'gasto_diario'; readonly bp: number }
  | {
      readonly tipo: 'credito';
      readonly monto: Centavos;
      /** `null`: no lo dijo y hay que pedirlo. */
      readonly meses: number | null;
      readonly tasaAnualBp: number | null;
    };

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/%|por ?ciento/g, ' % ')
    .replace(/[^a-z0-9.% ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/, '')
    .trim();

const INICIO =
  /^(?:y )?(?:(?:que pasaria|que pasa|como quedaria|como quedo|como me iria|como me va)(?: con mi dinero)? si|simula(?:me)? (?:que|si)|si) (.+)$/;

const monto = (s: string) =>
  interpretarMonto(s.replace(/ pesos$/, ''), { admiteCero: false })?.centavos ?? null;
const PALABRA_NUMERO = ['un', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
const numeroDicho = (s: string | undefined) => PALABRA_NUMERO.indexOf(s ?? '') + 1 || Number(s);
const PORCENTAJE = /^(?:un |el )?(\d{1,3}(?:\.\d{1,2})?) %$/;
const porcentaje = (s: string): number | null => {
  const m = PORCENTAJE.exec(s);
  return m ? Math.round(Number(m[1]) * 100) : null;
};

const SUBE = 'suben|sube|subieran|subiera|aumentan|aumenta|aumentaran|aumentara';
const BAJA = 'bajan|baja|bajaran|bajara|reducen|reduce|redujeran|redujera';
const SUELDO = '(?:el |mi )?(?:sueldo|salario|ingreso|quincena|paga)';

const INGRESO = new RegExp(`^(?:me (${SUBE}|${BAJA}) ${SUELDO}|${SUELDO} (${SUBE}|${BAJA})) (a )?(.+)$`);
const GANO = /^(?:gano|ganara|me pagan|me pagaran) (.+)$/;
const PAGO = new RegExp(
  `^(?:me )?(?:(${SUBE}|${BAJA}) (?:la |el |mi )?(.+?)|(?:la |el |mi )?(.+?) (?:me )?(${SUBE}|${BAJA})) (a )?([\\d.]+(?: mil)?(?: %| pesos)?|un \\d+ %)$`,
);
const CANCELO =
  /^(?:cancelo|cancelara|dejo de pagar|dejara de pagar|quito|quitara) (?:la |el |mi )?(?:suscripcion (?:de|a) )?(.+)$/;
const GASTO =
  /^(?:gasto|gastara|gasto cada dia|gastara cada dia) (?:un )?(\d{1,3}(?:\.\d{1,2})?) % (menos|mas)$/;
const CREDITO =
  /^(?:pido|pidiera|saco|sacara|tomo|tomara|me prestan|me prestaran) (?:un )?(?:prestamo|credito)?(?: ?(?:de|por))? ?([\d.]+(?: mil| millones| millon)?)(?: pesos)?(?: prestados)?(?: (.*))?$/;

function nuevo(verboBaja: boolean, absoluto: boolean, cuanto: string): NuevoDicho | null {
  const bp = porcentaje(cuanto);
  if (bp !== null) return absoluto || (verboBaja && bp > 10_000) ? null : { bp: verboBaja ? -bp : bp };
  // «sube 500» sin «a» no dice si es el total o la diferencia: no se adivina.
  const m = absoluto ? monto(cuanto) : null;
  return m === null ? null : { monto: m };
}
const esBaja = (verbo: string | undefined) => new RegExp(`^(?:${BAJA})$`).test(verbo ?? '');

export function leerCambio(texto: string): CambioDicho | null {
  const f = INICIO.exec(normalizar(texto))?.[1];
  if (f === undefined) return null;

  const g = GASTO.exec(f);
  if (g) {
    const bp = Math.round(Number(g[1]) * 100);
    if (g[2] === 'menos' && bp > 10_000) return null;
    return { tipo: 'gasto_diario', bp: g[2] === 'menos' ? -bp : bp };
  }
  const c = CREDITO.exec(f);
  if (c?.[1]) {
    const cuanto = monto(c[1]);
    if (cuanto === null) return null;
    const cola = c[2] ?? '';
    const plazo = /(?:a|en) (\d{1,3}|un|dos|tres|cuatro|cinco|seis) (mes(?:es)?|anos?)\b/.exec(cola);
    const tasa = /(\d{1,3}(?:\.\d{1,2})?) %/.exec(cola);
    const mensual = /% (?:mensual|al mes)/.test(cola);
    return {
      tipo: 'credito',
      monto: cuanto,
      meses: plazo ? numeroDicho(plazo[1]) * (plazo[2]?.startsWith('ano') ? 12 : 1) : null,
      tasaAnualBp: tasa ? Math.round(Number(tasa[1]) * 100) * (mensual ? 12 : 1) : null,
    };
  }
  const i = INGRESO.exec(f);
  if (i) {
    const n = nuevo(esBaja(i[1] ?? i[2]), i[3] !== undefined, i[4] ?? '');
    return n && { tipo: 'ingreso', nuevo: n };
  }
  const gano = GANO.exec(f);
  if (gano) {
    const m = monto(gano[1] ?? '');
    return m === null ? null : { tipo: 'ingreso', nuevo: { monto: m } };
  }
  const x = CANCELO.exec(f);
  if (x?.[1]) return { tipo: 'pago', concepto: x[1], nuevo: { monto: 0 } };
  const p = PAGO.exec(f);
  if (p) {
    const concepto = p[2] ?? p[3];
    const n = nuevo(esBaja(p[1] ?? p[4]), p[5] !== undefined, p[6] ?? '');
    return n && concepto ? { tipo: 'pago', concepto, nuevo: n } : null;
  }
  return null;
}
