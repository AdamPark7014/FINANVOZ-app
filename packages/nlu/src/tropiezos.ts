/**
 * Tropiezos del dictado (docs/06-NLU.md §9.17): muletillas («eh», «o sea»), palabras repetidas («le presté le presté») y
 * correcciones al vuelo («200, no, perdón, 300»; «con la Nu, digo, con BBVA»). Devuelve la frase limpia, o `null` si no
 * había nada que limpiar. Lo que se entienda de la frase limpia siempre se confirma antes de guardarse.
 */
const N = String.raw`(?:\$?\d[\d,.]*|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|diecis[eé]is|diecisiete|dieciocho|diecinueve|veinte|veinti[a-zéóú]+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|[a-z]+cient[oa]s|quinient[oa]s|mil)`;
const CIFRA = String.raw`${N}(?: (?:y )?${N})*(?: pesos)?`;
const PERDON = String.raw`,? (?:no,? (?:perd[oó]n|digo|espera|son|fueron|eran)|perd[oó]n|digo|mejor dicho|corrijo|quise decir|es decir|no no)(?:,? (?:no|son|fueron|eran|digo))*,? `;
/** «200, no, perdón, 300»: vale la última. */
const CIFRA_CORREGIDA = new RegExp(
  String.raw`(?<![\p{L}\d])${CIFRA}${PERDON}(?=${CIFRA}(?![\p{L}\d]))`,
  'giu',
);
/** «con la Nu, digo, con BBVA», «a Juan, perdón, a Pedro»: vale lo que se dijo después de la misma palabra. */
const PIEZA_CORREGIDA = new RegExp(
  String.raw`(?<!\p{L})(con|en|de|desde|a|al|para)( (?!\d)[^\s,]+){1,3}?${PERDON}(?=(?:\1|a|al|en|con) )`,
  'giu',
);
const DIA_CORREGIDO = new RegExp(
  String.raw`(?<!\p{L})(?:hoy|ayer|antier|anteayer|el (?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo))${PERDON}(?=(?:hoy|ayer|antier|anteayer|el (?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo))(?!\p{L}))`,
  'giu',
);
const MULETILLA =
  /(?<!\p{L})(?:e+h+|e+m+|m{2,}|a+h+|u+m+|o sea(?: que)?|a ver|este+(?=,? (?:que|de|en|con|a|le|les|me|un|una|unos|unas|el|la|los|las|pues|ayer|hoy|gast[eé]|pagu[eé]|compr[eé])(?!\p{L}))|este+(?=,? \d)|es que|pues|f[ií]jate que|la verdad|c[oó]mo se llama)(?!\p{L}),?/giu;
const INICIO =
  /^(?:(?:oye|oiga|mira|bueno|pues|ok|okey|entonces|hola|finanvoz|an[oó]tame que|anota que|apunta que|registra que|te cuento que),? )+/iu;

const espacios = (s: string) =>
  s
    .replace(/\s+/gu, ' ')
    .replace(/ ,/g, ',')
    .replace(/(?:, ?){2,}/g, ', ')
    .replace(/^[, ]+|[, ]+$/gu, '');

/** «le presté le presté 500 a a mi hermana» → «le presté 500 a mi hermana». «Cien, cien» también es una sola vez. */
function sinRepetir(frase: string): string {
  const p = frase.split(' ');
  const clave = (x: string | undefined) => x?.toLowerCase().replace(/[,.]+$/, '');
  for (let largo = 4; largo >= 1; largo--) {
    for (let i = 0; i + 2 * largo <= p.length;) {
      const igual = Array.from({ length: largo }, (_, k) => clave(p[i + k]) === clave(p[i + largo + k]));
      if (igual.every(Boolean)) p.splice(i, largo);
      else i++;
    }
  }
  return p.join(' ');
}

export function sinTropiezos(texto: string): string | null {
  const original = espacios(texto.normalize('NFC'));
  let frase = espacios(original.replace(MULETILLA, ' '));
  frase = espacios(frase.replace(INICIO, ''));
  frase = espacios(
    frase.replace(CIFRA_CORREGIDA, '').replace(DIA_CORREGIDO, '').replace(PIEZA_CORREGIDA, ''),
  );
  frase = sinRepetir(frase);
  return frase === '' || frase === original ? null : frase;
}
