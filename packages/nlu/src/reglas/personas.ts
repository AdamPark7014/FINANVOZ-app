/**
 * Dinero entre personas en el nivel 0 (docs/06-NLU.md §9.15): prestar, que te presten, cobrar lo prestado, pagar lo que
 * debes y darle dinero a alguien, dicho en cualquier orden («le presté a mi hermana 500», «500 le presté a mi hermana»,
 * «me pagó Juan los 500 que me debía»).
 *
 * No es una gramática de orden fijo: junta piezas (verbo, cifra, persona, cuenta, fecha, cláusula, nota) hasta consumir
 * la frase completa. Cada pieza va una sola vez y la frase con algo de sobra, o que no decide entre dos lecturas
 * («Juan me pagó 500»: ¿lo que te debía o un ingreso?), da `null`: nunca se registra algo dudoso.
 */
import type { Centavos } from '@cartera/core';
import type { Interpretacion, Movimiento, RefCuenta } from '../esquema';
import { buscarEnDiccionario, FAMILIA, MASCOTAS_DESTINO } from './diccionario';
import type { Entorno } from './entorno';
import { leerFechaRegistro } from './fechas';
import { Lector } from './lector';
import { leerMonto } from './montos';
import { APELLIDOS, NOMBRES_DE_PILA } from './nombres';
import { tieneCifra } from './sin-nube';
import { ARTICULOS, SEP, sinSeparadores, type Tokens } from './tokens';

type Frase = readonly string[];
const frases = (s: string): readonly Frase[] =>
  s
    .split('|')
    .map((x) => x.trim().split(/\s+/))
    .sort((a, b) => b.length - a.length);

// ——— Personas ———

/** Con quién se tienen cuentas además de la familia. */
export const RELACIONES = new Set(
  (
    'amigo amiga amigos amigas amiguito amiguita vecino vecina vecinos vecinita vecinito novio novia esposo esposa ' +
    'marido mujer pareja compadre comadre compañero compañera compañeros compañeras cuate cuata cuates compa compas ' +
    'carnal carnala bro roomie roommate socio socia patron patrona padrino madrina ahijado ahijada ex exnovio exnovia ' +
    'exesposo exesposa viejo vieja señora señor muchacha muchacho chico chica maestro maestra profe doctor doctora ' +
    'licenciado licenciada contador contadora ingeniero ingeniera casero casera cliente clienta conocido conocida ' +
    'hermanastro hermanastra padrastro madrastra bisabuela bisabuelo yerno nuera concuño concuña consuegra consuegro ' +
    'papas padres hermanos hermanas hijos hijas tios tias primos primas abuelos abuelitos sobrinos sobrinas suegros ' +
    'cuñados cuñadas nietos nietas jefes jefecita mamita papito apa ama chavo chava morro morra gordo gorda flaco flaca ' +
    'gemelo gemela mejor'
  ).split(' '),
);
/** Quien cobra por su trabajo: «le pagué 500 al plomero» es un gasto, no una deuda. */
const OFICIOS = new Set(
  (
    'plomero plomera electricista albañil albañiles mecanico mecanica carpintero carpintera herrero pintor jardinero ' +
    'jardinera cerrajero vidriero tapicero soldador tecnico tecnica fontanero velador vigilante portero niñera nana ' +
    'cocinera cocinero mesero mesera chofer taxista repartidor repartidora señora muchacha doctor doctora dentista ' +
    'veterinario veterinaria psicologo psicologa terapeuta entrenador entrenadora maestro maestra profesor ' +
    'profesora profe contador contadora abogado abogada notario licenciado licenciada arquitecto arquitecta ingeniero ' +
    'ingeniera diseñador diseñadora fotografo fotografa costurera sastre zapatero peluquero peluquera barbero estilista ' +
    'manicurista viene-viene lavacoches franelero basurero gasero lechero aguador casero casera ayudante empleado ' +
    'empleada gestor gestora fumigador mudancero cargador masajista enfermera enfermero cuidadora cuidador'
  ).split(' '),
);
/** «me pagó los 5,000» dicho de ellos puede ser el sueldo o un trabajo, no una deuda. */
const DA_TRABAJO = new Set(
  'jefe jefa patron patrona cliente clienta licenciado licenciada ingeniero ingeniera'.split(' '),
);
const CALIFICA = new Set('mayor menor grande chico chica mediana mediano pequeña pequeño'.split(' '));
/** Un nombre desconocido nunca es una de estas: son dinero, tiempo o el resto de la frase. */
const NO_ES_PERSONA = new Set(
  (
    'dinero lana feria varo varos baro baros peso pesos pesitos billete billetes moneda monedas cantidad cambio efectivo ' +
    'transferencia spei deposito prestado prestada prestados prestadas prestamo fiado fiada fiados regalo regalado ' +
    'regalados presto preste fio fie dio di paso pase mando mande regreso regrese devolvio devolvi abono abone pago pague ' +
    'transfirio transferi deposite entrego entregue liquido liquide debia debe debo ya hoy ayer ahorita apenas rato hace ' +
    'solo nada mas menos como casi unos unas todo toda completo completos completa parte resto lo los las les nos esto ' +
    'eso ese esa aqui alla ahi luego despues antes cuando porque pero si no tambien siempre nunca banco bancos cajero ' +
    'coche carro casa renta trabajo chamba tanda meta ahorro ahorros deuda deudas gente mundo otro otra otros otras fue ' +
    'fueron son era eran es oye mira pues bueno vez veces vuelta ciento cientos vacaciones aguinaldo bono propinas propina ' +
    'comision gasto gastos domingo mesada cuenta cuentas dejo deje volvio volvi completo hizo hice parte paro mano'
  ).split(' '),
);
/** Prestan o cobran, pero no son una persona con la que se lleven cuentas de «te debo / me debes». */
const INSTITUCIONES = new Set(
  (
    'coppel elektra liverpool infonavit fonacot imss issste sat banco bancos financiera caja cajas empeño casa montepio ' +
    'telmex telcel izzi totalplay cfe netflix amazon walmart oxxo stori klar kueski didi uber rappi mercadolibre ' +
    'santander hsbc banamex banorte scotiabank azteca bancoppel compartamos provident credito'
  ).split(' '),
);

export interface Quien {
  readonly contraparte: string;
  readonly cliente: boolean;
  readonly familiar: boolean;
  readonly oficio: boolean;
  readonly daTrabajo: boolean;
}

/**
 * QUIEN := [mi|la|el|un…] RELACION [NOMBRE | la mayor | del trabajo…] | [don|doña|la|el] NOMBRE [APELLIDO | 2.º NOMBRE]
 * Devuelve cómo se le va a llamar: el nombre si se dijo («mi hermana Ana» → «Ana»), si no el parentesco.
 */
export function leerQuien(l: Lector, env: Entorno, contraido = false): Quien | null {
  const inicio = l.marca();
  const nulo = () => {
    l.volver(inicio);
    return null;
  };
  // Una cuenta propia nunca es una persona («le pasé 500 a mi cuenta de Nu»).
  if (env.alias(l)) return nulo();
  const posesivo = l.palabra('mi', 'mis', 'su', 'sus');
  if (!posesivo) l.palabra('la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas');
  const conArticulo = contraido || l.pos > inicio;
  const desde = l.marca();
  const palabra = l.ver();
  if (palabra === undefined || !/^[a-zñ-]+$/.test(palabra)) return nulo();

  const listo = (hasta: number, extra: Partial<Quien> = {}, nombre = desde): Quien => {
    l.volver(hasta);
    const contraparte = l.original(nombre, hasta);
    const completo = l.t.slice(nombre, hasta);
    const sinHonor = /^(don|doña)$/.test(completo[0] ?? '') ? completo.slice(1) : completo;
    return {
      contraparte,
      cliente: env.esCliente(completo) || env.esCliente(sinHonor),
      familiar: env.esFamiliar(contraparte),
      oficio: false,
      daTrabajo: DA_TRABAJO.has(palabra),
      ...extra,
    };
  };

  if (palabra === 'don' || palabra === 'doña') {
    const n = l.ver(1);
    return n !== undefined && esNombre(l, desde + 1, env) ? listo(finDelNombre(l, desde + 1, env)) : nulo();
  }
  // Un contacto o cliente dicho con dos palabras gana sobre lo demás.
  if (env.esNombreConocido(l.t.slice(desde, desde + 2))) return listo(desde + 2);

  const familia = FAMILIA.has(palabra);
  const relacion = familia || RELACIONES.has(palabra);
  const oficio = OFICIOS.has(palabra);
  if (relacion || oficio) {
    // «una señora» sin artículo no se dice; «hermano» o «mamá» sí («le presté a mamá 500»).
    if (!conArticulo && !familia && !env.esNombreConocido([palabra]) && !relacion) return nulo();
    let p = desde + 1;
    if (palabra === 'mejor') {
      if (!RELACIONES.has(l.t[p] ?? '')) return nulo();
      p++;
    }
    const base = p;
    const datos = { familiar: familia || env.esFamiliar(palabra), oficio: oficio && !posesivo };
    // «mi hermana la mayor», «mi primo el grande»
    if (/^(la|el)$/.test(l.t[p] ?? '') && CALIFICA.has(l.t[p + 1] ?? '')) return listo(p + 2, datos);
    if (CALIFICA.has(l.t[p] ?? '')) return listo(p + 1, datos);
    // «mi hermana Ana», «mi compadre Beto»
    if (esNombre(l, p, env, true)) return listo(finDelNombre(l, p, env), datos, p);
    // «mi compañero del trabajo», «la señora de la limpieza», «el señor de la tienda»
    if (/^(de|del)$/.test(l.t[p] ?? '')) {
      let k = p + 1;
      if (/^(la|el|los|las|mi)$/.test(l.t[k] ?? '')) k++;
      if (
        /^(trabajo|chamba|oficina|escuela|uni|universidad|prepa|gym|gimnasio|iglesia|limpieza|tienda|esquina|casa|cuadra|edificio|barrio|colonia|kinder|taller|jardin|basura|gas|agua|lado|arriba|abajo|enfrente|infancia)$/.test(
          l.t[k] ?? '',
        )
      )
        return listo(k + 1, datos);
    }
    return listo(base, datos);
  }
  // «la luz» en minúsculas es el recibo; «Luz» o «a luz», la persona.
  if (palabra === 'luz' && l.t[desde - 1] === 'la' && l.crudo(desde) === 'luz' && !env.nombres.has('luz'))
    return nulo();
  if (posesivo && !env.esNombreConocido([palabra]) && !NOMBRES_DE_PILA.has(palabra)) return nulo();
  if (!esNombre(l, desde, env)) return nulo();
  return listo(finDelNombre(l, desde, env));
}

/** La palabra en `i` puede ser un nombre propio. `claro`: solo si no cabe otra lectura (detrás de un parentesco). */
function esNombre(l: Lector, i: number, env: Entorno, claro = false): boolean {
  const p = l.t[i];
  if (p === undefined || !/^[a-zñ]{2,}$/.test(p)) return false;
  if (env.nombres.has(p)) return true;
  if (NO_ES_PERSONA.has(p) || INSTITUCIONES.has(p) || MASCOTAS_DESTINO.has(p) || ARTICULOS.has(p))
    return false;
  if (env.esAliasCuenta([p]) || tieneCifra([p])) return false;
  // «Luz», «Domingo» o «Mercedes» son nombres aunque también sean otra cosa.
  if (NOMBRES_DE_PILA.has(p)) return true;
  if (claro) return /^\p{Lu}/u.test(l.crudo(i)) && !buscarEnDiccionario([p]).cubiertas.every(Boolean);
  return env.esNombre(p);
}

/** Nombre, segundo nombre y apellidos: «Juan», «María José», «Juan Carlos Pérez». */
function finDelNombre(l: Lector, inicio: number, env: Entorno): number {
  let p = inicio + 1;
  while (p < inicio + 4) {
    const s = l.t[p];
    if (s === undefined || NO_ES_PERSONA.has(s) || !/^[a-zñ]+$/.test(s) || tieneCifra([s])) break;
    const mayuscula = /^\p{Lu}/u.test(l.crudo(p));
    if (!NOMBRES_DE_PILA.has(s) && !APELLIDOS.has(s) && !(mayuscula && env.esNombre(s))) break;
    p++;
  }
  return p;
}

// ——— Verbos ———

/**
 * `doy`: sale dinero hacia la persona sin decir por qué. `presto`: se lo prestaste. `pago`: le devolviste lo que le
 * debías. `le_pago`: «le pagué» (deuda o servicio). `me_presta`, `me_paga` (te devuelve), `me_da`: al revés.
 * `me_pago`: «me pagó» (deuda o ingreso). `regalo` / `me_regala`.
 */
type Clase =
  | 'doy'
  | 'presto'
  | 'pago'
  | 'le_pago'
  | 'regalo'
  | 'me_presta'
  | 'me_paga'
  | 'me_pago'
  | 'me_da'
  | 'me_regala'
  | 'recibo'
  | 'pido'
  | 'me_pide';

interface Verbo {
  readonly clase: Clase;
  /** «le hice una transferencia de 500»: el dinero fue por banco. */
  readonly banco?: true;
  readonly fiado?: true;
  /** Nadie dicho en el verbo («me prestaron»): falta la persona. */
  readonly impersonal?: true;
  /** «préstamo a mi hermana, 500»: la preposición decide hacia dónde fue. */
  readonly nominal?: true;
}

const VERBOS: readonly (readonly [Frase, Verbo])[] = (
  [
    [
      'le preste | les preste | preste | le he prestado | le acabo de prestar | acabo de prestarle | acabo de prestar | ' +
        'les acabo de prestar | acabo de prestarles | tuve que prestarle | le tuve que prestar | le termine prestando | ' +
        'termine prestandole | le preste prestado | le hice un prestamo de | le hice un prestamo por | le hice un prestamo | ' +
        'hice un prestamo de | hice un prestamo | le hice el prestamo de | le otorgue un prestamo de | le di un prestamo de | ' +
        'le di un prestamo | le di prestado | le di prestados | le pase prestado | le pase prestados | le adelante | ' +
        'le aliviane con | le hice el paro | le hice un paro | le hice paro | le aliviane | le volvi a prestar | ' +
        'les volvi a prestar | le deje prestado | le deje prestados | le solte prestados | le preste dinero',
      { clase: 'presto' },
    ],
    [
      'le fie | les fie | fie | le di fiado | le di fiados | le acabo de fiar',
      { clase: 'presto', fiado: true },
    ],
    [
      'le di | les di | le pase | les pase | le mande | les mande | le entregue | les entregue | le solte | le acabo de dar | ' +
        'le acabo de pasar | le acabo de mandar | acabo de darle | acabo de pasarle | acabo de mandarle | le ayude con | ' +
        'les ayude con | apoye con | le eche la mano con | le envie | les envie | le acabo de enviar | tuve que darle | ' +
        'le tuve que dar | di | mande | envie | le di dinero | les di dinero | le ayude | les ayude | ayude | apoye | ' +
        'le eche la mano | le di su gasto | le di el gasto | le di para el gasto | le di su mesada | le di su domingo | ' +
        'le di su semana | le volvi a dar | le volvi a mandar | le complete',
      { clase: 'doy' },
    ],
    [
      'le transferi | les transferi | le deposite | les deposite | transferi | deposite | le hice una transferencia de | ' +
        'le hice una transferencia por | le hice un deposito de | le hice un deposito por | le hice un spei de | ' +
        'hice una transferencia de | le acabo de transferir | acabo de transferirle | le acabo de depositar | ' +
        'acabo de depositarle | le hice transferencia de | le hice una transferencia | le hice un deposito | ' +
        'le hice un spei | le hice transferencia',
      { clase: 'doy', banco: true },
    ],
    [
      'le regrese | les regrese | regrese | le devolvi | les devolvi | devolvi | le abone | les abone | abone | le liquide | ' +
        'les liquide | le di un abono de | le hice un abono de | le acabo de regresar | acabo de regresarle | ' +
        'le acabo de devolver | acabo de devolverle | le termine de pagar | le reembolse | le volvi a abonar | ' +
        'le di un abono | le hice un abono | le regrese el dinero | le devolvi el dinero',
      { clase: 'pago' },
    ],
    [
      'le pague | les pague | pague | le acabo de pagar | acabo de pagarle | tuve que pagarle | le tuve que pagar',
      { clase: 'le_pago' },
    ],
    ['le regale | les regale | regale | le di de regalo | le obsequie', { clase: 'regalo' }],
    [
      'me presto | nos presto | me acaba de prestar | me hizo un prestamo de | me hizo un prestamo | me dio prestado | ' +
        'me dio prestados | me paso prestado | me paso prestados | me adelanto | me fio | me hizo el paro con | ' +
        'me aliviano con | me presto dinero | me volvio a prestar | me hizo el paro | me hizo un paro | me aliviano',
      { clase: 'me_presta' },
    ],
    [
      'me prestaron | nos prestaron | me acaban de prestar | me hicieron un prestamo de | me dieron prestado | ' +
        'me dieron prestados | me fiaron',
      { clase: 'me_presta', impersonal: true },
    ],
    [
      'pedi prestado | pedi prestados | le pedi prestado | le pedi prestados | les pedi prestado | consegui prestado | ' +
        'consegui prestados | recibi un prestamo de | recibi prestados | recibi prestado',
      { clase: 'me_presta', impersonal: true },
    ],
    ['le pedi | pedi | les pedi | consegui', { clase: 'pido' }],
    ['me pidio prestado | me pidio prestados | me pidio | me pidieron prestados', { clase: 'me_pide' }],
    [
      'me regreso | me devolvio | nos regreso | nos devolvio | me abono | me liquido | me dio un abono de | ' +
        'me hizo un abono de | me completo | me dio un abono | me hizo un abono | me acaba de regresar | me acaba de devolver | me termino de pagar | me reembolso',
      { clase: 'me_paga' },
    ],
    ['me regresaron | me devolvieron | me abonaron', { clase: 'me_paga', impersonal: true }],
    ['me pago | nos pago | me acaba de pagar | le cobre', { clase: 'me_pago' }],
    ['me pagaron | cobre | recupere', { clase: 'me_pago', impersonal: true }],
    ['me dio | me paso | me mando | me entrego | me envio | nos dio', { clase: 'me_da' }],
    ['me dieron | me pasaron | me mandaron', { clase: 'me_da', impersonal: true }],
    [
      'me deposito | me transfirio | me hizo una transferencia de | me hizo un deposito de | me hizo un spei de | ' +
        'me acaba de depositar | me acaba de transferir',
      { clase: 'me_da', banco: true },
    ],
    ['me depositaron | me transfirieron', { clase: 'me_da', banco: true, impersonal: true }],
    ['recibi', { clase: 'recibo', impersonal: true }],
    ['me regalo | nos regalo | me dio de regalo', { clase: 'me_regala' }],
    ['un prestamo | el prestamo | prestamo', { clase: 'presto', nominal: true }],
  ] as const
)
  .flatMap(([formas, verbo]) => frases(formas).map((f): readonly [Frase, Verbo] => [f, verbo]))
  .sort((a, b) => b[0].length - a[0].length);

// ——— Cláusulas, marcas y notas ———

/** Lo que te debían: con esto, el dinero que llega es un cobro y no un ingreso. */
const ME_DEBIA = frases(
  'de lo que le preste | de lo que les preste | de lo que le habia prestado | de lo que me debia | de lo que me debe | ' +
    'de lo que me debian | que le preste | que les preste | que le habia prestado | que les habia prestado | que me debia | ' +
    'que me debian | que me debe | que me deben | que le habia fiado | que le fie | que me quedo a deber | que me quedo debiendo | ' +
    'lo que le preste | lo que les preste | lo que me debia | lo que me debe | lo que me debian | lo que le habia prestado | ' +
    'lo que me quedo a deber | de su deuda | su deuda | de lo prestado | lo prestado | del prestamo | el prestamo | ' +
    'de su prestamo | su prestamo | que preste | que habia prestado | de lo que preste | me regreso lo que me debia | ' +
    'me pago lo que me debia | me pago lo que le preste | era lo que me debia | es lo que me debia | es de lo que me debia | ' +
    'era de lo que me debia | me los debia | me lo debia | de lo que me quedo a deber | de los que me debia | ' +
    'de los que le preste | de lo que me quedo debiendo',
);
/** Lo que tú debías: con esto, el dinero que sale paga una deuda y no es un gasto. */
const LE_DEBIA = frases(
  'de lo que me presto | de lo que me habia prestado | de lo que me prestaron | de lo que le debia | de lo que le debo | ' +
    'de lo que les debia | que me presto | que me habia prestado | que me prestaron | que le debia | que le debo | ' +
    'que les debia | que me fio | lo que me presto | lo que le debia | lo que le debo | lo que les debia | ' +
    'lo que me habia prestado | que le quede a deber | que le quede debiendo | lo que le quede a deber | que debia | ' +
    'que le tenia que pagar | que le tenia | de mi deuda | mi deuda | de lo que debo | de lo que debia | lo que debia | ' +
    'del prestamo | el prestamo | le pague lo que le debia | le regrese lo que le debia | le pague lo que me presto | ' +
    'era lo que le debia | es lo que le debia | es de lo que le debia | era de lo que le debia | se los debia | se lo debia | ' +
    'de los que le debia | de los que me presto | de lo que le quede a deber',
);
const PRESTADO = frases(
  'prestado | prestados | prestada | prestadas | de prestamo | como prestamo | en prestamo | en calidad de prestamo | ' +
    'a modo de prestamo | de prestado | en calidad de prestado | fue prestado | fueron prestados | es prestado | ' +
    'son prestados | es un prestamo | fue un prestamo | me los presto | me lo presto | se los preste | se lo preste',
);
const FIADO = frases('fiado | fiados | de fiado');
const REGALADO = frases(
  'de regalo | regalado | regalados | como regalo | por mi cumple | por mi cumpleaños | de cumpleaños | por mi santo | ' +
    'por su cumple | por su cumpleaños | por navidad | de navidad | de domingo | fue un regalo | es un regalo',
);
const ES_INGRESO = frases('es un ingreso | fue un ingreso | es ingreso');
const ES_GASTO = frases('es un gasto | fue un gasto | es gasto');
/** «me pidió 500 prestados y se los di»: ahora sí salió el dinero. */
const SE_LOS_DI = frases(
  'y se los di | y se los preste | y se lo preste | y se los pase | y se los mande | y se los transferi | y se los deposite | ' +
    'y le preste | y si se los preste | y si se los di | se los preste | se los di | si se los preste | si se los di | ' +
    'y se lo di',
);
const POR_BANCO = frases(
  'por spei | por transferencia | por transferencia bancaria | con transferencia | con una transferencia | por el banco | ' +
    'por la app | a su cuenta | por deposito | con un spei | por banca movil | en transferencia | por depositos',
);
const RELLENO = frases(
  'ya | yo | hoy | apenas | ahorita | ahora | tambien | por fin | al fin | fue | fueron | son | eran | eran como | ' +
    'el dinero | la lana | el varo | dinero | lana | una lana | una feria | feria | solo | solamente | nada mas | por ahi de | en total | hace rato | ' +
    'hace un rato | hace ratito | hace un momento | en la mañana | en la tarde | en la noche | pues | la cantidad de | ' +
    'un total de | la suma de | unos | es que | resulta que | completos | completo | sus | mis | los | las | esos | lo | de | ' +
    'por | un abono de | todavia | otros | otro | otra vez | de nuevo | nuevamente | aparte | en eso | entonces | con',
);
/** Palabras que cambian el sentido o el momento: con ellas la frase no es un movimiento ya hecho. */
const NIEGA = new Set(
  'no nunca casi iba voy va vamos quiero quisiera deberia podria puedo si tampoco ni jamas'.split(' '),
);
/** «para el gas», «porque andaba corto», «me los paga el viernes»: se guarda como nota, no cambia nada. */
const EMPIEZA_NOTA = frases(
  'para | porque | ya que | hasta | me los paga | me lo paga | me paga | me los regresa | me lo regresa | me los devuelve | ' +
    'me lo devuelve | me regresa | me devuelve | me los va a pagar | me lo va a pagar | me los va a regresar | me va a pagar | ' +
    'me los pagara | me los regresara | me paga el | que me los paga | que me los va a pagar | que me los regresa | ' +
    'que me los devuelve | y me los paga | y me los regresa | y me los va a pagar | y me los devuelve | y me paga | ' +
    'y me lo paga | y quedo de | y quedo en | quedo de | quedo en | quedamos en | se los pago el | se los pago en | ' +
    'se los regreso el | se los regreso en | se los devuelvo | le pago el | le pago en | que le pago el | que le pago en | ' +
    'y se los pago el | y se los pago en | y le pago el | y le pago en | y se los regreso el | y se los regreso en | ' +
    'y se los devuelvo | dijo que | dice que | por lo de | por lo del | por una emergencia | pero | de emergencia | a pagar | ' +
    'a cuenta | sin intereses | se los tengo que | y se los tengo que | que le tengo que | andaba | es para | era para | y es para | ' +
    'fue para | y era para',
);
/** Una nota con otro movimiento, una tanda o una cuenta dentro ya es otra cosa: mejor no leer. */
const NOTA_PROHIBIDA = new Set(
  (
    'pague gaste compre cobre recibi deposito deposite saque retire preste presto regrese devolvi abone abono tanda ahorro ' +
    'ahorros meta tarjeta mensualidad caja negocio pagaron regresaron devolvio di dio pase mande transferi'
  ).split(' '),
);

interface Piezas {
  verbo?: Verbo;
  monto?: { monto: Centavos; aproximado: boolean };
  quien?: Quien;
  preposicion?: string;
  metodo?: RefCuenta;
  fecha?: string;
  meDebia?: true;
  leDebia?: true;
  prestado?: true;
  fiado?: true;
  regalado?: true;
  ingreso?: true;
  gasto?: true;
  seLosDi?: true;
  /** «los 500», «sus 500»: una cifra de la que ya se había hablado, así que era una deuda. */
  sabida?: true;
  nota?: string;
  /** Por qué se le pagó: «por la pintura», «de la renta». */
  concepto?: { texto: string; palabras: readonly string[] };
}

const DETRAS_NO_VA_NADIE = new Set(['mis', 'sus', 'por', 'los', 'las', 'unos', 'esos', 'otros', 'otro']);
const SALE = new Set<Clase>(['doy', 'presto', 'pago', 'le_pago', 'regalo']);

function leerPiezas(tokens: Tokens, env: Entorno): Piezas | null {
  const l = new Lector(tokens);
  const x: Piezas = {};
  const una = (
    campo: 'meDebia' | 'leDebia' | 'prestado' | 'fiado' | 'regalado' | 'ingreso' | 'gasto' | 'seLosDi',
    f: readonly Frase[],
  ) => {
    if (x[campo] || !l.alguna(...f)) return false;
    x[campo] = true;
    return true;
  };
  const pieza = (): boolean => {
    const inicio = l.marca();
    if (!x.verbo) {
      const v = VERBOS.find(([f]) => l.secuencia(...f));
      if (v) {
        x.verbo = v[1];
        return true;
      }
    }
    if (!x.monto) {
      // «unos 500», «como 500»: leerMonto entiende «como»; «unos» solo dice que no es exacto.
      const unos = l.palabra('unos');
      if (l.palabra('los', 'las', 'sus', 'esos', 'mis')) x.sabida = true;
      const m = leerMonto(l);
      if (m && m.monto > 0) {
        x.monto = { monto: m.monto, aproximado: m.aproximado || unos };
        return true;
      }
      l.volver(inicio);
    }
    const sale = x.verbo ? SALE.has(x.verbo.clase) : true;
    if (x.fecha === undefined) {
      const f = leerFechaRegistro(l, env.hoy);
      if (f !== null) {
        x.fecha = f;
        return true;
      }
    }
    if (x.verbo) {
      if (una('seLosDi', SE_LOS_DI)) return true;
      // «me regresó 300 de los 500 que le presté»: los 500 son el total; lo que llegó son 300.
      if (x.monto && (l.secuencia('de', 'los') || l.secuencia('de', 'las'))) {
        const total = leerMonto(l);
        if (total && total.monto >= x.monto.monto && l.ver() === 'que') return true;
      }
      l.volver(inicio);
      if (sale ? una('leDebia', LE_DEBIA) : una('meDebia', ME_DEBIA)) {
        // «los 500 que le presté a Juan», «lo que me debía Juan»
        if (!x.quien) {
          const p = l.marca();
          l.palabra('a');
          const q = leerQuien(l, env);
          if (q) x.quien = q;
          else l.volver(p);
        }
        return true;
      }
      if (una('ingreso', ES_INGRESO) || una('gasto', ES_GASTO)) return true;
    }
    if (una('prestado', PRESTADO) || una('fiado', FIADO) || una('regalado', REGALADO)) return true;
    if (!x.metodo) {
      if (l.alguna(...POR_BANCO)) {
        x.metodo = { tipo: 'debito' };
        return true;
      }
      const m = env.metodo(l);
      if (m) {
        x.metodo = m;
        return true;
      }
      // «de mi cuenta de BBVA» / «desde Mercado Pago» al salir; «a mi cuenta de BBVA» al llegar.
      if (sale ? l.palabra('de', 'desde') : l.palabra('a', 'en', 'al')) {
        const ref = env.alias(l, ['debito', 'efectivo']);
        if (ref) {
          x.metodo = ref;
          return true;
        }
        if (!sale && l.alguna(['mi', 'cuenta'], ['la', 'cuenta'])) {
          x.metodo = { tipo: 'debito' };
          return true;
        }
        l.volver(inicio);
      }
    }
    if (!x.quien) {
      const preposicion = l.palabra('a', 'al', 'de', 'del', 'con', 'para') ? (l.t[l.pos - 1] ?? '') : '';
      const q = leerQuien(l, env, preposicion === 'al' || preposicion === 'del');
      // «mis vacaciones», «por la luz»: lo que sigue a un posesivo suelto o a «por» no es alguien.
      const suelta = preposicion === '' && DETRAS_NO_VA_NADIE.has(l.t[inicio - 1] ?? '');
      if (q && !suelta && preposicionCabe(preposicion, x)) {
        x.quien = q;
        x.preposicion = preposicion;
        return true;
      }
      l.volver(inicio);
    }
    // Por qué se le pagó: va al final y se queda con el resto de la frase.
    if (x.verbo?.clase === 'le_pago' && x.quien && x.monto && l.palabra('por', 'de', 'del')) {
      const desde = l.marca();
      const palabras = l.t.slice(desde);
      if (
        palabras.length > 0 &&
        palabras.length <= 6 &&
        palabras.every(esPalabraDeNota) &&
        !tieneCifra(palabras)
      ) {
        x.concepto = { texto: l.original(desde, l.largo), palabras };
        l.volver(l.largo);
        return true;
      }
      l.volver(inicio);
    }
    if (x.verbo && x.nota === undefined && l.alguna(...EMPIEZA_NOTA)) {
      const resto = l.t.slice(inicio);
      if (
        resto.length <= 16 &&
        !tieneCifra(resto) &&
        resto.every(
          (p, i) => esPalabraDeNota(p) || (i < 6 && /^(pago|regreso)$/.test(p) && resto[0] !== 'para'),
        )
      ) {
        x.nota = l.original(inicio, l.largo).replace(/^y /, '');
        l.volver(l.largo);
        return true;
      }
      l.volver(inicio);
    }
    return l.alguna(...RELLENO);
  };
  while (!l.fin) {
    if (NIEGA.has(l.ver() ?? '')) {
      // «sí, se los presté» como respuesta; cualquier otra negación o futuro no es un movimiento hecho.
      if (!(l.ver() === 'si' && l.ver(1) !== undefined && x.verbo && una('seLosDi', SE_LOS_DI))) return null;
      continue;
    }
    const antes = l.marca();
    if (!pieza() || l.pos === antes) return null;
  }
  return x;
}

const esPalabraDeNota = (p: string) => !NOTA_PROHIBIDA.has(p);

/** «a» y «para» llevan el dinero hacia la persona; «de» y «con» lo traen. */
function preposicionCabe(preposicion: string, x: Piezas): boolean {
  const clase = x.verbo?.clase;
  if (preposicion === '') return true;
  if (clase === undefined) return preposicion === 'a' || preposicion === 'al' || preposicion === 'de';
  if (x.verbo?.nominal) return ['a', 'al', 'para', 'de', 'del'].includes(preposicion);
  if (SALE.has(clase)) return ['a', 'al'].includes(preposicion);
  if (clase === 'pido') return preposicion !== 'para';
  if (x.verbo?.impersonal) return ['de', 'del', 'con', 'a', 'al'].includes(preposicion);
  return clase === 'me_pago' && ['a', 'al'].includes(preposicion);
}

/** Qué movimiento es, o `null` si las piezas no lo deciden. */
function tipoDe(x: Piezas, verbo: Verbo): Movimiento['tipo'] | 'regalo_recibido' | null {
  const { clase } = verbo;
  const sale = SALE.has(clase);
  // Dos señales que se contradicen: mejor no leer.
  if (x.regalado && (x.prestado || x.meDebia || x.leDebia)) return null;
  if (x.ingreso && (sale || x.meDebia || x.prestado)) return null;
  if (x.gasto && (!sale || x.leDebia || x.prestado)) return null;
  if (verbo.nominal) {
    if (x.preposicion === 'a' || x.preposicion === 'al' || x.preposicion === 'para')
      return 'prestamo_otorgado';
    if (x.preposicion === 'de' || x.preposicion === 'del') return x.quien ? 'prestamo_recibido' : null;
    return null;
  }
  switch (clase) {
    case 'presto':
      return x.leDebia || x.gasto || x.regalado ? null : 'prestamo_otorgado';
    case 'doy':
      if (x.leDebia) return x.prestado || x.fiado ? null : 'pago_prestamo';
      if (x.prestado || x.fiado) return 'prestamo_otorgado';
      return 'gasto';
    case 'pago':
      return x.prestado || x.gasto || x.regalado ? null : 'pago_prestamo';
    case 'le_pago':
      if (x.leDebia) return 'pago_prestamo';
      if (x.prestado || x.fiado) return null;
      return x.gasto || x.quien?.oficio || x.concepto ? 'gasto' : null;
    case 'regalo':
      return x.leDebia || x.prestado ? null : 'gasto';
    case 'me_presta':
      return x.meDebia || x.ingreso || x.regalado ? null : 'prestamo_recibido';
    case 'pido':
      return x.prestado ? 'prestamo_recibido' : null;
    case 'me_pide':
      return x.seLosDi ? 'prestamo_otorgado' : null;
    case 'me_paga':
      return x.prestado || x.regalado ? null : x.ingreso ? 'ingreso' : 'cobro_prestamo';
    case 'me_pago':
      if (x.meDebia) return 'cobro_prestamo';
      if (x.ingreso) return 'ingreso';
      // «Juan ya me pagó los 500»: esos 500 ya se los habías prestado. De quien te da trabajo puede ser tu sueldo.
      return x.sabida && !x.gasto && x.quien && !x.quien.daTrabajo ? 'cobro_prestamo' : null;
    case 'recibo':
    case 'me_da':
      if (x.meDebia) return x.prestado ? null : 'cobro_prestamo';
      if (x.prestado || x.fiado) return 'prestamo_recibido';
      if (x.regalado) return 'regalo_recibido';
      return x.ingreso ? 'ingreso' : null;
    case 'me_regala':
      return x.meDebia || x.prestado ? null : 'regalo_recibido';
  }
}

const PREGUNTA_MONTO: Partial<Record<Movimiento['tipo'], (q: string) => string>> = {
  prestamo_otorgado: (q) => `¿Cuánto le prestaste a ${q}?`,
  prestamo_recibido: (q) => `¿Cuánto te prestó ${q}?`,
  cobro_prestamo: (q) => `¿Cuánto te pagó ${q}?`,
  pago_prestamo: (q) => `¿Cuánto le pagaste a ${q}?`,
};
const PREGUNTA_QUIEN: Partial<Record<Movimiento['tipo'], string>> = {
  prestamo_otorgado: '¿A quién le prestaste?',
  prestamo_recibido: '¿Quién te prestó?',
  cobro_prestamo: '¿Quién te pagó?',
  pago_prestamo: '¿A quién le pagaste?',
};

/** «hermana» → «tu hermana»; un nombre propio va tal cual, con mayúscula. */
function nombrar(contraparte: string): string {
  const [primera = ''] = contraparte.split(' ');
  const plana = primera.normalize('NFD').replace(/\p{Mn}/gu, '');
  if (FAMILIA.has(plana) || RELACIONES.has(primera)) return `tu ${contraparte}`;
  return contraparte.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

/** La palabra que va antes de la persona en la frase («un amigo» → «un»). */
function articuloDe(tokens: Tokens, contraparte: string): string {
  const [primera = ''] = contraparte.toLowerCase().split(' ');
  const i = tokens.o.findIndex((p) => p.toLowerCase() === primera);
  return i > 0 ? (tokens.t[i - 1] ?? '') : '';
}

export function esPersonaSegura(quien: Quien, env: Entorno): boolean {
  const plana = quien.contraparte
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '');
  const [primera = ''] = plana.split(' ');
  return (
    quien.familiar ||
    quien.oficio === true ||
    RELACIONES.has(primera) ||
    NOMBRES_DE_PILA.has(primera) ||
    env.esNombreConocido([primera])
  );
}

function leerUno(tokens: Tokens, env: Entorno): Interpretacion | null {
  const x = leerPiezas(tokens, env);
  if (!x?.verbo) return null;
  const { verbo, quien } = x;
  // Pedir prestado no es prestar: se pregunta antes de anotar que salió dinero.
  if (verbo.clase === 'me_pide' && quien && x.monto && !x.seLosDi && !x.nota)
    return {
      intencion: 'aclarar',
      motivo: 'tipo_ambiguo',
      pregunta: `¿Se los prestaste a ${nombrar(quien.contraparte)}?`.slice(0, 120),
      opciones: ['Sí, se los presté'],
    };
  const tipo = tipoDe(x, verbo);
  if (tipo === null) return null;
  const prestamo = tipo !== 'gasto' && tipo !== 'ingreso' && tipo !== 'regalo_recibido';
  // Un regalo o un ingreso de alguien lo leen sus producciones; aquí solo con la persona dicha.
  if (!quien) {
    // «pagué 500», «di 500», «cobré 500»: no hablan de una persona.
    if (!prestamo || !x.monto || x.preposicion !== undefined) return null;
    const pregunta = PREGUNTA_QUIEN[tipo as Movimiento['tipo']];
    if (!pregunta || !(verbo.clase === 'presto' || verbo.clase === 'me_presta' || x.prestado || x.meDebia))
      return null;
    return { intencion: 'aclarar', motivo: 'referencia_ambigua', pregunta };
  }
  // «di 500 a Juan» sin «le» sí es de una persona; «mandé 500 a Juan» igual. Un cliente del fiado lo decide la nube.
  if (tipo === 'gasto' && quien.cliente) return null;
  if (!x.monto) {
    // «me prestaron un libro»: sin cifra, solo se pregunta por alguien que seguro es persona.
    if (/^(?:un|una)$/.test(articuloDe(tokens, quien.contraparte)) && !esPersonaSegura(quien, env))
      return null;
    const pregunta = PREGUNTA_MONTO[tipo as Movimiento['tipo']]?.(nombrar(quien.contraparte));
    return pregunta && pregunta.length <= 120 && !x.nota
      ? { intencion: 'aclarar', motivo: 'monto_faltante', pregunta }
      : null;
  }
  const palabrasDeMas = x.concepto?.palabras ?? [];
  const { categorias } = buscarEnDiccionario(palabrasDeMas);
  const [unica] = categorias;
  let categoria: Movimiento['categoria'];
  if (tipo === 'gasto') {
    if (verbo.clase === 'regalo' || x.regalado) categoria = 'regalos';
    else if (x.concepto) categoria = categorias.size === 1 ? unica : undefined;
    else if (quien.familiar) categoria = 'apoyo_familiar';
    // «le di 500 a Juan para la renta»: ¿ayuda o tu parte de la renta? No se adivina.
    else if (
      x.nota !== undefined &&
      buscarEnDiccionario(
        x.nota
          .normalize('NFD')
          .replace(/\p{Mn}/gu, '')
          .split(' '),
      ).categorias.size > 0
    )
      return null;
  }
  const fiado = verbo.fiado === true || x.fiado === true;
  const negocio = env.negocio && prestamo && (quien.cliente || (tipo === 'prestamo_otorgado' && fiado));
  const cuenta: RefCuenta | undefined = x.metodo ?? (verbo.banco ? { tipo: 'debito' } : undefined);
  const sale = SALE.has(verbo.clase) || verbo.clase === 'me_pide';
  // Prestar o cobrar con una tarjeta de crédito no existe como movimiento simple.
  if (!sale && (cuenta?.tipo === 'credito' || cuenta?.tipo === 'tarjeta')) return null;
  const nota = x.concepto?.texto ?? x.nota;
  // «le mandé 500 a mi tía, dijo que luego me los paga»: suena a préstamo, no se registra como gasto.
  if (
    tipo === 'gasto' &&
    nota &&
    /\b(?:pag[ao]n?|regresan?|devuelve|pr[eé]stamo|prestad[oa]s?)\b/i.test(nota)
  )
    return null;
  const comunes = {
    monto: x.monto.monto,
    fecha: x.fecha ?? env.hoy,
    ...(x.monto.aproximado ? { aproximado: true as const } : {}),
  };
  let movimiento: Movimiento;
  if (tipo === 'regalo_recibido' || tipo === 'ingreso') {
    movimiento = {
      tipo: 'ingreso',
      ...comunes,
      descripcion: tipo === 'ingreso' ? `Pago de ${quien.contraparte}` : `Regalo de ${quien.contraparte}`,
      ...(tipo === 'regalo_recibido' ? { categoria: 'regalo_recibido' as const } : {}),
      ...(cuenta ? { destino: cuenta } : {}),
    };
  } else {
    movimiento = {
      tipo,
      ...comunes,
      ...(nota && nota.length <= 120 ? { descripcion: nota } : {}),
      ...(categoria ? { categoria } : {}),
      contraparte: quien.contraparte,
      ...(negocio ? { espacio: 'negocio' as const } : {}),
      ...(tipo === 'gasto' ? { origen: cuenta ?? { tipo: 'desconocido' as const } } : {}),
      ...(tipo !== 'gasto' && cuenta ? (sale ? { origen: cuenta } : { destino: cuenta }) : {}),
    };
  }
  return { intencion: 'registrar', movimientos: [movimiento] };
}

/**
 * «le presté 500 a Juan y 300 a Pedro»: cada parte debe ser un movimiento completo; la segunda hereda el verbo de la
 * primera si no trae el suyo.
 */
function leerVarios(tokens: Tokens, env: Entorno): Interpretacion | null {
  const verbo = VERBOS.find(([f]) => f.every((p, k) => tokens.t[k] === p))?.[0] ?? [];
  for (let i = 3; i < tokens.t.length - 2; i++) {
    if (tokens.t[i] !== 'y') continue;
    const parte = (a: number, b: number, antes: Frase = []): Tokens => ({
      t: [...antes, ...tokens.t.slice(a, b)],
      o: [...antes, ...tokens.o.slice(a, b)],
      c: [...antes, ...tokens.c.slice(a, b)],
    });
    const primera = leerUno(parte(0, i), env);
    if (primera?.intencion !== 'registrar') continue;
    const n = tokens.t.length;
    const segunda =
      leerUno(parte(i + 1, n), env) ?? (verbo.length > 0 ? leerUno(parte(i + 1, n, verbo), env) : null);
    if (segunda?.intencion !== 'registrar') continue;
    return { intencion: 'registrar', movimientos: [...primera.movimientos, ...segunda.movimientos] };
  }
  return null;
}

export function personas(tokens: Tokens, env: Entorno): Interpretacion | null {
  const limpios = tokens.t.includes(SEP) ? sinSeparadores(tokens) : tokens;
  if (limpios.t.length < 3 || limpios.t.length > 40) return null;
  return leerUno(limpios, env) ?? leerVarios(limpios, env);
}
