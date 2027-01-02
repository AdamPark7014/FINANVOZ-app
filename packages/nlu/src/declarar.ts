import type { Centavos } from '@cartera/core';
import type { ContextoInterprete } from './contexto';
import { Entorno } from './reglas/entorno';
import { Lector } from './reglas/lector';
import { leerMonto } from './reglas/montos';
import { esPersonaSegura, leerQuien, type Quien } from './reglas/personas';
import { tokenizar } from './reglas/tokens';
import { INSTITUCIONES, type Institucion } from './pasos/instituciones';

/**
 * Lo que ya era así y se le cuenta a la app, sin que se haya movido dinero hoy (docs/06-NLU.md §9.18): «Juan me debe
 * 500», «le debo 300 a mi hermana», «agrega una cuenta de Banorte con 5,000», «quiero agregar una tarjeta», «agrega a
 * Juan a mis personas», «no, fue un préstamo». Se lee en el teléfono después del nivel 0 y no viaja a la nube.
 */
export type LecturaDeclarar =
  | {
      readonly accion: 'deuda';
      /** `me_debe`: te deben a ti. */
      readonly sentido: 'me_debe' | 'le_debo';
      /** `null`: no se dijo quién. */
      readonly contraparte: string | null;
      readonly monto: Centavos | null;
      /** «me debe otros 200»: se suma a lo que ya estaba. */
      readonly suma: boolean;
    }
  | { readonly accion: 'cuanto'; readonly contraparte: string }
  | {
      readonly accion: 'cuenta_nueva';
      readonly nombre: string;
      readonly institucion: string | null;
      readonly subtipo: 'debito' | 'billetera' | 'ahorro' | 'efectivo';
      readonly saldo: Centavos | null;
    }
  | { readonly accion: 'tarjeta_nueva'; readonly alias: string | null }
  | { readonly accion: 'persona_nueva'; readonly nombre: string }
  | {
      readonly accion: 'cambiar_tipo';
      readonly tipo: 'gasto' | 'ingreso' | 'prestamo_otorgado' | 'prestamo_recibido';
      readonly contraparte: string | null;
    };

const plano = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/n\u0303/g, 'ñ')
    .replace(/\p{Mn}/gu, '');

const RELLENO = new Set(
  'yo todavia aun ya tambien ahorita actualmente que como unos unas de los las lo por total en pesos mxn'.split(
    ' ',
  ),
);
/** Desde aquí es el porqué o el desde cuándo: no cambia la deuda. */
const COLA = new Set('desde del por para porque de'.split(' '));
const ME_DEBE = /^(?:debe|deben|adeuda|adeudan)$/;
const LE_DEBO = /^(?:debo|adeudo|debemos)$/;

function deuda(texto: string, contexto: ContextoInterprete): LecturaDeclarar | null {
  const t = tokenizar(texto);
  const v = t.t.join(' ');
  if (
    /^(?:(?:y|oye|entonces|pero) )*(?:(?:a|de|con|para) )?(?:cuanto|cuanta|cuantos|quien|quienes|que|cual|si|cuando)\b|\b(?:no|nunca|debia|debian) (?:me |le )?debe?/.test(
      v,
    )
  )
    return null;
  // «La renta que debo pagar», «debo ir», «debo de comprar»: no es una deuda.
  if (/\b(?:debo|debe|deben) (?:de )?[a-z]+(?:ar|er|ir)(?:l[eoa]s?)?\b/.test(v)) return null;
  const env = new Entorno(contexto);
  const l = new Lector(t);
  let sentido: 'me_debe' | 'le_debo' | null = null;
  let quien: Quien | null = null;
  let monto: Centavos | null = null;
  let suma = false;
  while (!l.fin) {
    if (l.sep()) continue;
    if (sentido === null) {
      if (
        l.alguna(
          ['me', 'quedo', 'a', 'deber'],
          ['me', 'quedo', 'debiendo'],
          ['me', 'esta', 'debiendo'],
          ['me', 'sigue', 'debiendo'],
          ['me', 'quedaron', 'a', 'deber'],
        )
      ) {
        sentido = 'me_debe';
        continue;
      }
      if (
        l.alguna(
          ['le', 'quede', 'a', 'deber'],
          ['le', 'quede', 'debiendo'],
          ['le', 'estoy', 'debiendo'],
          ['le', 'sigo', 'debiendo'],
          ['quede', 'a', 'deber'],
          ['quede', 'debiendo'],
        )
      ) {
        sentido = 'le_debo';
        continue;
      }
      if (l.ver() === 'me' && ME_DEBE.test(l.ver(1) ?? '')) {
        l.pos += 2;
        sentido = 'me_debe';
        continue;
      }
      const les = /^les?$/.test(l.ver() ?? '') ? 1 : 0;
      if (LE_DEBO.test(l.ver(les) ?? '')) {
        l.pos += les + 1;
        sentido = 'le_debo';
        continue;
      }
    }
    if (l.palabra('otros', 'otras', 'mas', 'adicionales')) {
      suma = true;
      continue;
    }
    if (monto === null) {
      const m = leerMonto(l);
      if (m && m.monto > 0) {
        monto = m.monto;
        l.palabra('pesos', 'varos', 'mxn');
        continue;
      }
    } else if (leerMonto(l)) return null; // dos cifras: no se adivina
    if (quien === null) {
      const inicio = l.marca();
      const contraido = l.ver() === 'al';
      l.palabra('a', 'al', 'con');
      const q = leerQuien(l, env, contraido);
      if (q && (esPersonaSegura(q, env) || inicio !== l.marca())) {
        quien = q;
        continue;
      }
      l.volver(inicio);
    }
    const p = l.ver() ?? '';
    if (sentido !== null && monto !== null && COLA.has(p)) {
      // «debo 200 mil del coche» o «de la tarjeta» es un crédito (patrimonio), no una persona.
      if (quien === null) return null;
      for (; !l.fin; l.pos++) if (/\d/.test(l.ver() ?? '') && p !== 'desde') return null;
      break;
    }
    if (!RELLENO.has(p)) return null;
    l.pos++;
  }
  if (sentido === null) return null;
  // «Debo 500» sin decir a quién puede ser cualquier cosa; «me deben 500» sí pregunta quién.
  if (quien === null && (sentido === 'le_debo' ? !/\bles? (?:debo|debemos|quede)\b/.test(v) : false))
    return null;
  if (quien === null && monto === null) return null;
  return { accion: 'deuda', sentido, contraparte: quien?.contraparte ?? null, monto, suma };
}

function cuanto(texto: string, contexto: ContextoInterprete): LecturaDeclarar | null {
  const t = tokenizar(texto);
  const l = new Lector(t);
  l.alguna(['y'], ['oye'], ['dime']);
  const directo = l.alguna(
    ['cuanto', 'le', 'debo'],
    ['cuanto', 'les', 'debo'],
    ['que', 'tanto', 'le', 'debo'],
    ['cuanto', 'me', 'debe'],
    ['le', 'debo', 'algo'],
    ['me', 'debe', 'algo'],
    ['como', 'voy', 'con'],
    ['como', 'vamos', 'con'],
    ['como', 'estamos', 'con'],
  );
  if (!directo) return null;
  const contraido = l.ver() === 'al';
  l.palabra('a', 'al');
  const env = new Entorno(contexto);
  const q = leerQuien(l, env, contraido);
  return q && l.fin && esPersonaSegura(q, env) ? { accion: 'cuanto', contraparte: q.contraparte } : null;
}

const ABRIR =
  /^(?:(?:quiero |quisiera |necesito |puedes |me )?(?:agrega|agregar|agregame|añade|añadir|crea|crear|registra|registrar|pon|dar de alta|da de alta|anota|abri|abrimos|tengo|saque|tramite|me dieron|me llego|me aprobaron))\b/;
const INSTITUCION: readonly (readonly [string, Institucion])[] = INSTITUCIONES.flatMap((i) =>
  [i.nombre, ...i.alias].map((a) => [plano(a), i] as const),
).sort((a, b) => b[0].length - a[0].length);

function cuentaOTarjeta(texto: string): LecturaDeclarar | null {
  const frase = plano(texto)
    .replace(/[¿?¡!.]+/g, (m, i: number, todo: string) =>
      m === '.' && /\d/.test(todo[i + 1] ?? '') ? '.' : ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
  const esTarjeta = /\btarjeta\b/.test(frase) && !/\bdebito\b/.test(frase);
  const nueva = /\b(?:nueva|otra|una)\b/.test(frase);
  if (!ABRIR.test(frase) || !/\b(?:cuenta|tarjeta|billetera|alcancia)\b/.test(frase) || !nueva) return null;
  if (/\b(?:gasto|gaste|pague|compre|pago|compra|etiqueta|nota)\b/.test(frase.replace('mercado pago', '')))
    return null;
  const inst = INSTITUCION.find(([a]) =>
    new RegExp(`(?<![a-zñ0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zñ0-9])`).test(frase),
  )?.[1];
  if (esTarjeta) return { accion: 'tarjeta_nueva', alias: inst?.nombre ?? null };
  // El saldo es lo que sigue de «con», «tiene», «hay» o una coma.
  const dicho =
    /(?:\bcon\b|\btiene\b|\btengo\b(?=\s+\$?\d)|\bhay\b|,)\s*(?:un saldo de |saldo de |saldo )?(\S.*)$/.exec(
      frase,
    )?.[1];
  let saldo: Centavos | null = null;
  if (dicho) {
    const l = new Lector(tokenizar(dicho));
    l.alguna(['como'], ['unos'], ['ahorita']);
    const m = leerMonto(l);
    l.palabra('pesos', 'varos');
    if (m && l.fin) saldo = m.monto;
    else if (/\d/.test(dicho)) return null; // algo más que un saldo: no se adivina
  }
  const ahorro = /\b(?:ahorros?|alcancia|inversion)\b/.test(frase);
  const subtipo = ahorro ? 'ahorro' : (inst?.cuenta ?? 'debito');
  const propio = /\bque se llam[ae] ([a-zñ0-9 ]+?)(?= con\b|,|$)/.exec(frase)?.[1]?.trim();
  if (!inst && !ahorro && !propio) return null;
  const base = propio ?? inst?.nombre ?? 'Ahorro';
  const nombre = propio
    ? propio.charAt(0).toUpperCase() + propio.slice(1)
    : ahorro && inst
      ? `Ahorro ${base}`
      : base;
  return { accion: 'cuenta_nueva', nombre, institucion: inst?.id ?? null, subtipo, saldo };
}

const PERSONA =
  /^(?:agrega|agregar|agr[eé]game|a[nñ]ade|registra|guarda|da de alta|crea) a (?:mi |la |el )?(.{2,60}?)(?: (?:a|en|como) (?:mis|mi|la|una|un) (?:personas?|contactos?|lista|lista de personas))$/iu;

const TIPO =
  /^(?:(?:no(?=[,.])|perd[oó]n|corrige|corr[ií]gelo|espera)[,.]? )*(?:no (?:fue|era|es) (?:un |una )?(?:gasto|ingreso|pr[eé]stamo|regalo|compra)[,.]? )?(?:(?:(?:sino|es|fue|era|eso (?:fue|era|es)|en realidad (?:fue|era|es)|c[aá]mbialo a|ponlo como|m[aá]rcalo como|reg[ií]stralo como)(?: que)? )(?:un |una )?(gasto|ingreso|pr[eé]stamo|prestado|le prest[eé]|me prest[oó]|me prestaron)|(?<=[,.] )(le prest[eé]|se l[oa]s? prest[eé]|me prest[oó]|me l[oa]s? prest[oó]))(?!\p{L})(.*)$/iu;

function cambiarTipo(texto: string, contexto: ContextoInterprete): LecturaDeclarar | null {
  const m = TIPO.exec(
    texto
      .replace(/[.!\s]+$/u, '')
      .replace(/\s+/gu, ' ')
      .trim(),
  );
  if (!m) return null;
  const que = plano(m[1] ?? m[2] ?? '');
  const resto = (m[3] ?? '').replace(/^[, ]+/u, '');
  let contraparte: string | null = null;
  if (resto !== '') {
    const t = tokenizar(resto);
    const l = new Lector(t);
    const env = new Entorno(contexto);
    const contraido = l.ver() === 'al' || l.ver() === 'del';
    const de = l.ver() === 'de' || l.ver() === 'del';
    l.palabra('a', 'al', 'de', 'del', 'para', 'con');
    const q = leerQuien(l, env, contraido);
    if (!q || !l.fin || que === 'gasto' || que === 'ingreso') return null;
    contraparte = q.contraparte;
    if (de && que === 'prestamo') return { accion: 'cambiar_tipo', tipo: 'prestamo_recibido', contraparte };
  }
  if (que === 'gasto' || que === 'ingreso') return { accion: 'cambiar_tipo', tipo: que, contraparte: null };
  return {
    accion: 'cambiar_tipo',
    tipo: que.startsWith('me ') ? 'prestamo_recibido' : 'prestamo_otorgado',
    contraparte,
  };
}

export function leerDeclarar(texto: string, contexto: ContextoInterprete): LecturaDeclarar | null {
  const limpio = texto.normalize('NFC').trim();
  if (limpio === '' || limpio.length > 300) return null;
  const persona = PERSONA.exec(limpio.replace(/[.!\s]+$/u, ''))?.[1]?.trim();
  if (persona && !/\d/.test(persona)) return { accion: 'persona_nueva', nombre: persona };
  return (
    cuanto(limpio, contexto) ??
    cambiarTipo(limpio, contexto) ??
    cuentaOTarjeta(limpio) ??
    (/[¿?]/.test(limpio) ? null : deuda(limpio, contexto))
  );
}
