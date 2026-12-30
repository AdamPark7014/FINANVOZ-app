/**
 * LECTURA TOLERANTE (docs/06-NLU.md §9.16): para cuando la gramática estricta no entendió y la nube no contestó. La
 * gente cuenta las cosas con detalles («oiga, le presté veinticinco mil a mi tío Rafa para su negocio, ya me debe»);
 * aquí se buscan las piezas que importan (una cifra, qué pasó, con quién, cuándo) y lo demás se deja pasar.
 *
 * Como no consume la frase completa puede equivocarse: quien la use SIEMPRE enseña lo entendido y pide confirmar, nunca
 * registra directo. Aun así calla (`null`) con dos cifras posibles, una pregunta, una negación o algo por hacer.
 */
import type { ContextoInterprete } from '../contexto';
import type { Categoria, Interpretacion, Movimiento, RefCuenta } from '../esquema';
import { buscarEnDiccionario, FAMILIA } from './diccionario';
import { Entorno } from './entorno';
import { leerFechaRegistro, MESES } from './fechas';
import { Lector } from './lector';
import { leerMonto } from './montos';
import { NOMBRES_DE_PILA } from './nombres';
import { cifrasEnDigitos } from './parafrasis';
import { leerQuien, RELACIONES, type Quien } from './personas';
import { tieneCifra } from './sin-nube';
import { SEP, sinSeparadores, tokenizar, type Tokens } from './tokens';

/** Ya pasó y lo hizo la persona, o le llegó a ella. Lo demás («Jorge pagó») no es un movimiento suyo. */
const PRESTO =
  /\b(?:l[ea]s? )?(?:preste|prestamos|he prestado|fie|adelante)\b|\bl[ea]s? (?:hice|di|hicimos|dimos) (?:un|el) prestamo\b|\bprestamo (?:de .+ )?(?:a|al|para) \S|\bprestados? a\b/;
const ME_PRESTO =
  /\brecibi un prestamo\b|\bme l[oa]s? presta\b|\bme (?:dio|hizo|dieron) (?:un|el) prestamo\b|\bme l[oa]s? (?:presto|prestaron)\b|\bme (?:presto|prestaron|fio|fiaron|adelanto)\b|\b(?:pedi|pedimos|consegui|dio|dieron|paso)\b.*\bprestad[oa]s?\b/;
const ME_REGRESO = /\b(?:me|nos) (?:l[oa]s? )?(?:regreso|devolvio|abono|regresaron|devolvieron|liquido)\b/;
const LE_REGRESE = /\bles? (?:regrese|devolvi|abone|liquide)\b/;
const ME_DEBIA =
  /\bme (?:debian?|deben?|quedo a deber|quedo debiendo|habia pedido)\b|\bles? (?:preste|habia prestado|fie|adelante|habia adelantado|habia fiado)\b/;
const LE_DEBIA =
  /\bles? (?:debia|debo|quede a deber)\b|\bme (?:presto|habia prestado|prestaron|adelanto|habia adelantado|fio)\b|\bqued(?:e|amos) a mano\b|\bpor el prestamo que\b|\bque le pedi\b|\bsalde (?:la|mi) deuda\b|\bliquide a\b|\bya l[ea]s? (?:regrese|devolvi)\b/;
const DOY =
  /\b(?:(?:s?e?l[ea]s? )?(?:di|mande|transferi|deposite|pase|envie|entregue|regale|solte)|l[ea]s? (?:puse|he puesto)|le hice (?:un deposito|una transferencia|un spei)|ayude|apoye)\b/;
const LLEGA =
  /\b(?:(?:me|nos) (?:l[oa]s? )?(?:pagaron|pago|deposito|depositaron|cayo|cayeron|llego|llegaron|dio|dieron|regalo|regalaron|transfirio|transfirieron|mando|mandaron|paso|pasaron|entro|entraron|reembolsaron|reembolso|reintegro|reintegraron)|(?:entro|entraron)\b|(?:bono|quincena|nomina|deposito|sueldo|aguinaldo)(?: \S+){0,4} (?:llego|cayo)|vendi|vendimos|gane|ganamos|cobre|cobramos|recibi|recibimos)\b/;
const GASTO =
  /\b(?:pague|pagamos|gaste|gastamos|compre|compramos|(?:me|nos) (?:cobro|cobraron|costo|costaron|salio|salieron|quito|quitaron)|costo|costaron|puse|pusimos|cargue|eche|echamos|pedi|pedimos|desayune|desayunamos|comi|comimos|cene|cenamos|almorce|recargue|invite|dispare|mi parte fue|fueron|fue|eran|tuve que pagar)\b/;
const SACO = /\b(?:saque|retire|sacamos|retiramos)\b/;
const MUEVO = /\b(?:pase|transferi|movi|mande|traspase|cambie|deposite|meti|guarde)\b/;
const PAGO_TARJETA = /\b(?:pague|pagamos|abone|abonamos|liquide|deposite|di|meti|puse|pago|abono)\b/;
/** Una promesa trae su propia fecha («me los paga el quince»): no es la del movimiento. */
const PROMESA =
  /\b(?:que |y )?(?:me|se|te) (?:l[oa]s? )?(?:pagan?|regresan?|devuelven?|devuelvo|pago el|va a|regresaba|pagaba)\b|\b(?:dice|dijo|quedo|quedamos|prometio|para el|para que)\b/;
const POR_HACER =
  /\b(?:voy a|vamos a|va a|van a|quiero|quisiera|queremos|tengo que|tenemos que|deberia|pienso|planeo|si|cuando|falta|faltan|recuerdame|avisame|cuanto|cuantos)\b|(?<!\b(?:la|en la) )\bmañana\b/;
const NEGADO =
  /\b(?:no|nunca|ni|casi|tampoco|jamas) (?:(?:me|le|les|se|te|nos|lo|la|los|las) )*(?:preste|presto|prestaron|di|dio|dieron|pague|pago|pagaron|gaste|gasto|compre|deposite|depositaron|regreso|regrese|saque|retire|mande|cobre|recibi|abone|transferi|cayo|llego)\b/;
const OTRO_LO_HIZO = /\b(?:gasto|compro|presto|saco|retiro)\b/;

/** Con qué o cuándo se pagó, no en qué. */
const NO_ES_COSA =
  /^(?:efectivo|cash|con|tarjeta|credito|debito|transferencia|spei|cuenta|ayer|hoy|antier|anoche|desde|del|para|por|mi|toda|todo|algo|eso|esto|casi|pesitos)$/;
/** Un verbo en pasado que la persona hizo o le llegó. */
const YA_PASO =
  /\b(?:pague|di|deposite|compre|gaste|preste|cobre|vendi|gane|(?:me|nos) (?:dio|dieron|pago|pagaron|presto|deposito|depositaron|cayo|llego|regreso|devolvio|toco))\b/;
/** Se repite («la renta son 4,500 el día primero») o se reparte («los demás me deben su parte»): es otra cosa. */
const SE_REPITE =
  /\b(?:cada (?:mes|semana|quincena|año|dia)|(?:al|por) mes|a la (?:semana|quincena)|al año|mensual(?:es)?|quincenales|semanales|todos los|todas las|el dia (?:primero|ultimo|\d{1,2})|son)\b/;
const SE_REPARTE =
  /\b(?:me deben|entre (?:todos|los|las|\d{1,2}|dos|tres|cuatro|cinco|seis)|cada quien|cada uno|su parte|sus partes|a mitades|mitad y mitad|dividimos|dividida?)\b/;

/** «2 viajes», «3 cervezas», «12 meses»: cuántos, no cuánto. */
const SE_CUENTA =
  /^(?:meses|msi|dias?|semanas?|quincenas?|años?|horas?|minutos?|veces|vez|personas?|litros?|kilos?|viajes?|cervezas?|refrescos?|tacos|tortas?|boletos?|piezas?|pasteles|cajas?|pares?|vestidos?|playeras?|amigos|cuates|hijos|niños|por ciento)$/;
const MONEDA = /^(?:pesos?|pesitos|varos?|baros?)$/;
/** Tras estas palabras la cifra es otra: lo que falta, el número de algo, la edad. */
const CIFRA_AJENA = /^(?:quedan?|debo|debe|deben|faltan?|ruta|numero|dia|linea|anden|piso|calle|sobran?)$/;

interface Cifra {
  monto: number;
  aproximado: boolean;
  desde: number;
  hasta: number;
  firme: boolean;
}

const lectorEn = (t: Tokens, i: number) => {
  const l = new Lector(t);
  l.volver(i);
  return l;
};

function cifras(t: Tokens, fechas: readonly boolean[]): Cifra[] {
  const salida: Cifra[] = [];
  for (let i = 0; i < t.t.length; i++) {
    if (fechas[i]) continue;
    const l = lectorEn(t, i);
    const m = leerMonto(l);
    if (!m || m.monto <= 0) continue;
    const hasta = l.pos;
    const tramo = t.t.slice(i, hasta);
    const sigue = t.t[hasta] ?? '';
    const antes = t.t[i - 1] ?? '';
    // «ciento ochenta y seis cincuenta»: un pedazo de una cifra que no se entendió completa.
    if (tieneCifra([antes]) && !fechas[i - 1] && (salida.at(-1)?.hasta ?? -1) !== i) return [];
    // «300 de los 500 que le presté»: los 500 son el total, no lo que se movió.
    if (/^l[oa]s$/.test(antes) && t.t[i - 2] === 'de' && sigue === 'que' && salida.length > 0) {
      i = hasta - 1;
      continue;
    }
    const firme = tramo.some((p) => MONEDA.test(p) || p.startsWith('$'));
    if ((!SE_CUENTA.test(sigue) || firme) && !CIFRA_AJENA.test(antes))
      salida.push({
        monto: m.monto,
        aproximado: m.aproximado || antes === 'unos' || antes === 'unas',
        desde: i,
        hasta,
        firme: firme || (sigue === 'en' && t.t[hasta + 1] === 'total'),
      });
    i = hasta - 1;
  }
  return salida;
}

/** La cifra del movimiento: la única, o la única dicha en pesos. */
function laCifra(todas: readonly Cifra[]): Cifra | null {
  if (todas.length === 1) return todas[0] ?? null;
  const firmes = todas.filter((c) => c.firme);
  return firmes.length === 1 ? (firmes[0] ?? null) : null;
}

const primero = (v: string, r: RegExp) => {
  const m = r.exec(v);
  return m ? m.index : Number.POSITIVE_INFINITY;
};

/** La primera persona dicha. `destino`: solo detrás de «a» (a quien se le dio). */
function laPersona(t: Tokens, env: Entorno, destino: boolean): Quien | null {
  for (let i = 0; i < t.t.length; i++) {
    const p = t.t[i] ?? '';
    const l = lectorEn(t, i);
    if (p === 'a' || p === 'al') {
      l.pos++;
      const q = leerQuien(l, env, p === 'al');
      if (q) return q;
      continue;
    }
    if (destino) continue;
    const q = leerQuien(l, env);
    if (!q) continue;
    const nombre = t.t[l.pos - 1] ?? '';
    const seguro =
      q.familiar ||
      NOMBRES_DE_PILA.has(nombre) ||
      env.esNombreConocido([nombre]) ||
      (l.pos - i > 1 && /^(?:mi|don|doña)$/.test(p)) ||
      (l.pos - i > 1 && /^(?:un|una|la|el)$/.test(p) && RELACIONES.has(t.t[i + 1] ?? '')) ||
      (i > 0 && /^\p{Lu}/u.test(t.c[i] ?? ''));
    if (seguro && !/^(?:me|le|se|ya|oye|oiga|pues|hoy)$/.test(p)) return q;
  }
  return null;
}

/** En qué: la primera palabra que el diccionario conoce, con su categoría. */
function laCosa(t: Tokens, c: Cifra): { texto: string; categoria?: Categoria } | null {
  const usables = t.t.map((p, i) => (i >= c.desde && i < c.hasta ? '' : p));
  const { cubiertas } = buscarEnDiccionario(usables);
  const i = cubiertas.indexOf(true);
  if (i < 0) return null;
  let j = i;
  while (cubiertas[j + 1]) j++;
  const [categoria, otra] = buscarEnDiccionario(usables.slice(i, j + 1)).categorias;
  return { texto: t.o.slice(i, j + 1).join(' '), ...(categoria && !otra ? { categoria } : {}) };
}

const registrar = (m: Movimiento): Interpretacion => ({ intencion: 'registrar', movimientos: [m] });

/** Lo que se entiende de una frase larga, para confirmar. `null` si no hay una lectura clara. */
export function lecturaTolerante(texto: string, contexto: ContextoInterprete): Interpretacion | null {
  // «…, nueve mil, ¿qué onda?», «…, ¿va?»: la coletilla no pregunta nada.
  const dicho = texto.replace(/[,.]\s*¿[^¿?]*\?\s*$/u, '');
  if (dicho.length > 300 || /[¿?]/.test(dicho)) return null;
  const limpio = cifrasEnDigitos(
    dicho
      .normalize('NFC')
      .replace(/\bpa['’]?(?= )/giu, 'para')
      // «Sí, el domingo…»: contesta que sí; «si» sin acento es una condición.
      .replace(/(^|\s)sí(?=[\s,.]|$)/giu, '$1')
      .replace(/\.\.\./g, ', ')
      // «hoy 12 de mayo», «el viernes 3 de mayo»: la fecha exacta manda.
      .replace(
        /(?:(?:hoy|ayer|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)),? )(?=(?:\d{1,2}|[a-zé]+) de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))/giu,
        'el ',
      )
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .replace(/\b(\d+) pesos con (\d{2})\b(?: centavos)?/g, '$1.$2 pesos')
    .replace(/\b(\d{1,3}) lucas?\b/g, '$1 mil');
  const t = sinSeparadores(tokenizar(limpio));
  if (t.t.length < 2 || t.t.includes(SEP)) return null;
  const env = new Entorno(contexto);
  // «la quincena pasada» es cuándo y «la cuenta de nómina» es dónde: ninguna es un sueldo.
  const v = t.t
    .join(' ')
    .replace(/\b(?:(?:la )?quincena pasada|cuenta de nomina|hasta (?:la )?quincena)\b/g, 'x');
  if (NEGADO.test(v) || SE_REPARTE.test(v)) return null;
  if (SE_REPITE.test(v) && !/\b(?:meses|msi)\b/.test(v) && !YA_PASO.test(v)) return null;

  const promesa = primero(v, PROMESA);
  const posicion = (i: number) => t.t.slice(0, i).join(' ').length;
  let fecha: string | undefined;
  const fechas = t.t.map(() => false);
  for (let i = 0; i < t.t.length; i++) {
    const l = lectorEn(t, i);
    // «19 de diciembre» cuando aún no llega diciembre: el del año pasado.
    const mes = t.t[i + 1] === 'de' ? MESES[t.t[i + 2] ?? ''] : undefined;
    const dia = /^\d{1,2}$/.test(t.t[i] ?? '') ? Number(t.t[i]) : 0;
    if (mes !== undefined && dia >= 1 && dia <= 28) {
      for (let k = i; k < i + 3; k++) fechas[k] = true;
      const anio = Number(env.hoy.slice(0, 4));
      const en = (a: number) => `${a}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      if (posicion(i) < promesa) fecha = en(anio) <= env.hoy ? en(anio) : en(anio - 1);
      i += 2;
      continue;
    }
    const f = leerFechaRegistro(l, env.hoy);
    if (f === null) continue;
    for (let k = i; k < l.pos; k++) fechas[k] = true;
    if (posicion(i) < promesa) fecha ??= f;
    i = l.pos - 1;
  }
  const cifra = laCifra(cifras(t, fechas));
  if (!cifra) return null;
  // «le presté 800 y ya me los devolvió»: son dos movimientos.
  if (/\bpreste\b.*\bya me l[oa]s? (?:devolvio|regreso|pago|devolvieron|pagaron)\b/.test(v)) return null;

  const en = {
    presto: primero(v, PRESTO),
    mePresto: primero(v, ME_PRESTO),
    meRegreso: primero(v, ME_REGRESO),
    leRegrese: primero(v, LE_REGRESE),
    doy: primero(v, DOY),
    llega: primero(v, LLEGA),
    gasto: primero(v, GASTO),
    saco: primero(v, SACO),
  };
  const inicio = Math.min(...Object.values(en));
  // Algo por hacer, o que hizo otra persona, antes del verbo: no es un movimiento ya hecho.
  if (primero(v, POR_HACER) < inicio) return null;
  if (primero(v, OTRO_LO_HIZO) < inicio && !/\bme presto\b/.test(v)) return null;

  let metodo: RefCuenta | undefined;
  for (let i = 0; i < t.t.length && !metodo; i++) metodo = env.metodo(lectorEn(t, i)) ?? undefined;
  const comunes = {
    monto: cifra.monto,
    fecha: fecha ?? env.hoy,
    ...(cifra.aproximado ? { aproximado: true as const } : {}),
  };
  const deBanco = metodo && metodo.tipo !== 'credito' && metodo.tipo !== 'tarjeta' ? metodo : undefined;

  // Tanda; «le mandé 500 a mi mamá para que pagara la tanda» no lo es.
  if (/\btanda\b/.test(v.replace(/\bpara que .*/, ''))) {
    if (
      /\b(?:cobre|cobrar|cobro|(?:me|nos) (?:toco|tocaron|cayo|cayeron|llego|llegaron|dieron|depositaron|pagaron|entregaron)|recibi)\b/.test(
        v,
      ) &&
      !/\bme toco (?:dar|poner|pagar)\b|\ble toca\b/.test(v)
    )
      return registrar({ tipo: 'cobro_tanda', ...comunes, ...(deBanco ? { destino: deBanco } : {}) });
    if (/\b(?:di|pague|puse|aporte|entregue|deposite|meti|deje|abone|coopere|eche|dar|poner|pagar)\b/.test(v))
      return registrar({ tipo: 'aportacion_tanda', ...comunes, ...(deBanco ? { origen: deBanco } : {}) });
    return null;
  }

  // Cajero
  if (en.saco === inicio && en.saco < Number.POSITIVE_INFINITY) {
    if (!/\b(?:cajero|efectivo|banco|oxxo|cuenta|debito|sucursal|retire|retiramos)\b/.test(v)) return null;
    return registrar({
      tipo: 'retiro_efectivo',
      ...comunes,
      origen: { tipo: 'debito' },
      destino: { tipo: 'efectivo' },
    });
  }

  // Las cuentas propias que se nombran, con la palabra que las lleva («con la Nu», «a BBVA»).
  const cuentas: { ref: RefCuenta; conector: string }[] = [];
  const deCuenta = t.t.map(() => false);
  for (let i = 0; i < t.t.length; i++) {
    if (!/^(?:a|al|de|del|desde|con|en|la|mi)$/.test(t.t[i] ?? '')) continue;
    const l = lectorEn(t, i);
    const conector = /^(?:la|mi)$/.test(t.t[i] ?? '') ? '' : (t.t[l.pos++] ?? '');
    const ref = env.alias(l);
    if (!ref || ref.tipo === 'efectivo') continue;
    for (let k = i; k < l.pos; k++) deCuenta[k] = true;
    cuentas.push({ ref, conector });
    i = l.pos - 1;
  }

  const cosa = laCosa({ ...t, t: t.t.map((p, i) => (deCuenta[i] ? '' : p)) }, cifra);

  // A meses
  const meses = /\b(\d{1,2}) (?:meses|msi)\b/.exec(v);
  if (
    meses &&
    en.gasto < Number.POSITIVE_INFINITY &&
    /\b(?:compre|compramos|saque|pague|cobro|cobraron)\b/.test(v)
  ) {
    const n = Number(meses[1]);
    const credito = cuentas.find((c) => c.ref.tipo === 'credito')?.ref;
    const que = /\b(?:compre|compramos|saque|pague) (?:(?:un|una|unos|unas|el|la) )?([a-zñ]+)/.exec(v)?.[1];
    // «3 pagos de 299», «499 al mes»: la compra es la suma de todos.
    const porMes = /\b(?:al mes|mensual(?:es)?|cada mes|pagos? de)\b/.test(v) && !/\ben total\b/.test(v);
    if (n >= 2 && n <= 48)
      return registrar({
        tipo: 'compra_msi',
        ...comunes,
        monto: porMes ? cifra.monto * n : cifra.monto,
        descripcion: cosa?.texto ?? que ?? 'Compra a meses',
        ...(cosa?.categoria ? { categoria: cosa.categoria } : {}),
        origen: credito ?? { tipo: 'credito' },
        msi: { meses: n },
      });
  }

  const tarjeta = cuentas.find((c) => c.ref.tipo === 'credito' && !/^(?:con|en|desde)$/.test(c.conector));
  const generica =
    !tarjeta &&
    /\b(?:pague|abone|liquide|pagamos)\b.*?(?<!con )\b(?:la|mi) tarjeta\b/.test(v) &&
    !/\bcon (?:la |mi )?tarjeta\b/.test(v);
  if (generica)
    return registrar({
      tipo: 'pago_tarjeta',
      ...comunes,
      origen: deBanco ?? { tipo: 'desconocido' },
      destino: { tipo: 'credito' },
    });
  if (tarjeta && PAGO_TARJETA.test(v) && !cosa && !/\bme (?:pag|cay|deposit)/.test(v)) {
    const origen = cuentas.find((c) => c.ref.tipo !== 'credito')?.ref ?? deBanco;
    return registrar({
      tipo: 'pago_tarjeta',
      ...comunes,
      origen: origen ?? { tipo: 'desconocido' },
      destino: tarjeta.ref,
    });
  }

  const propias = cuentas.filter((c) => c.ref.tipo !== 'credito');
  if (MUEVO.test(v) && propias.length > 0) {
    const sale = propias.find((c) => /^(?:de|del|desde)$/.test(c.conector))?.ref;
    const entra = propias.find((c) => /^(?:a|al|en)$/.test(c.conector))?.ref;
    const origen = sale ?? (/\befectivo\b/.test(v) ? { tipo: 'efectivo' as const } : undefined);
    if (origen && entra && origen.alias !== entra.alias)
      return registrar({ tipo: 'transferencia', ...comunes, origen, destino: entra });
  }

  // Entre personas
  const conPersona = (tipo: Movimiento['tipo'], sale: boolean): Interpretacion | null => {
    const q = laPersona(t, env, sale);
    if (!q) return null;
    return registrar({
      tipo,
      ...comunes,
      contraparte: q.contraparte,
      ...(deBanco ? (sale ? { origen: deBanco } : { destino: deBanco }) : {}),
    });
  };
  const prestado = /\bprestad[oa]s?\b|\bde prestamo\b/.test(v);
  // «bueno, se los presté»: la corrección manda.
  if (/\bse l[oa]s? preste\b/.test(v)) return conPersona('prestamo_otorgado', true);
  // «le puse 500 a mi hermana, le presté»: lo dice después, y sigue siendo un préstamo.
  if (Math.min(en.doy, en.gasto) === inicio && !cosa && /\bl[ea]s? (?:he prestado|preste)\b/.test(v))
    return conPersona('prestamo_otorgado', true);
  if (en.presto === inicio && en.presto < Number.POSITIVE_INFINITY)
    return conPersona('prestamo_otorgado', true);
  if (en.leRegrese === inicio && en.leRegrese < Number.POSITIVE_INFINITY)
    return conPersona('pago_prestamo', true);
  if (en.meRegreso === inicio && en.meRegreso < Number.POSITIVE_INFINITY)
    return conPersona('cobro_prestamo', false);
  if (en.mePresto === inicio && en.mePresto < Number.POSITIVE_INFINITY)
    return conPersona('prestamo_recibido', false);
  if (en.llega === inicio && en.llega < Number.POSITIVE_INFINITY) {
    if (ME_DEBIA.test(v) || /\b(?:la deuda|del prestamo)\b/.test(v))
      return conPersona('cobro_prestamo', false);
    if (prestado) return conPersona('prestamo_recibido', false);
    // «Sergio me pagó 500» a secas: ¿lo que te debía o un ingreso? Se pregunta (reparación).
    if (/\b(?:me|nos) pago\b/.test(v) && !/\b(?:por|de|del|trabajo|vendi|renta|quincena|sueldo)\b/.test(v))
      return null;
    const categoria: Categoria | undefined =
      /\b(?:quincena|nomina|sueldo|salario|aguinaldo|bono|raya)\b/.test(v)
        ? 'sueldo'
        : /\bvend(?:i|imos)\b/.test(v)
          ? 'ventas'
          : /\breembols/.test(v)
            ? 'reembolso'
            : /\b(?:regalo|regalaron|cumple|cumpleaños)\b/.test(v)
              ? 'regalo_recibido'
              : /\b(?:trabajo|chamba|propinas?|comision(?:es)?|obra|diseño|reparacion|clases?|jale|honorarios)\b/.test(
                    v,
                  )
                ? 'honorarios'
                : undefined;
    return registrar({
      tipo: 'ingreso',
      ...comunes,
      ...(categoria ? { categoria } : {}),
      ...(deBanco ? { destino: deBanco } : {}),
    });
  }
  if (en.doy === inicio && en.doy < Number.POSITIVE_INFINITY) {
    if (LE_DEBIA.test(v)) return conPersona('pago_prestamo', true);
    if (prestado || /\bme l[oa]s? (?:paga|regresa|devuelve|va a (?:pagar|regresar))\b/.test(v))
      return conPersona('prestamo_otorgado', true);
    const q = laPersona(t, env, true);
    if (q)
      return registrar({
        tipo: 'gasto',
        ...comunes,
        ...(/\bregale\b|\bcumple/.test(v)
          ? { categoria: 'regalos' as const }
          : q.familiar
            ? { categoria: 'apoyo_familiar' as const }
            : {}),
        contraparte: q.contraparte,
        origen: metodo ?? { tipo: 'desconocido' },
      });
    if (/\bregale\b/.test(v))
      return registrar({ tipo: 'gasto', ...comunes, categoria: 'regalos', origen: { tipo: 'desconocido' } });
  }
  if (/\bme debian?\b/.test(v) && /\bya me l[oa]s?\b/.test(v)) return conPersona('cobro_prestamo', false);
  // Un ingreso contado sin verbo de llegada («las propinas fueron 850»).
  if (
    /\b(?:propinas|quincena|nomina|aguinaldo|premio|bono)\b/.test(v) &&
    !/\b(?:pague|gaste|compre|deje|di)\b/.test(v)
  )
    return registrar({
      tipo: 'ingreso',
      ...comunes,
      ...(/\bpropinas\b/.test(v)
        ? { categoria: 'honorarios' as const }
        : /\bpremio\b/.test(v)
          ? {}
          : { categoria: 'sueldo' as const }),
    });

  // Gastos: con un verbo de gasto, o con una cosa que el diccionario conoce.
  if (en.gasto === Number.POSITIVE_INFINITY && !cosa) return null;
  if (LE_DEBIA.test(v) && /\bpague\b/.test(v)) return conPersona('pago_prestamo', true);
  const pagado = /\b(?:les? )?(?:pague|tuve que pagar) /.test(v) ? laPersona(t, env, true) : null;
  // «le pagué a Chuy 500» a secas: ¿una deuda o un servicio? Se pregunta.
  if (pagado && !cosa && !pagado.oficio && !/\bpor\b/.test(v)) return null;
  if (!cosa && !pagado && !/\b(?:pague|gaste|compre|pagamos|gastamos|compramos|cobr|cost)/.test(v))
    return null;
  const que =
    /\b(?:pague|compre|gaste|pagamos|compramos|gastamos)\b(?: (?:como|toda|todo|en|de|por|el|la|los|las|un|una|unos|unas|\$?\d[\d.,]*|pesos|varos))* ([a-zñ]{3,})/.exec(
      v,
    )?.[1];
  const descripcion = cosa?.texto ?? (pagado ? undefined : que);
  return registrar({
    tipo: 'gasto',
    ...comunes,
    ...(descripcion && !FAMILIA.has(descripcion) && !NO_ES_COSA.test(descripcion) ? { descripcion } : {}),
    ...(cosa?.categoria ? { categoria: cosa.categoria } : {}),
    ...(pagado ? { contraparte: pagado.contraparte } : {}),
    origen: metodo ?? { tipo: 'desconocido' },
  });
}
