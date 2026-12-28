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
