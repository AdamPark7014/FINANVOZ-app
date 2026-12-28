import type { Centavos } from '@cartera/core';
import type { Categoria } from './esquema';
import { leerCategoria } from './reglas/categorias';
import { Lector } from './reglas/lector';
import { interpretarMonto } from './reglas/monto-dictado';
import { tokenizar } from './reglas/tokens';

/**
 * «De los 500 del súper, 200 fueron de limpieza», «divide ese gasto: 300 de súper y 200 de limpieza»
 * (docs/06-NLU.md §9.8). Se lee en el teléfono después del nivel 0, con los lectores de montos y categorías de siempre.
 */
export interface ParteDicha {
  readonly monto: Centavos;
  /** `null`: no se reconoció («comida» puede ser súper o comida fuera: no se adivina). */
  readonly categoria: Categoria | null;
  readonly dicho: string;
}

export interface LecturaReparto {
  /** De cuánto fue el gasto; `null` = el último gasto. */
  readonly total: Centavos | null;
  /** Si no suman el total, lo que falta se queda en la categoría original. */
  readonly partes: readonly ParteDicha[];
}

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/[^a-z0-9.,: ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/, '')
    .trim();

// Con coma se corta ahí; sin coma, la parte tiene que empezar con cifra para no confundirla con el comercio.
const DE_LOS =
  /^de (?:los|mis|esos) (?:([^,]+), (?:(?:nada mas|solo) )?(.+?)|(.+) (\d[\d.]*(?: pesos)?)) (?:fueron|eran|son|es|fue) (?:de|en|para) (.+)$/;
const DIVIDE =
  /^(?:divide|dividir|reparte|repartir|separa|separar|parte) (?:ese gasto|el ultimo gasto|mi ultimo gasto|ese|eso|esa compra|la ultima compra)(?: en)?[:,]? (.+)$/;

const separar = (s: string) => s.split(/,? y (?=\S+ )|, ?/).map((x) => x.trim());
const PARTE = /^(.+?) (?:de|en|para) (?:(?:la|el|los|las) )?(.+)$/;
const monto = (s: string) => interpretarMonto(s, { admiteCero: false })?.centavos ?? null;

function categoria(dicho: string): Categoria | null {
  if (dicho === 'limpieza') return 'hogar';
  const l = new Lector(tokenizar(dicho));
  const c = leerCategoria(l);
  return l.fin ? c : null;
}

/** Todas las partes con su monto, o `null`: una frase a medias no se reparte. */
function leerPartes(textos: readonly string[]): ParteDicha[] | null {
  const partes: ParteDicha[] = [];
  for (const t of textos) {
    const m = PARTE.exec(t);
    const cuanto = m?.[1] ? monto(m[1]) : null;
    if (!m?.[2] || cuanto === null) return null;
    partes.push({ monto: cuanto, categoria: categoria(m[2]), dicho: m[2] });
  }
  return partes.length > 0 ? partes : null;
}

export function leerReparto(texto: string): LecturaReparto | null {
  const frase = normalizar(texto);
  const a = DE_LOS.exec(frase);
  if (a) {
    const total = monto((a[1] ?? a[3] ?? '').replace(/ (?:de|del|en) .*$/, ''));
    const partes = leerPartes(separar(`${a[2] ?? a[4]} de ${a[5]}`));
    return total !== null && partes ? { total, partes } : null;
  }
  const b = DIVIDE.exec(frase);
  const partes = b?.[1] ? leerPartes(separar(b[1])) : null;
  return partes ? { total: null, partes } : null;
}
