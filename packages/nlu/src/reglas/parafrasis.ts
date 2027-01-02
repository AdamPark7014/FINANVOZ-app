/**
 * PARÁFRASIS del nivel 0 (docs/06-NLU.md §9.12): cómo lo dice la gente → la forma que la gramática ya entiende. No
 * interpreta nada: reescribe la frase y la gramática estricta decide, con la frase completa o `null`. Solo entran
 * equivalencias que no cambian el sentido; una duda se deja fuera y la frase sigue su camino (nube o pregunta).
 *
 * Se prueba únicamente cuando la frase tal cual no se entendió (`interpretarReglas`), así que nunca cambia una lectura
 * que ya era buena.
 */
import type { Interpretacion } from '../esquema';
import { Lector } from './lector';
import { leerMonto } from './montos';
import { sinAcentosConEnie } from './tokens';

export interface Parafrasis {
  readonly texto: string;
  /** Lo único que puede salir de esta reescritura («le aboné 500 a la tele» no es un pago de tarjeta). */
  readonly solo?: (i: Interpretacion) => boolean;
  /** Solo vale si lo último entendido fue un registro: «mejor 100» tras una consulta no corrige nada. */
  readonly trasRegistro?: true;
}

const MAX_CANDIDATAS = 12;

/** Minúsculas y sin acentos, letra por letra: conserva las posiciones para recortar el texto original. */
const plano = (s: string) =>
  Array.from(s, (c) => {
    const n = c
      .normalize('NFD')
      .replace(/\p{Mn}/gu, '')
      .toLowerCase();
    return n.length === c.length ? n : c;
  }).join('');

/** Muletillas y cortesía: no dicen nada del dinero. */
const INICIO =
  /^(?:oye|hey|hola|mira|dale|ok|okey|okay|bueno|a ver|fijate(?: que)?|por favor|porfa(?:vor)?|este|pues|sabes que|disculpa|perdon)(?:[, ]+)(?=\S)/;
const ANTES =
  /^(?:(?:me )?(?:puedes|podrias) decir(?:me)? |dime |quiero saber |quisiera saber |me dices )(?=\S)/;
const FINAL = /[, ]+(?:por favor|porfa(?:vor)?|gracias)$/;
/** «ayer en la noche» es ayer; la hora no se guarda. «Hoy» a secas ya es la fecha de siempre. */
/** «en la mañana desayuno 90», «hace rato tacos 80»: es hoy, y hoy es la fecha de siempre. */
const HOY_SIN_DECIRLO =
  /^(?:(?:en|por) la (?:manana|tarde)|esta (?:manana|tarde)|hace (?:un )?(?:rato|ratito|momento)|ahorita|orita|hoy temprano|al mediodia)(?:[, ]+)(?=\S)/;
const PARTE_DEL_DIA =
  /(^|\s)(ayer|hoy|antier|(?:el )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)) (?:en|por) la (?:manana|tarde|noche)(?=[, ]|$)/;

function recortar(texto: string): string {
  let s = texto.normalize('NFC').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) {
    const p = plano(s);
    const inicio = INICIO.exec(p) ?? ANTES.exec(p) ?? HOY_SIN_DECIRLO.exec(p);
    if (inicio) {
      s = s.slice(inicio[0].length);
      continue;
    }
    const final = FINAL.exec(p.replace(/[?!.]+$/, ''));
    if (final && final.index > 0) {
      s = s.slice(0, final.index);
      continue;
    }
    break;
  }
  const dia = PARTE_DEL_DIA.exec(plano(s));
  if (dia) {
    const corte = dia.index + (dia[1] ?? '').length + (dia[2] ?? '').length;
    s = s.slice(0, corte) + s.slice(dia.index + dia[0].length);
  }
  return s;
}

const NUMERO =
  /^(?:un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci[a-z]+|veint[a-z]+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|quinient[oa]s|[a-z]+cient[oa]s|setecient[oa]s|novecient[oa]s|mil)$/;

/**
 * «mil quinientos» → «1500», «ciento cincuenta pesos» → «150 pesos»: así las paráfrasis solo buscan cifras con números.
 * Una cifra dudosa («dos cincuenta») no la lee `leerMonto` y se queda como estaba.
 */
export function cifrasEnDigitos(texto: string): string {
  const crudas = texto.split(' ');
  const t = crudas.map((p) => sinAcentosConEnie(p).replace(/[,.;:?!]+$/, ''));
  const salida: string[] = [];
  for (let i = 0; i < t.length;) {
    let n = 0;
    // «2 mil»: la cifra ya empezó con números.
    if (/\d$/.test(t[i - 1] ?? '') && t[i] === 'mil') {
      salida.push(crudas[i] ?? '');
      i++;
      continue;
    }
    while (NUMERO.test(t[i + n] ?? '') || (n > 0 && t[i + n] === 'y' && NUMERO.test(t[i + n + 1] ?? ''))) {
      n++;
      // Una coma cierra la cifra.
      if (/[,.;:?!]$/.test(crudas[i + n - 1] ?? '')) break;
    }
    const tramo = t.slice(i, i + n);
    const l = new Lector({ t: tramo, o: tramo, c: tramo });
    const m = n > 0 && tramo.join(' ') !== 'un' ? leerMonto(l) : null;
    if (m && l.fin && !m.aproximado && m.monto % 100 === 0) {
      const signos = /[,.;:?!]*$/.exec(crudas[i + n - 1] ?? '')?.[0] ?? '';
      salida.push(`${m.monto / 100}${signos}`);
      i += n;
    } else {
      salida.push(...crudas.slice(i, i + Math.max(n, 1)));
      i += Math.max(n, 1);
    }
  }
  return salida.join(' ');
}

/** Lo que uno hizo, en infinitivo → como se cuenta («tuve que sacar» → «saqué»). */
const PASADO: Readonly<Record<string, string>> = {
  pagar: 'pagué',
  gastar: 'gasté',
  comprar: 'compré',
  dar: 'di',
  prestar: 'presté',
  sacar: 'saqué',
  retirar: 'retiré',
  pasar: 'pasé',
  transferir: 'transferí',
  mandar: 'mandé',
  enviar: 'envié',
  depositar: 'deposité',
  abonar: 'aboné',
  liquidar: 'liquidé',
  regresar: 'regresé',
  devolver: 'devolví',
  poner: 'puse',
  meter: 'metí',
  echar: 'eché',
  cobrar: 'cobré',
  vender: 'vendí',
  recibir: 'recibí',
  recargar: 'recargué',
  regalar: 'regalé',
  pedir: 'pedí',
  invertir: 'invertí',
  aportar: 'aporté',
};
/** «he pagado», «hemos gastado» */
const PARTICIPIO: Readonly<Record<string, string>> = {
  pagado: 'pagué',
  gastado: 'gasté',
  comprado: 'compré',
  dado: 'di',
  prestado: 'presté',
  sacado: 'saqué',
  retirado: 'retiré',
  abonado: 'aboné',
  mandado: 'mandé',
  puesto: 'puse',
};
const YA_LO_HICE = new RegExp(
  `^(.*?\\b)?(?:(me|le|les) )?(?:acabo de|acabamos de|tuve que|tuvimos que|me toco|nos toco|termine por|fui a|fuimos a|alcance a|volvi a) (${Object.keys(PASADO).join('|')})(me|le|les|nos)?(?= |$)`,
);
const YA_LO_HE = new RegExp(
  `^(.*?\\b)?(?:(me|le|les) )?(?:he|hemos) (${Object.keys(PARTICIPIO).join('|')})(?= |$)`,
);
/** «acabo de prestarle 500 a Ana» → «le presté 500 a Ana». `null` si no hay nada que cambiar o si es una pregunta. */
function enPasado(texto: string, vista: string): string | null {
  if (/^¿|\b(?:cuanto|que tanto|no|nunca|casi)\b/.test(vista)) return null;
  const m = YA_LO_HICE.exec(vista) ?? YA_LO_HE.exec(vista);
  if (!m) return null;
  const verbo = PASADO[m[3] ?? ''] ?? PARTICIPIO[m[3] ?? ''];
  if (!verbo) return null;
  const pronombre = m[2] ?? (m[4] === 'nos' ? 'me' : m[4]);
  const antes = texto.slice(0, (m[1] ?? '').length);
  return `${antes}${pronombre ? `${pronombre} ` : ''}${verbo}${texto.slice(m[0].length)}`;
}

/** Una cifra con números o de una palabra («mil», «quinientos»); la gramática la vuelve a leer completa. */
const C =
  '((?:como )?\\$?(?:\\d(?:[\\d.,]*\\d)?(?: mil(?: \\d{3})?)?|(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) mil|mil|cien|quinientos|setecientos|novecientos|[a-z]+cientos)(?: pesos| varos)?)';
/** Fecha opcional al inicio. */
const F =
  '((?:hoy|ayer|antier|anteayer|anoche|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: pasado)?|hace \\S+ dias),? )?';
const DIA = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?';
const PAGAN = '(?:me paguen|me pagan|cobre|cobro|me depositen|me depositan|me caiga la quincena)';

const esTarjeta = (i: Interpretacion) =>
  i.intencion === 'registrar' && i.movimientos.every((m) => m.tipo === 'pago_tarjeta');
const es =
  (...intenciones: readonly Interpretacion['intencion'][]) =>
  (i: Interpretacion) =>
    intenciones.includes(i.intencion);

const tipo =
  (...tipos: readonly string[]) =>
  (i: Interpretacion) =>
    i.intencion === 'registrar' && i.movimientos.every((m) => tipos.includes(m.tipo));
/** Solo si se supo en qué se fue: «le metí 500 a la gasolina» sí, «le metí 500 a mi ahorro» no. */
const gastoConocido = (i: Interpretacion) =>
  i.intencion === 'registrar' &&
  i.movimientos.every((m) => m.tipo === 'gasto' && m.categoria !== undefined && m.contraparte === undefined);
const AL_CONTADO = '(con .+?|en efectivo|por transferencia)';
const TANDA = '(?:la|mi) tanda';

type Regla = readonly [
  patron: string,
  forma: string,
  solo?: (i: Interpretacion) => boolean,
  trasRegistro?: true,
];

/** `$1`, `$2`… son lo dicho por la persona, con sus mayúsculas y acentos. */
const REGLAS: readonly Regla[] = [
  // Registrar -------------------------------------------------------------------------------------------------------
  // «anota que pagué…», «apunta que gasté…»
  ['(?:anota|apunta|registra|agrega|pon|anotame|apuntame|registrame|agregame) que (.+)', '$1'],
  // «apúntame 85 pesos de un café», «agrega 50 de propina», «gasto de 75 en papitas»
  [
    `(?:anota|apunta|registra|agrega|pon|mete|anotame|apuntame|registrame|agregame|ponme|(?:agrega|registra|anota|pon) (?:un|otro|el) gasto(?: de)?|(?:un )?gasto de) ${C} ((?:de|en|por|para) .+)`,
    'gasté $1 $2',
  ],
  [`${F}(?:ya |acabo de |acabamos de )?(?:pagar|gastar|gastarme) (.+)`, '$1gasté $2'],
  [`${F}(?:acabo|acabamos) de comprar(?:me|nos)? (.+)`, '$1compré $2'],
  [`${F}(?:compramos|nos compramos) (.+)`, '$1compré $2'],
  [`${F}(?:gastamos|nos gastamos) (.+)`, '$1gasté $2'],
  [`${F}(?:pagamos) (.+)`, '$1pagué $2'],
  [`${F}ya (pague|compre|gaste) (.+)`, '$1$2 $3'],
  [
    `${F}(?:se me fueron|se me fue|me gaste|le meti|le eche|le puse|me avente|tuve que pagar|me cobraron|me quitaron) ${C} (?!de mas)((?:de|del|en|por) .+)`,
    '$1gasté $2 $3',
    es('registrar'),
  ],
  // «en la farmacia se me fueron 145», «en el súper gasté 300»
  [
    `${F}en (?!total)(.+?),? (?:se me fueron|se me fue|me gaste|gaste|pague|me cobraron) ${C}( (?:con|en) .+)?`,
    '$1gasté $3 en $2$4',
  ],
  // «la comida me costó 160», «los boletos nos salieron en 400»
  [
    `${F}(?!no |eso |esto |ese |esta |cuanto |que |si )(.+?) (?:me|nos) (?:costo|costaron|salio en|salieron en) ${C}( (?:con|en) .+)?`,
    '$1gasté $3 en $2$4',
    es('registrar'),
  ],
  // «gasté con la Nu 80 en tacos»: la forma de pago al final.
  [`${F}(gaste|pague|compre) ${AL_CONTADO},? ${C} ((?:de|del|en|por) .+)`, '$1$2 $4 $5 $3', es('registrar')],
  [`${F}me cobro ${C} el (.+)`, '$1le pagué $2 al $3', tipo('gasto')],
  [`${F}me cobro ${C} la (.+)`, '$1le pagué $2 a la $3', tipo('gasto')],
  [`${F}(el|la) (.+) me cobro ${C}`, '$1le pagué $4 a $2 $3', tipo('gasto')],
  [`${F}(?:deje|di) ${C} de propina`, '$1gasté $2 de propina'],
  [
    `${F}(?:recargue|le (?:recargue|puse|meti|eche)) ${C} (?:de saldo |de recarga )?(?:a|al|a mi) (?:cel|celular|telefono)`,
    '$1gasté $2 en recarga del celular',
  ],
  [
    `${F}(?:di|puse|coopere con) ${C} (?:para|en) la (cooperacion|coperacha|kermes|rifa|vaca)`,
    '$1gasté $2 en la $3',
  ],
  [
    `${F}(?:le (?:meti|puse|eche|inverti)|inverti|solte|meti|puse|di|desembolse) ${C} (?:a|al|en|para|por) (.+)`,
    '$1gasté $2 en $3',
    gastoConocido,
  ],
  [`${F}fueron ${C} ((?:de|en|por) .+)`, '$1gasté $2 $3', es('registrar')],
  [
    `${F}(?:invite|invitamos|dispare) (.+?),? (?:y )?(?:fueron|eran|gaste|pague) ${C}`,
    '$1gasté $3 en $2',
    es('registrar'),
  ],
  [`${F}le compre (.+?) (a .+?) (?:de|en|por) ${C}`, '$1compré $2 par$3 de $4', es('registrar')],
  ...[
    ['cenar', 'la cena'],
    ['comer', 'la comida'],
    ['desayunar', 'el desayuno'],
  ].map(([verbo, comida]): Regla => [
    `${F}(?:sali|salimos|fui|fuimos) a ${verbo} y (?:gaste|pague|gastamos|pagamos|fueron) ${C}( (?:con|en) .+)?`,
    `$1gasté $2 en ${comida}$3`,
  ]),
  // «fui al cine y gasté 180»
  [
    `${F}(?:fui|fuimos) al (?!cajero|banco)(.+?) y (?:gaste|pague|me gaste|gastamos|pagamos|fueron|(?:me|nos) (?:cobro|cobraron|salio en)) ${C}( (?:con|en) .+)?`,
    '$1gasté $3 en el $2$4',
  ],
  [
    `${F}(?:fui|fuimos) a (la|los|las) (.+?) y (?:gaste|pague|me gaste|gastamos|pagamos|fueron|(?:me|nos) (?:cobro|cobraron|salio en)) ${C}( (?:con|en) .+)?`,
    '$1gasté $4 en $2 $3$5',
  ],
  [`${F}cene (?!\\d )${C}( (?:con|en) .+)?`, '$1gasté $2 en la cena$3'],
  [`${F}desayune (?!\\d )${C}( (?:con|en) .+)?`, '$1gasté $2 en el desayuno$3'],
  [`${F}(?:comi|almorce) (?!\\d )${C}( (?:con|en) .+)?`, '$1gasté $2 en la comida$3'],
  [`${F}(?:eche|cargue|puse) (gas|gasolina),? (?:fueron )?${C}( .+)?`, '$1$2, $3$4'],
  [`${F}(?:agarre|pedi) (.+?) (?:en|de|por) ${C}( (?:con|en) .+)?`, '$1compré $2 de $3$4'],
  [`${F}(?:tome|pedi|agarre) (?:un |una )?(uber|didi|taxi) (?:de|por) ${C}( .+)?`, '$1$2 $3$4'],
  // «tacos 80 con mi tarjeta de débito»
  [`(.+) con mi (tarjeta(?: de (?:debito|credito))?)`, '$1 con $2', es('registrar')],
  // «eché 500 de gasolina», «le puse 300 al coche», «llené el tanque con 900», «tanque lleno, 900»
  [
    `${F}(?:le )?(?:eche|puse|cargue|meti) ${C} de (?:gasolina|magna|premium|diesel)( (?:con|en) .+)?`,
    '$1gasté $2 en gasolina$3',
  ],
  [
    `${F}le (?:eche|puse|cargue) ${C} (?:al|a mi|a la|a el) (?:coche|carro|auto|tanque|camioneta|moto)( (?:con|en) .+)?`,
    '$1gasté $2 en gasolina$3',
  ],
  [
    `${F}(?:llene|llenamos|le llene) el tanque,? (?:con |de |por |y )?(?:fueron |son )?${C}( (?:con|en) .+)?`,
    '$1gasté $2 en gasolina$3',
  ],
  [`${F}tanque lleno,? (?:fueron |son |de |por )?${C}( (?:con|en) .+)?`, '$1gasté $2 en gasolina$3'],
  // «recargué 50 de saldo», «le puse 100 de tiempo aire al cel»
  [
    `${F}(?:le )?(?:recargue|puse|meti|eche|compre) ${C} de (?:saldo|recarga|tiempo aire)(?: (?:a|al|a mi|para|para el|para mi) (?:cel|celular|telefono))?`,
    '$1gasté $2 en recarga del celular',
  ],

  // Entre personas --------------------------------------------------------------------------------------------------
  [
    '(?:anota|apunta|registra|agrega|pon|mete|anotame|apuntame|registrame|agregame) (?:un |el )?(prestamo .+)',
    '$1',
  ],
  [
    `${F}(.+?) me debian? ${C} y (?:ya )?(?:me los|me lo) (?:pago|regreso|devolvio|dio|deposito|transfirio|liquido)( .+)?`,
    '$1$2 me regresó $3$4',
    tipo('cobro_prestamo'),
  ],
  [
    `${F}le debia ${C} a (.+?) y (?:ya )?(?:se los|se lo) (?:pague|regrese|devolvi|di|deposite|transferi|liquide)( .+)?`,
    '$1le regresé $2 a $3$4',
    tipo('pago_prestamo'),
  ],

  // Cajero, cuentas, tandas y meses ----------------------------------------------------------------------------------
  [
    `${F}(?:saque|retire) (?:(?:dinero|efectivo|lana|feria) )?(?:del|en el|de un) (?:cajero|banco)(?: automatico)?,? (?:fueron )?${C}`,
    '$1saqué $2 del cajero',
  ],
  [
    `${F}(?:saque|retire) ${C}(?: en efectivo| de efectivo| de mi cuenta| de la cuenta| al cajero| al banco| en el banco| de un cajero| (?:de|con) (?:la|mi) (?:tarjeta )?(?:de )?debito)`,
    '$1saqué $2 del cajero',
  ],
  [`${F}(?:saque|retire) (?:dinero|efectivo),? (?:fueron )?${C}`, '$1saqué $2 del cajero'],
  [
    `${F}(?:hice )?(?:un )?retiro (?:de|por) ${C}(?: (?:del|en el) (?:cajero|banco)| en efectivo)?`,
    '$1saqué $2 del cajero',
  ],
  [`${F}(?:hice )?(?:un )?retiro (?:de|por) ${C} (de .+)`, '$1saqué $2 $3', tipo('retiro_efectivo')],
  [
    `${F}(?:me )?(?:pase|transferi|movi|mande|envie|traspase|cambie) (?:dinero )?de (.+?) a (.+?),? ${C}`,
    '$1pasé $4 de $2 a $3',
    tipo('transferencia'),
  ],
  [
    `${F}(?:me )?(?:pase|transferi|movi|mande|envie|traspase|cambie|deposite) ${C} (?:de|desde) (.+?) (?:a|para|hacia) (.+)`,
    '$1pasé $2 de $3 a $4',
    tipo('transferencia'),
  ],
  [
    `${F}(?:me |le )?(?:pase|transferi|movi|mande|envie|traspase|cambie|deposite|meti|puse) ${C} (?:a|en) (.+) desde (.+)`,
    '$1pasé $2 de $4 a $3',
    tipo('transferencia'),
  ],
  [
    `${F}(?:me |le )?(?:pase|transferi|movi|mande|envie|traspase|cambie|deposite|meti|puse) ${C} (?:a|en) (.+?) de (.+)`,
    '$1pasé $2 de $4 a $3',
    tipo('transferencia'),
  ],
  [
    `${F}(?:hice )?(?:una? )?(?:transferencia|traspaso)(?: (?:de|por) ${C})? de (.+?) a (.+?)(?:,? (?:de|por|fueron)? ?${C})?`,
    '$1pasé $2$5 de $3 a $4',
    tipo('transferencia'),
  ],
  [
    `${F}(?:meti|puse|abone|guarde) (?:${C} )?en efectivo (?:a|en) (.+)`,
    '$1deposité $2 en efectivo a $3',
    tipo('transferencia'),
  ],
  [
    `${F}(?:le )?(?:di|puse|meti|abone|aporte|entregue|deposite|coopere con|pague) ${C} (?:de|a|para|en) ${TANDA}`,
    '$1di $2 de la tanda',
    tipo('aportacion_tanda'),
  ],
  [
    `${F}(?:ya )?(?:di|pague|puse) ${TANDA},? (?:fueron |son )?${C}`,
    '$1di mi tanda, $2',
    tipo('aportacion_tanda'),
  ],
  [
    `${F}(?:ya )?(?:me dieron|me pagaron|recibi|me entregaron|me toco|cobre)(?: mi (?:numero|turno) (?:de|en))? ${TANDA}(?: y (?:me dieron|recibi|fueron)|,)? (?:fueron |son )?${C}`,
    '$1me tocó la tanda, $2',
    tipo('cobro_tanda'),
  ],
  [
    `${F}(?:ya )?(?:me dieron|me pagaron|recibi|me entregaron|cobre) ${C} de ${TANDA}`,
    '$1me tocó la tanda, $2',
    tipo('cobro_tanda'),
  ],
  [
    `${F}(?:me )?(?:compre|saque|pague) a ((?:\\d+|[a-z]+) meses(?: sin intereses)?) (.+?) (?:de|en|por) ${C}( con .+)?`,
    '$1compré $3 de $4 a $2$5',
    tipo('compra_msi'),
  ],
  [
    `${F}(?:me )?(?:compre|saque|pague) (con .+?) (una? .+?) (?:de|en|por) ${C} a ((?:\\d+|[a-z]+) meses(?: sin intereses)?)`,
    '$1compré $3 de $4 a $5 $2',
    tipo('compra_msi'),
  ],
  [
    `${F}(?:me )?(?:compre|saque|pague) a (?:meses|msi) (.+?) (?:de|en|por) ${C},? a (.+)`,
    '$1compré $2 de $3 a $4',
    tipo('compra_msi'),
  ],
  // «gasté 1,200 en ropa a 6 meses con la Nu»
  [
    `${F}(?:me )?(?:gaste|pague) ${C} (?:en|de|por) (.+?) a ((?:\\d+|[a-z]+) meses(?: sin intereses)?)( con .+)?`,
    '$1compré $3 de $2 a $4$5',
    tipo('compra_msi'),
  ],

  // Ingresos, retiros y tarjetas ------------------------------------------------------------------------------------
  [
    `${F}(?:ya )?(?:me llego|me cayo|me depositaron|me pagaron|cobre|recibi) (?:la|mi|el) (?:nomina|quincena|sueldo|salario)(?: de|,| por)? (?:fueron |son )?${C}`,
    '$1me cayó la quincena, $2',
  ],
  [
    `${F}(?:ya )?me (?:pagaron|depositaron|cayo la quincena),? (?:y )?me (?:cayeron|llegaron|depositaron) ${C}`,
    '$1me cayó la quincena, $2',
  ],
  [
    `${F}(?:ya )?(?:cayo|llego) (?:la|mi|el) (?:nomina|quincena|sueldo|salario)(?: de|,| con)? (?:fueron |son )?${C}`,
    '$1me cayó la quincena, $2',
  ],
  [
    `${F}me (?:regresaron|devolvieron) ${C} (?:de|por) (?:una|la|mi) (?:compra|devolucion)(?: .+)?`,
    '$1me reembolsaron $2 de una compra',
  ],
  // «me devolvieron 200 de Amazon»: de una tienda, no de un préstamo ni de una persona.
  [
    `${F}me (?:regresaron|devolvieron) ${C} (?:de|en|por) (?!mi |mis |lo |los |un prestamo|el prestamo|la tanda)(?:la |el |una |un )?(?:amazon|mercado libre|mercadolibre|liverpool|walmart|coppel|shein|temu|tienda|super|compra|pedido|paquete|devolucion|boleto|boletos|vuelo|hotel|uber|didi|rappi|seguro)(?: .+)?`,
    '$1me reembolsaron $2 de una compra',
  ],
  [
    `${F}(?:ya )?(?:me llego|me cayo|me depositaron|me pagaron|me dieron|cobre|recibi) (?:el|mi) aguinaldo(?: de|,| por)? (?:fueron |son )?${C}`,
    '$1me cayó un aguinaldo de $2',
    tipo('ingreso'),
  ],
  [`${F}aguinaldo,? (?:de |por )?${C}`, '$1me cayó un aguinaldo de $2', tipo('ingreso')],
  // De la familia cercana, sin decir préstamo: un regalo, como «mi papá me regaló 500».
  [
    `${F}(mi (?:papa|mama|tia|tio|abuela|abuelo|abuelita|abuelito|padrino|madrina)) me (?:dio|mando|paso|deposito) ${C}(?: (?:de|por) mi (?:cumple|cumpleanos|santo))?`,
    '$1$2 me regaló $3',
    es('registrar'),
  ],
  [
    `${F}me (?:pasaron|dieron) ${C} por ((?:la|una|el|un|mi) (?:chamba|trabajo))(?: del? .+)?`,
    '$1me pagaron $2 por $3',
    es('registrar'),
  ],
  [
    `${F}le (?:pase|di|mande|pague|deposite) ${C} a (.+?) (?:que|de lo que) le debia`,
    '$1le pagué $2 a $3 que me prestó',
  ],
  [`${F}cobre ${C} (?:de|por) (.+)`, '$1me pagaron $2 por $3', es('registrar')],
  [
    `${F}(?:fui|pase) al (?:cajero|banco) (?:y|a) (?:saque|sacar|retire|retirar) ${C}`,
    '$1saqué $2 del cajero',
  ],
  [`${F}(saque|retire) ${C} del cajero (?:para|por) .+`, '$1$2 $3 del cajero'],
  [`${F}retire ${C}(?: (?:del|en el) banco)?`, '$1retiré $2 del cajero'],
  [`${F}saque ${C} (?:del|en el) banco`, '$1saqué $2 del cajero'],
  [`${F}(?:pague|liquide) (?:la|mi) (?:tarjeta )?(.+?) con ${C}`, '$1pagué $3 de la $2', esTarjeta],
  [
    `${F}(?:le )?(?:abone|pague|deposite) ${C} (?:a|de) (?:la|mi) (?:tarjeta )?(.+)`,
    '$1pagué $2 de la $3',
    esTarjeta,
  ],
  [
    `${F}(?:le )?(?:di|meti|puse|deposite|transferi|mande) ${C} (?:a|de) (?:la|mi) (?:tarjeta )?(.+)`,
    '$1pagué $2 de la $3',
    esTarjeta,
  ],
  [
    `${F}(?:hice )?(?:un )?(?:pago|abono)(?: de| a| en)?(?: la| mi)?(?: tarjeta)?(?: de)?(?: la)? (.+?)(?: de| por|,)? ${C}`,
    '$1pagué $3 de la $2',
    esTarjeta,
  ],
  [
    `${F}(?:hice )?(?:un )?(?:pago|abono) (?:de|por) ${C} (?:a|de|en) (?:la |mi )?(?:tarjeta )?(.+)`,
    '$1pagué $2 de la $3',
    esTarjeta,
  ],
  [`${F}le (?:abone|pague|deposite) a (?:la|mi) (?:tarjeta )?(.+?),? ${C}`, '$1pagué $3 de la $2', esTarjeta],

  // Corregir y borrar -----------------------------------------------------------------------------------------------
  [
    `(?:me equivoque|corrige|corrigelo|esta mal),? (?:en realidad )?(?:fueron|eran|era|fue|son) (.+)`,
    'no, fueron $1',
    es('corregir'),
  ],
  [
    `(?:cambia|corrige|pon|modifica) (?:el ultimo (?:gasto|movimiento|registro|ingreso)|lo ultimo) (?:a|en|por|como) (.+)`,
    'no, fueron $1',
    es('corregir'),
  ],
  [
    `(?:ese|el ultimo) (?:gasto|cargo|pago|movimiento) (?:era|fue|es|va en) (?:de |en )?(.+)`,
    'no, era $1',
    es('corregir'),
  ],
  [
    `(?:conte|acabo de contar) (?:mi|el) (?:efectivo|dinero|cartera),? (?:y )?(?:son|hay|tengo|traigo|fueron) ${C}`,
    'traigo $1 en efectivo',
    es('arqueo'),
  ],
  [
    `(?:no|me equivoque|perdon),? (?:lo|la|los|las) (?:pague|compre) con (.+)`,
    'no, fue con $1',
    es('corregir'),
  ],
  [
    `(?:el|la|los|las) (.+?) (?:fue|fueron) (ayer|antier|el ${DIA.replace('(', '(?:')}),? no (?:hoy|ayer|antier)`,
    'lo de $1 fue $2',
    es('corregir'),
  ],
  [`(?:borra|elimina|quita|cancela)(?:me)? (?:eso|ese|esa) ultim[oa]`, 'borra el último', es('anular')],
  [`(?:en realidad|mas bien) (?:fueron|eran|era|fue) (.+)`, 'no, fueron $1', es('corregir')],
  [
    `(?:el (?:gasto|cargo|pago|movimiento)|la compra) de (.+? (?:fue|fueron|era|eran) .+)`,
    'lo de $1',
    es('corregir'),
  ],
  [
    `(?:el (?:gasto|cargo|pago|movimiento)|la compra) del (.+? (?:fue|fueron|era|eran) .+)`,
    'lo del $1',
    es('corregir'),
  ],
  [
    `(lo del? .+?) (?:ponlo|ponla|pasalo|cambialo|muevelo|va|metelo) (?:en|a|como) (.+)`,
    '$1 era $2',
    es('corregir'),
  ],
  [`(?:pon|cambia|pasa|mueve) (lo del? .+?) (?:en|a|como) (.+)`, '$1 era $2', es('corregir')],
  [
    `(borra|elimina|quita|cancela)(?:me)? el (?:gasto|cargo|pago|movimiento|registro) (del? .+)`,
    '$1 lo $2',
    es('anular'),
  ],
  [
    `(?:borra|elimina|quita|cancela)(?:me)? (?:lo ultimo que (?:anote|registre|puse|dije)|el ultimo (?:que anote|que registre))`,
    'borra el último',
    es('anular'),
  ],

  // «déjalo en 100», «mejor 100», «ponle 100»: la cifra de lo último.
  [
    `(?:no,? )?(?:mejor )?(?:ponle|ponlo en|ponla en|dejalo en|dejala en|que sean|que sea|cambialo a|cambiala a|cambiale a) ${C}`,
    'no, fueron $1',
    es('corregir'),
    true,
  ],
  [`mejor ${C}`, 'no, fueron $1', es('corregir'), true],
  [`(?:eran|fueron|era|fue|son) ${C},? (?:y )?no ${C}`, 'no, fueron $1', es('corregir'), true],
  [`fue (en efectivo|con .+?),? (?:y )?no (?:con|en) .+`, 'no, fue $1', es('corregir'), true],
  [
    `(?:cambiale|cambia|ponle|corrige|corrigele) la fecha,? (?:a|al|para|por|fue) (.+)`,
    'fue $1',
    es('corregir'),
    true,
  ],
  [`(?:deshaz|deshacer|deshaz eso|deshaz lo ultimo|deshaz el ultimo)`, 'deshazlo', es('anular'), true],
  [`(?:otra vez|de nuevo|otra mas|una mas|repitelo|repite)`, 'otra igual', es('registrar'), true],
  // «pásalo a transporte»: la gramática decide si esa categoría se puede poner.
  [
    `(?:cambialo|cambiala|pasalo|pasala|muevelo|muevela) (?:a|en|como) (?!\\d)(.+)`,
    'ponlo en $1',
    es('corregir'),
    true,
  ],
  [
    `(?:no,? |ese no,? |eso no,? |esa no,? |asi no,? |esta mal,? )+(?:borralo|borrala|quitalo|quitala|eliminalo|eliminala|cancelalo)`,
    'borra el último',
    es('anular'),
  ],

  // Preguntas -------------------------------------------------------------------------------------------------------
  [
    `¿?(?:cuanto|que tanto) (?:me queda|tengo|me sobra)(?: disponible| libre)? (?:para )?hoy`,
    'cuánto puedo gastar hoy',
  ],
  [`¿?(?:cuanto|que tanto) (?:puedo|podria) gastarme( .+)?`, 'cuánto puedo gastar$1'],
  [
    `¿?(?:cuanto|cual) es (?:lo (?:maximo|mas)|el maximo) que (?:puedo|podria|debo) gastar( hoy)?`,
    'cuánto puedo gastar$1',
  ],
  [`¿?como (?:voy|ando|estoy) (?:hoy|el dia de hoy|de dinero|de lana)(?: hoy)?`, 'cuánto puedo gastar hoy'],
  [`¿?como (?:voy|ando|vamos|andamos)`, 'cuánto puedo gastar hoy'],
  [
    `¿?(?:cuanto|que tanto) (?:llevo|llevo gastado|voy gastando|llevamos) (en .+)`,
    'cuánto gasté $1',
    es('consultar'),
  ],
  [`¿?(?:cuanto|que tanto) (?:me queda|me sobra)(?: disponible| libre)?`, 'cuánto puedo gastar hoy'],
  [
    `¿?en que (?:se me fue|se me va|se me ha ido|se fue|gaste|he gastado|me gaste|gasto|me he gastado)(?: mas)?(?: el dinero| la lana| mi dinero| mi lana| todo)?( .+)?`,
    'cuáles son mis mayores gastos$1',
    es('consultar'),
  ],
  [
    `¿?(?:cual es (?:el|mi) )?saldo (?:de|en|del) (?:la |mi |el )?(.+)`,
    'cuánto tengo en $1',
    es('consultar'),
  ],
  [`¿?(?:cuanto|que tanto) (?:traigo|cargo) (?:en|de) efectivo`, 'cuánto tengo en efectivo'],
  [`¿?(?:ya no|todavia|aun) puedo gastar(?: mas| algo)?(?: hoy)?`, 'cuánto puedo gastar hoy'],
  [`¿?que se me (vence|viene)( .+)?`, 'qué se $1$2', es('consultar')],
  [`¿?como (?:van|voy con) mis ahorros`, 'cómo van mis metas'],
  [
    `¿?(?:cuanto|que tanto) (?:dinero )?me va a (?:quedar|sobrar) (?:al final del|al terminar el|a fin de|este) mes`,
    'cómo voy a cerrar el mes',
  ],
  [`¿?(?:cuanto|que tanto) (?:dinero |efectivo |lana )?(?:traigo|cargo)(?: encima)?`, 'cuánto dinero tengo'],
  [
    `¿?cual(?:es)? (?:fue|es|ha sido|fueron|son|han sido) (?:mi|mis|el|los) (?:gastos?|compras?) mas (?:grandes?|caros?|caras?|fuertes?|altos?)(?: (?:de )?este mes| del mes)?`,
    'cuáles son mis mayores gastos',
  ],
  [
    `¿?(?:voy a llegar|llego|la libro|me alcanza|me va a alcanzar|llegare)(?: el dinero| la lana)? (?:a|hasta|para llegar a) (?:la|mi) (?:proxima )?quincena`,
    'cuánto me queda hasta la quincena',
  ],
  [
    `¿?(?:cuanto|que tanto) (?:me queda|me sobra)(?: disponible| libre)? (?:para|en|de) (?:gastar en )?([a-z ]+)`,
    'cuánto me queda del presupuesto de $1',
    (i) => i.intencion === 'consultar' && i.consulta.tipo === 'presupuestos',
  ],
  [
    `¿?(?:cuanto|que tanto) (?:me he gastado|hemos gastado|me gaste|gastamos|me he ido gastando)( .+)?`,
    'cuánto gasté$1',
  ],
  [
    `¿?(?:cuanto|que tanto) (?:se me ha ido|se me fue|se me va|he pagado|pague) en (.+)`,
    'cuánto gasté en $1',
    es('consultar', 'aclarar'),
  ],
  [
    `¿?(?:gaste|he gastado|estoy gastando|voy gastando|llevo) mas (?:este mes|ahora|ahorita) que (?:el|el mes) (?:pasado|anterior)`,
    'estoy gastando más que el mes pasado',
  ],
  [
    `¿?(?:gaste|he gastado|estoy gastando|voy gastando|llevo) mas (en .+?) (?:este mes )?que el (?:mes )?(?:pasado|anterior)`,
    'estoy gastando más $1 que el mes pasado',
  ],
  [`¿?por que (.*)\\bpoquito\\b(.*)`, 'por qué $1poco$2'],
  [
    `¿?por que (?:nada mas|solo) (?:puedo gastar|me toca|tengo) (?:eso|tan poco)( hoy)?`,
    'por qué tan poco$1',
  ],
  [
    `¿?(?:que|cuales) (?:pagos|cuentas|recibos) (?:tengo pendientes|me faltan|tengo por pagar)( .+)?`,
    'qué me falta pagar$1',
  ],
  [
    `¿?(?:con cuanto|como|cuanto) (?:voy a|vamos a) (?:terminar|cerrar|acabar|llegar a?|quedar(?: a)?)(?: el| al| a fin de| este) mes`,
    'cómo voy a cerrar el mes',
  ],
  [
    `¿?(?:me va a alcanzar|me alcanza|la libro|llego|voy a llegar)(?: el dinero| la lana)? (?:para (?:terminar|acabar|llegar a fin de)|a fin de|al fin de|hasta fin de) (?:el )?mes`,
    'llego a fin de mes',
  ],
  [
    `¿?(?:cuanto|que tanto) (?:me queda|tengo)(?: libre| disponible)? (?:de aqui|desde hoy|de hoy) (?:a|hasta) (.+)`,
    'cuánto me queda hasta $1',
  ],
  [
    `¿?(?:como le hago|como le puedo hacer|que hago|como puedo hacer) para (?:salir de|pagar|quitarme|liquidar) (?:mis |las )?deudas`,
    'cómo salgo de mis deudas',
  ],
  [
    `¿?(?:como puedo|como podria) (?:salir de|pagar|liquidar) (?:mis |las )?deudas`,
    'cómo salgo de mis deudas',
  ],
  [
    `¿?(?:que|cual) (?:tarjeta|deuda) (?:pago|debo pagar|deberia pagar|liquido|conviene pagar|me conviene pagar) (?:primero|antes)`,
    'qué deuda pago primero',
  ],
  [
    `¿?(?:cuanto me falta|como voy|voy bien|cuanto he juntado|cuanto llevo juntado) (?:para|con) (?:la meta del? |mi meta del? |lo del? )?(?:el |la |mi |mis |las |los )?(.+)`,
    'cuánto llevo para $1',
    es('consultar'),
  ],
  [
    `¿?(?:ya )?me (?:pase|estoy pasando|voy a pasar) (?:del|de mi|de mis|de los) presupuestos?`,
    'cómo van mis presupuestos',
  ],
  [
    `¿?(?:ya )?me (?:pase|estoy pasando|voy a pasar) (?:en|del presupuesto de|de mi presupuesto de) (.+)`,
    'cómo va mi presupuesto de $1',
    es('consultar'),
  ],
  [
    `¿?(?:cuanto|que tanto) (?:aguanto|aguantaria|duro|me dura el dinero|tiempo aguanto) si (?:me corren|me despiden|me quedo sin (?:trabajo|chamba)|dejo de trabajar|pierdo (?:el|mi) trabajo)`,
    'cuánto aguanto sin trabajar',
  ],
  [
    `¿?si (?:me corren|me despiden|me quedo sin (?:trabajo|chamba)|dejo de trabajar|pierdo (?:el|mi) trabajo),? ¿?cuanto (?:tiempo )?(?:aguanto|duro|puedo vivir|me dura el dinero)`,
    'cuánto aguanto sin trabajar',
  ],
  [
    `¿?si (?:sumas|juntas|sumo|junto) (?:todo )?lo que tengo (?:y (?:le )?(?:quitas|restas|quito|resto)|menos) (?:todo )?lo que debo,? ¿?(?:cuanto (?:es|queda|me queda|da)|que queda)`,
    'cuál es mi patrimonio',
  ],
  [
    `¿?cuanto (?:tengo|me queda) (?:en total )?(?:menos lo que debo|quitando (?:lo que debo|mis deudas))`,
    'cuál es mi patrimonio',
  ],

  // Comprar ---------------------------------------------------------------------------------------------------------
  [
    `¿?(?:me puedo|podria|puedo) (?:comprar|comprarme|dar el lujo de comprar) (.+)`,
    'puedo comprar $1',
    es('simular'),
  ],
  [
    `¿?(?:me puedo|puedo|podria) gastar(?:me)? ${C} (?:en|para) (.+?)( (?:hoy|manana|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)))?`,
    'me alcanza para $2 de $1$3',
    es('simular'),
  ],
  [
    `¿?me alcanza para (?:ir al?|comprar(?:me)?|pagar|invitar) (?:la |el |los |las )?(.+?)[?]?,? (?:son|cuesta|cuestan|vale|valen|sale en|esta en|estan en|es de) ${C}`,
    'me alcanza para $1 de $2',
    es('simular'),
  ],
  [
    `¿?me alcanza para (.+?)[?]?,? (?:son|que cuesta|que cuestan|cuesta|cuestan|vale|valen|que vale|sale en|esta en) ${C}`,
    'me alcanza para $1 de $2',
    es('simular'),
  ],
  [
    `(?:quiero|quisiera|me gustaria|estoy pensando en|pienso) comprar(?:me)? (.+? (?:de|en|por) .+?),? ¿?(?:me alcanza|puedo|como ves|se puede|la libro|conviene|me conviene)`,
    'me alcanza para $1',
    es('simular'),
  ],
  [
    `(?:vi|encontre|hay) (un|una|unos|unas) (.+?) (?:de|en|a|por) ${C},? ¿?(?:me l[oa]s? compro|l[oa]s? compro|me alcanzan?|como ves|conviene|puedo)`,
    'me alcanza para $1 $2 de $3',
    es('simular'),
  ],
  [
    `(?:quiero|quisiera|me gustaria) (?:(?:ir|irme|irnos|salir) de |ir al? |comprar(?:me)? |hacer(?:me)? )?(.+?),? (?:que )?(?:cuesta|cuestan|vale|valen|sale en|salen en|son) (?:como )?${C},? ¿?(?:me alcanza|puedo|como ves|se puede|la libro|conviene|me conviene)`,
    'me alcanza para $1 de $2',
    es('simular'),
  ],
  [`¿?como ves si me (compro .+)`, 'si me $1', es('simular')],
  [`¿?que (?:pasa|pasaria) si (?:me )?(?:compro|comprara) (.+)`, 'si me compro $1', es('simular')],

  // Planear ---------------------------------------------------------------------------------------------------------
  [
    `(?:quiero gastar menos|no me dejes gastar mas|que no gaste mas|no gastar mas|no debo gastar mas) (?:de|que) (.+)`,
    'no quiero gastar más de $1',
    es('configurar'),
  ],
  [
    `(?:maximo|tope de|limite de|a lo mucho|cuando mucho) ${C} (?:en|para|de) (.+)`,
    'no quiero gastar más de $1 en $2',
    es('configurar'),
  ],
  [
    `(?:ponme|pon|quiero|dame|fija) un (?:limite|tope|presupuesto) (?:para|en|de) ([a-z ]+?) de ${C}( .+)?`,
    'ponme un presupuesto de $2 para $1$3',
    es('configurar'),
  ],
  [
    `(?:ponme|pon|quiero|dame|fija) (?:un )?(?:limite|tope|presupuesto) de ${C} (?:para|en|de) (.+)`,
    'ponme un presupuesto de $1 para $2',
    es('configurar'),
  ],
  [
    `(?:cada|en cada|todas las) quincenas?,? (?:aparta|guarda|separa|ahorra)(?:me)? (.+)`,
    'cada que me paguen aparta $1',
    es('configurar'),
  ],
  [
    `(?:cuando ${PAGAN},? siempre|siempre que ${PAGAN},?|cada vez que ${PAGAN},?) (?:aparta|guarda|separa|ahorra)(?:me)? (.+)`,
    'cada que me paguen aparta $1',
    es('configurar'),
  ],
  [
    `(?:aparta|guarda|separa|ahorra)(?:me)? (.+?) (?:cada vez que|cada que|siempre que) ${PAGAN}`,
    'cada que me paguen aparta $1',
    es('configurar'),
  ],
  [
    `(?:aparta|guarda|separa|mete|pon)(?:me|le)? ${C} (?:a|en|para) (?:la meta del? |lo del? |el ahorro del? |el sobre del? )(.+)`,
    'aparta $1 para $2',
    es('configurar'),
  ],
  [
    `(?:saca|sacale|quita|quitale|toma|agarra) ${C} (?:de|del|a|al) (?:la )?(?:lo del?|meta del?|ahorro del?|sobre del?|ahorro para|dinero del?) (?:el |la |mi )?(.+)`,
    'saca $1 de $2',
    es('configurar'),
  ],
  [
    `quiero (?:ahorrar|juntar|guardar) para (.+?),? (?:y )?(?:necesito|me faltan|ocupo|cuesta|son) ${C}`,
    'quiero juntar $2 para $1',
    es('configurar'),
  ],
  [
    `(?:ayudame a|necesito|tengo que|me gustaria|quisiera) (?:ahorrar|juntar|guardar|reunir) (.+)`,
    'quiero juntar $1',
    es('configurar'),
  ],
  [
    `avisame (?:si|cuando) (?:me (?:este|estoy|esté) pasando|me pase|gaste de mas|ya no me quede) (?:en|de|del presupuesto de|para) (.+)`,
    'avísame cuando mi presupuesto de $1 esté por agotarse',
    es('configurar'),
  ],

  // Configurar ------------------------------------------------------------------------------------------------------
  [
    `(?:pago|me cobran) ${C} (?:de|del|por|para) (.+?) (cada .+|todos los .+|el \\S+ de cada mes)`,
    '$2 son $1 $3',
    es('configurar'),
  ],
  [
    `(?:cada mes|mensualmente) (?:pago|me cobran) ${C} (?:de|del|por) (.+?) el (?:dia )?(\\d{1,2}|primero)`,
    '$2 son $1 cada día $3',
    es('configurar'),
  ],
  [
    `(?:en )?(?:el |la |mi )?(.+?) me (?:cobran?|cuesta|sale en) ${C} (?:cada mes|al mes|mensuales),? (?:el|cada) (?:dia )?(\\d{1,2}|primero)`,
    '$1 son $2 cada día $3',
    es('configurar'),
  ],
  [
    `(?:gano|cobro) ${C} (?:a la|por) semana,? (?:y )?(?:me pagan|me depositan|cobro) (?:los|cada) ${DIA}`,
    'me pagan $1 cada $2',
    es('configurar'),
  ],
  [`(me pagan|cobro|gano|me depositan) (?:los|cada) ${DIA},? ${C}`, '$1 $3 cada $2', es('configurar')],
  [`(me pagan|cobro|gano|me depositan) ${C} (?:los|por) ${DIA}`, '$1 $2 cada $3', es('configurar')],
  [
    `(me pagan|cobro|gano|me depositan) ${C} (?:a la quincena|por quincena|quincenales|quincenal)`,
    '$1 $2 cada quincena',
    es('configurar'),
  ],
  [
    `(?:siempre )?quiero (?:siempre )?(?:que (?:siempre )?me (?:sobren|queden)|tener guardados|dejar) ${C}(?: siempre| de reserva)?`,
    'quiero tener siempre $1 de colchón',
    es('configurar'),
  ],
  [
    `en (?:mi |la )?(?:cuenta (?:de |del )?)?(.+?) (?:hay|tengo|traigo|quedan|me quedan) ${C}`,
    'tengo $2 en $1',
    es('configurar', 'arqueo'),
  ],
  [`(?:mi |la )?(?:tarjeta )?(.+?) corta el dia (.+)`, 'la $1 corta el $2', es('configurar')],
];

const COMPILADAS = REGLAS.map(
  ([patron, forma, solo, trasRegistro]) =>
    [new RegExp(`^${patron}[?.!]*$`), forma, solo, trasRegistro] as const,
);

/** Los grupos de `m` recortados del texto original (la vista plana conserva las posiciones). */
function dichos(texto: string, vista: string, m: RegExpExecArray): string[] {
  let desde = 0;
  return m.slice(1).map((g: string | undefined) => {
    if (!g) return '';
    const en = vista.indexOf(g, desde);
    if (en < 0) return g;
    desde = en + g.length;
    return texto.slice(en, desde);
  });
}

/** Las formas equivalentes de `texto`, de la más parecida a la más reescrita. Nunca incluye la frase tal cual. */
export function parafrasear(texto: string): Parafrasis[] {
  const limpio = recortar(texto);
  const salida: Parafrasis[] = [];
  const vistas = new Set([texto]);
  const agregar = (p: Parafrasis) => {
    if (vistas.has(p.texto) || salida.length >= MAX_CANDIDATAS) return;
    vistas.add(p.texto);
    salida.push(p);
  };
  agregar({ texto: limpio });
  const enDigitos = cifrasEnDigitos(limpio);
  agregar({ texto: enDigitos });
  let ronda: Parafrasis[] = [{ texto: enDigitos }];
  // Dos vueltas: «anota que se me fueron 200 en el uber» necesita quitar «anota que» y luego cambiar el verbo.
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    const siguiente: Parafrasis[] = [];
    for (const base of ronda) {
      const vista = plano(base.texto);
      const pasado = enPasado(base.texto, vista);
      if (pasado) siguiente.push({ ...base, texto: pasado });
      for (const [patron, forma, solo, trasRegistro] of COMPILADAS) {
        const m = patron.exec(vista);
        if (!m) continue;
        const grupos = dichos(base.texto, vista, m);
        const nuevo = forma
          .replace(/\$(\d)/g, (_, n: string) => grupos[Number(n) - 1] ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        const limite = solo ?? base.solo;
        siguiente.push({
          texto: nuevo,
          ...(limite ? { solo: limite } : {}),
          ...(trasRegistro || base.trasRegistro ? { trasRegistro: true as const } : {}),
        });
      }
    }
    for (const p of siguiente) agregar(p);
    ronda = siguiente;
  }
  return salida;
}
