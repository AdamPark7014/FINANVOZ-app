/**
 * La plática sigue (docs/06-NLU.md §15.5): qué hacer con lo que se dice mientras hay una pregunta abierta. Casi
 * siempre es la respuesta («50», «creo que fueron 50», «a mi hermana»), pero también puede ser «no me acuerdo»,
 * «olvídalo», «hola» o una frase completa de otro tema; y la pregunta no debe tragárselas ni perderse por ellas.
 *
 * Puro: sin reloj ni red. Nunca registra en logs lo dicho (regla 9).
 */
import { leerCharla } from './charla';
import type { ContextoInterprete } from './contexto';
import type { Interpretacion } from './esquema';
import { leerConfirmacion } from './pasos/confirmacion';
import { interpretarReglas } from './reglas';
import { buscarEnDiccionario } from './reglas/diccionario';
import { Entorno } from './reglas/entorno';
import { Lector } from './reglas/lector';
import { interpretarMonto } from './reglas/monto-dictado';
import { SEP, tokenizar } from './reglas/tokens';

export type LecturaRespuesta =
  /** Contesta la pregunta; `texto` va sin muletillas («pues creo que fueron 50» → «como 50»). */
  | { readonly tipo: 'respuesta'; readonly texto: string }
  /** «cancela», «olvídalo», «mejor no»: ya no quiere contestar. */
  | { readonly tipo: 'abandona' }
  /** «no sé», «no me acuerdo», «luego te digo»: la pregunta sigue abierta. */
  | { readonly tipo: 'no_sabe' }
  /** «hola», «gracias», «¿mande?»: se contesta y la pregunta sigue abierta. */
  | { readonly tipo: 'charla' }
  /** Otra frase, completa por sí sola: se atiende y luego se retoma la pregunta. */
  | { readonly tipo: 'otra' }
  /** Repitió la frase, ya completa («compré unos tacos de 50»): vale esa y la pregunta se cierra. */
  | { readonly tipo: 'completa' };

export interface PreguntaEnCurso {
  /** Lo que se había dicho cuando se preguntó; ausente si la pregunta es de un formulario conversado. */
  readonly frase?: string;
  /** La pregunta espera una cifra. */
  readonly deMonto?: boolean;
}

/** Sin acentos ni mayúsculas y del mismo largo, para recortar la frase original por posición. */
const plano = (s: string) =>
  Array.from(s, (c) => c.normalize('NFD').charAt(0).toLowerCase())
    .join('')
    .replace(/[.,;:¿?¡!«»"]/g, ' ');

const compacto = (s: string) => plano(s.normalize('NFC')).replace(/\s+/g, ' ').trim();

const ABANDONA =
  /^(?:no |ya |mejor |pues |ay )*(?:cancel(?:a|alo|ar)|olvida(?:lo|te)?|deja(?:lo|la)(?: asi)?|ya no|no importa|mejor no|nada|ningun[oa]|equis|borra(?:lo|la)?|quita(?:lo|la)?|no l[oa] (?:guardes|registres|anotes|apuntes)|ignora(?:lo|la)?|siempre no|ahorita no|no quiero|detente)(?: (?:por favor|porfa|gracias|ya|mejor|asi|eso))*$/;
const NO_SABE =
  /^(?:pues |ay |ah |mmm+ |la verdad )*(?:no (?:lo )?se|no me acuerdo|no (?:lo )?recuerdo|ni idea|quien sabe|no (?:lo )?tengo(?: a la mano)?|(?:luego|despues|al rato|ahorita)(?: te (?:digo|aviso))?|dejame ver|dejame checar|espera(?:me|te)?|no estoy segur[oa]|ya no me acuerdo)(?: (?:bien|exacto|ahorita|la verdad|cuanto(?: fue| costo| costaron)?|de cuanto fue))*$/;
/** Muletillas y dudas antes de la respuesta; las que dudan dejan la cifra como aproximada. */
const MULETILLA =
  /^(?:pues|e+h*|ah|mm+|este(?! (?:mes|ano|fin|lunes|martes|miercoles|jueves|viernes|sabado|domingo))|bueno|a ver|ay|oye|ok|perdon|ya me acorde|ya|si|fijate que)\s+/;
const DUDA =
  /^(?:no (?:me acuerdo|se|recuerdo)(?: bien)?(?: pero)?|(?:yo )?creo(?: que)?|me parece(?: que)?|(?:yo )?calculo(?: que)?|a lo mejor|tal vez|quizas?|han de haber sido)\s+/;
const NUMERO =
  '(?:\\$|\\d|un |uno|una |dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci|veint|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|quinient|sete|nove|mil|medio|como |casi |unos |aproximad|mas o menos)';
/** «me costaron 50», «gasté 50», «en total fueron 50»: el verbo sobra, la pregunta ya dice de qué. */
const VERBO_CIFRA = new RegExp(
  `^(?:(?:en )?total(?: de)?|(?:me |nos |le |les |se l[oae]s? )?(?:fue|fueron|son|era|eran|es|costo|costaron|salio|salieron|cobraron|cobro|gaste|gastamos|pague|pagamos|di|dimos|preste|puse|pusimos|pagaron|dieron|deposita?ron|cuesta|cuestan|vale|valen)(?: (?:en|de|como en))?)\\s+(?=${NUMERO})`,
);
const COLA = /\s+(?:nada mas|no mas|nomas|por favor|porfa|creo|creo yo|me parece)\s*$/;
const COLA_DUDA = /(?:creo|creo yo|me parece)\s*$/;
/** La frase trae su propio verbo de movimiento: puede ser otra completa. */
const VERBO_PROPIO =
  /^(?:y |tambien |ayer |hoy |ah )*(?:me |le |les |nos )?(?:gaste|pague|compre|preste|cobre|retire|saque|transferi|deposite|deposita?ron|pagaron|dieron|invite|di|recibi|vendi|ahorre|abone)\b/;
const PREGUNTA_O_ORDEN =
  /^(?:cuanto|cuanta|cuantos|cuantas|cuando|que (?!la|el|los|las)|cual|cuales|quien|quienes|donde|por que|como (?:voy|vas|va|estoy|esta|van)|puedo|abre|abreme|muestrame|ensename|llevame|dime|recuerdame)\b/;

function limpiar(dicho: string, deMonto: boolean): string {
  let resto = dicho.normalize('NFC').trim();
  let duda = false;
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const p = plano(resto);
    const d = DUDA.exec(p);
    const m = d ?? MULETILLA.exec(p) ?? (deMonto ? VERBO_CIFRA.exec(p) : null);
    // Una muletilla sola no se recorta: «sí» o «ya» pueden ser toda la respuesta.
    if (!m || p.slice(m[0].length).trim() === '') break;
    if (d) duda = true;
    resto = resto.slice(m[0].length).replace(/^[\s,.;:]+/, '');
  }
  const cola = COLA.exec(plano(resto));
  if (cola && cola.index > 0) {
    if (COLA_DUDA.test(cola[0])) duda = true;
    resto = resto.slice(0, cola.index);
  }
  resto = resto.replace(/[\s,.;:]+$/, '');
  return duda && deMonto && new RegExp(`^(?!como )${NUMERO}`).test(plano(resto)) ? `como ${resto}` : resto;
}

const concluye = (i: Interpretacion | null): i is Interpretacion =>
  i !== null && i.intencion !== 'aclarar' && i.intencion !== 'fuera_de_alcance';

/** ¿Las dos frases hablan de lo mismo? Comparten una palabra de cuatro letras o más que no es cifra ni verbo. */
function mismaCosa(a: string, b: string): boolean {
  const de = (s: string) =>
    new Set(
      compacto(s)
        .split(' ')
        .filter((p) => p.length >= 4 && !/^(?:gaste|pague|compre|preste|pesos|unos|unas|para|ayer)$/.test(p)),
    );
  const otras = de(b);
  return [...de(a)].some((p) => otras.has(p));
}

/** Qué es lo que se dijo con una pregunta abierta. `contexto` puede traer el turno anterior (la aclaración). */
export function leerRespuesta(
  dicho: string,
  pregunta: PreguntaEnCurso,
  contexto: ContextoInterprete,
): LecturaRespuesta {
  const c = compacto(dicho);
  if (ABANDONA.test(c) || leerConfirmacion(dicho)?.tipo === 'no') return { tipo: 'abandona' };
  if (NO_SABE.test(c)) return { tipo: 'no_sabe' };
  const texto = limpiar(dicho, pregunta.deMonto === true);
  const respuesta = { tipo: 'respuesta', texto } as const;
  const { anterior: _anterior, ...sinAnterior } = contexto;
  void _anterior;
  const propia = VERBO_PROPIO.test(c);
  // Pegada a lo de antes ya dice algo completo: es la respuesta («unos tenis de 1,200» tras «¿me alcanza?»).
  if (pregunta.frase !== undefined) {
    const unida = unirRespuesta(pregunta.frase, texto, contexto);
    const conclusion = interpretarReglas(unida, contexto);
    if (concluye(conclusion) && (!propia || !concluye(interpretarReglas(dicho, sinAnterior))))
      return respuesta;
  }
  const sola = interpretarReglas(dicho, sinAnterior);
  if (concluye(sola)) {
    // «Nu» o «Luis» pueden nombrar algo; solo cuenta como otra frase lo que dice algo por su cuenta.
    if (sola.intencion !== 'registrar') return { tipo: 'otra' };
    return pregunta.frase !== undefined && mismaCosa(pregunta.frase, dicho)
      ? { tipo: 'completa' }
      : { tipo: 'otra' };
  }
  if (leerCharla(dicho)) return { tipo: 'charla' };
  if (/^\s*¿|\?\s*$/.test(dicho) || PREGUNTA_O_ORDEN.test(c)) return { tipo: 'otra' };
  return respuesta;
}

const SOLO_CIFRA = (s: string) => interpretarMonto(s, { admiteCero: false }) !== null;
/** «… con la tarjeta», «pagué la tarjeta, 1500»: dice que fue una tarjeta, pero no cuál. */
const TARJETA_SIN_NOMBRE = /\b(la|mi|una) tarjeta(?: de credito)?(?=\s*(?:,|$|\$?\d))/;

/** Una cuenta dicha y nada más («la Nu», «con la Nu», «fue la de BBVA»): cómo nombrarla. */
function soloCuenta(texto: string, contexto: ContextoInterprete): string | null {
  const m = /^(?:fue |con |de )*(?:la (?:de )?|el |mi )?(.+)$/i.exec(texto.trim());
  const nombre = m?.[1];
  if (!nombre) return null;
  const l = new Lector(tokenizar(`la ${nombre}`));
  const ref = new Entorno(contexto).alias(l);
  return ref?.alias !== undefined && l.fin ? nombre : null;
}

/**
 * La frase de antes con la respuesta, lista para interpretarse: «Le presté 500» + «a mi hermana» → «Le presté 500, a mi
 * hermana»; «50» + «en tacos» → «tacos 50»; «Gasté 300 con la tarjeta» + «la Nu» → «Gasté 300 con la Nu».
 */
export function unirRespuesta(frase: string, respuesta: string, contexto: ContextoInterprete): string {
  const previa = frase.normalize('NFC');
  // «Gasté 50 pesos» + «en tacos» → «gasté 50 pesos en tacos».
  if (GASTO_SIN_COSA.test(compacto(previa)) && !SOLO_CIFRA(respuesta)) {
    const cosa = respuesta.replace(/^(?:(?:fue|fueron|era|eran)\s+)?(?:(?:en|de|para|por)\s+)?/i, '');
    return `${previa.replace(/[\s,.;:]+$/, '')} en ${cosa === '' ? respuesta : cosa}`;
  }
  if (SOLO_CIFRA(previa) && !SOLO_CIFRA(respuesta)) {
    const cosa = respuesta.replace(/^(?:(?:fue|fueron|era|eran)\s+)?(?:(?:en|de|para|por)\s+)?/i, '');
    return `${cosa === '' ? respuesta : cosa} ${previa}`;
  }
  const cuenta = soloCuenta(respuesta, contexto);
  const hueco = cuenta === null ? null : TARJETA_SIN_NOMBRE.exec(plano(previa).replace(/ {2}/g, ', '));
  if (cuenta !== null && hueco)
    return `${previa.slice(0, hueco.index)}la ${cuenta}${previa.slice(hueco.index + hueco[0].length)}`;
  const meses = A_MESES_SIN_CUANTOS.exec(previa);
  const cuantos = meses === null ? null : interpretarMonto(MESES_DICHOS(respuesta), { admiteCero: false });
  if (meses && cuantos !== null && cuantos.centavos >= 200 && cuantos.centavos <= 6_000)
    return `${previa.slice(0, meses.index)}a ${Math.round(cuantos.centavos / 100)} meses${previa.slice(meses.index + meses[0].length)}`;
  const unida = `${previa}, ${respuesta}`;
  // «¿Cuánto gasté?» + «en comida»: la pregunta completa es «¿Cuánto gasté en comida?».
  if (/\?\s*$/.test(previa) && interpretarReglas(unida, contexto) === null) {
    const { anterior: _anterior, ...sinAnterior } = contexto;
    void _anterior;
    const seguida = `${previa.replace(/\s*\?\s*$/, '')} ${respuesta}?`;
    if (interpretarReglas(seguida, sinAnterior) !== null) return seguida;
  }
  return unida;
}

/** «gasté 50», «pagué 50 pesos»: se sabe cuánto, falta en qué. */
const GASTO_SIN_COSA =
  /^(?:ya |hoy |ayer |antier )*(?:me )?(?:gaste|pague) \$?\d[\d ,.]*(?: mil)?(?: pesos| varos)?$/;

/** «a meses» sin decir cuántos: nadie lo adivina, se pregunta. */
const A_MESES_SIN_CUANTOS = /\ba meses\b/i;
const MESES_DICHOS = (r: string) => r.replace(/^\s*(?:a|en|son|fueron)\s+/i, '').replace(/\s*meses?.*$/i, '');

const COBRO_SIN_CIFRA =
  /^(?:ya |hoy |ayer )*(?:me (?:pagaron|depositaron)|cobre)(?: (?:hoy|ayer|ya|la quincena|mi quincena|el sueldo|mi sueldo))*$/;

const CAMBIO_PERSONA =
  /^(?:no |ah no |perdon |digo |mejor dicho )*(?:(?:se l[oa]s? (?:preste|di|pague)|fue|era|es|son) )?(?:a|con|para|de|por) (.+)$/;

/** «no, fue a mi hermano», «perdón, a Luis» ante la tarjeta de un préstamo: con quién fue. `null` si no lo dice. */
export function leerOtraPersona(dicho: string, contexto: ContextoInterprete): string | null {
  const quien = CAMBIO_PERSONA.exec(compacto(dicho))?.[1];
  if (!quien) return null;
  const { anterior: _anterior, ...sinAnterior } = contexto;
  void _anterior;
  const i = interpretarReglas(`le preste 100 a ${quien}`, sinAnterior);
  const [m, otro] = i?.intencion === 'registrar' ? i.movimientos : [];
  return m && !otro && m.tipo === 'prestamo_otorgado' && m.monto === 10_000 && !m.descripcion
    ? (m.contraparte ?? null)
    : null;
}

/** A lo más estas palabras para tomar lo dicho como el nombre de una cosa suelta. */
const PALABRAS_DE_UNA_COSA = 3;

/**
 * Un pedazo de frase que pide preguntar lo que falta en vez de darse por no entendido: «tacos» → «¿Cuánto fue?»;
 * «50» → «¿En qué fueron los $50?»; «gasté 300 con la tarjeta» → «¿Con cuál tarjeta?». `null` si no es un pedazo así.
 */
export function preguntarPorFragmento(
  texto: string,
  contexto: ContextoInterprete,
): Extract<Interpretacion, { intencion: 'aclarar' }> | null {
  const t = tokenizar(texto).t.filter((p) => p !== SEP);
  if (t.length === 0 || /[¿?]/.test(texto)) return null;
  const cifra = interpretarMonto(texto, { admiteCero: false });
  if (cifra !== null && cifra.centavos > 0)
    return { intencion: 'aclarar', motivo: 'tipo_ambiguo', pregunta: '¿De qué fue esa cantidad?' };
  if (GASTO_SIN_COSA.test(compacto(texto)))
    return { intencion: 'aclarar', motivo: 'tipo_ambiguo', pregunta: '¿En qué lo gastaste?' };
  const cosa = t.filter((p) => !/^(?:un|una|unos|unas|el|la|los|las|de|en)$/.test(p));
  if (cosa.length > 0 && cosa.length <= PALABRAS_DE_UNA_COSA) {
    const { categorias, cubiertas } = buscarEnDiccionario(cosa);
    if (categorias.size > 0 && cubiertas.every(Boolean))
      return { intencion: 'aclarar', motivo: 'monto_faltante', pregunta: '¿Cuánto fue?' };
  }
  if (COBRO_SIN_CIFRA.test(compacto(texto)))
    return { intencion: 'aclarar', motivo: 'monto_faltante', pregunta: '¿Cuánto te pagaron?' };
  if (
    A_MESES_SIN_CUANTOS.test(texto) &&
    /\d/.test(texto) &&
    /^(?:compre|gaste|pague|saque|me compre)\b/.test(compacto(texto))
  )
    return {
      intencion: 'aclarar',
      motivo: 'referencia_ambigua',
      pregunta: '¿A cuántos meses?',
      opciones: ['3', '6', '12', '18'],
    };
  const tarjetas = (contexto.cuentas ?? []).filter((c) => c.tipo === 'credito');
  if (tarjetas.length > 1 && VERBO_PROPIO.test(compacto(texto)) && /\d/.test(texto)) {
    const conComas = texto.normalize('NFC').replace(/\s*,\s*/g, ', ');
    if (TARJETA_SIN_NOMBRE.test(plano(conComas).replace(/ {2}/g, ', ')))
      return {
        intencion: 'aclarar',
        motivo: 'referencia_ambigua',
        pregunta: '¿Con cuál tarjeta?',
        opciones: tarjetas.slice(0, 4).flatMap((c) => c.alias.slice(0, 1)),
      };
  }
  return null;
}
