/**
 * «Ponle la etiqueta viaje», «agrégale una nota: era para la oficina», «¿cuánto llevo en la etiqueta viaje?»
 * (docs/06-NLU.md §9.10). Se lee en el teléfono después del nivel 0. La nota conserva las palabras tal como se dijeron.
 */
export type LecturaAnotar =
  | { readonly accion: 'poner' | 'quitar' | 'sumar'; readonly etiqueta: string }
  | { readonly accion: 'nota'; readonly nota: string }
  | { readonly accion: 'quitar_nota' };

const DONDE = String.raw`(?: (?:a|en) (?:ese|este|mi|el) (?:[uú]ltimo )?(?:gasto|movimiento|ingreso))?`;
const NOMBRE = String.raw`["«“]?#?([^"»”]+?)["»”]?`;
const PONER = new RegExp(
  `^(?:ponle|agr[eé]gale|a[nñ][aá]dele|p[oó]n|agrega)${DONDE} (?:la |una )?etiqueta(?: de)?:? ${NOMBRE}$`,
  'iu',
);
const ETIQUETA_COMO = new RegExp(
  `^(?:etiqu[eé]talo|etiqueta (?:eso|ese gasto|el [uú]ltimo gasto)) (?:como|con) ${NOMBRE}$`,
  'iu',
);
const QUITAR = new RegExp(`^qu[ií]tale${DONDE} la etiqueta(?: de)?:? ${NOMBRE}$`, 'iu');
const SUMAR = new RegExp(
  `^(?:cu[aá]nto (?:llevo|he gastado|gast[eé]|va)) (?:en|con) (?:la )?etiqueta(?: de)?:? ${NOMBRE}$`,
  'iu',
);
const NOTA = new RegExp(
  `^(?:ponle|agr[eé]gale|a[nñ][aá]dele|agrega|pon)${DONDE} (?:una |la )?nota(?: que diga| de que)?[:,]? (.+)$`,
  'iu',
);
/** «Agrégale que fue para la oficina»: lo que sigue es la nota. */
const NOTA_QUE = /^(?:agr[eé]gale|a[nñ][aá]dele|an[oó]tale|ap[uú]ntale|ponle) que (.+)$/iu;
const QUITAR_NOTA = /^(?:qu[ií]tale|b[oó]rrale) la nota$/iu;

const ETIQUETA_AL_FINAL =
  /[,.;]? (?:y )?(?:(?:con|ponle|agr[eé]gale|m[eé]tele|b[aá]jo) )?(?:la |una )?etiqueta(?: de)?:? ["«“]?#?([^"»”,\s]+(?: (?!y )[^"»”,\s]+){0,2})["»”]?$/iu;
const NOTA_AL_FINAL =
  /[,.;]? (?:y )?(?:(?:con|ponle|agr[eé]gale|an[oó]tale) )?(?:una |la )?nota(?: que diga| de que| que)?[:,]? (.{2,})$/iu;

/**
 * «Gasté 500 en el súper con la etiqueta viaje, nota: era para la fiesta»: el movimiento por un lado y sus notas y
 * etiquetas por otro (§9.18). `null` si la frase no trae ninguna o no habla de una cifra.
 */
export function separarAnotaciones(
  texto: string,
): { readonly texto: string; readonly etiquetas: readonly string[]; readonly nota: string | null } | null {
  let frase = texto
    .normalize('NFC')
    .replace(/[?!.\s]+$/gu, '')
    .replace(/\s+/gu, ' ');
  const etiquetas: string[] = [];
  let nota: string | null = null;
  for (let i = 0; i < 4; i++) {
    const e = ETIQUETA_AL_FINAL.exec(frase);
    if (e?.[1]) {
      etiquetas.unshift(e[1].trim());
      frase = frase.slice(0, e.index);
      continue;
    }
    const n: RegExpExecArray | null = nota === null ? NOTA_AL_FINAL.exec(frase) : null;
    if (!n?.[1]) break;
    // La etiqueta puede ir dentro de lo que sigue a la nota: «nota: para la fiesta, etiqueta viaje».
    nota = n[1].trim();
    frase = frase.slice(0, n.index);
  }
  if (etiquetas.length === 0 && nota === null) return null;
  return /\d|\b(?:mil|cien|ciento|pesos|\p{L}+cient[oa]s)(?!\p{L})/iu.test(frase)
    ? { texto: frase, etiquetas, nota }
    : null;
}

export function leerAnotar(texto: string): LecturaAnotar | null {
  const frase = texto
    .normalize('NFC')
    .replace(/^[¿¡\s]+|[?!.\s]+$/gu, '')
    .replace(/\s+/gu, ' ');
  if (QUITAR_NOTA.test(frase)) return { accion: 'quitar_nota' };
  const nota = (NOTA.exec(frase) ?? NOTA_QUE.exec(frase))?.[1]?.trim();
  if (nota) return { accion: 'nota', nota };
  for (const [accion, patron] of [
    ['poner', PONER],
    ['poner', ETIQUETA_COMO],
    ['quitar', QUITAR],
    ['sumar', SUMAR],
  ] as const) {
    const etiqueta = patron.exec(frase)?.[1]?.trim();
    if (etiqueta) return { accion, etiqueta };
  }
  return null;
}
