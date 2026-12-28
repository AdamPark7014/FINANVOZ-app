import { strFromU8, unzipSync } from 'fflate';
import { ErrorDominio, leerTablaCsv, reconocerColumnas, sumarDias } from '@cartera/core';

/**
 * El archivo de movimientos del banco como texto CSV, venga en CSV o en Excel (`07 §8.1`): así `analizarCsv` y
 * `guardarCsv` sirven para los dos. Se lee en el teléfono. El .xls viejo no se entiende y se dice.
 */
const MAX_ARCHIVO = 10_000_000;
/** Lo que puede ocupar ya abierto: un ZIP chico puede traer un archivo enorme. */
const MAX_ABIERTO = 40_000_000;
const MAX_COLUMNAS = 100;

export function textoDeArchivoBanco(bytes: Uint8Array): string {
  if (bytes.length > MAX_ARCHIVO) throw new ErrorDominio('archivo_pesado', 'el archivo pasa de 10 MB');
  const empieza = (...b: number[]) => b.every((x, i) => bytes[i] === x);
  if (empieza(0x50, 0x4b, 0x03, 0x04)) return csvDeXlsx(bytes);
  if (empieza(0xd0, 0xcf, 0x11, 0xe0)) throw noReconocido();
  if (empieza(0xff, 0xfe)) return utf16(bytes);
  const utf8 = strFromU8(bytes);
  // Varios bancos lo guardan en Windows-1252; en las letras del español es igual a Latin-1.
  const texto = utf8.includes('\uFFFD') ? strFromU8(bytes, true) : utf8;
  if (texto.includes('\0') || /^\s*(?:<|%PDF)/.test(texto)) throw noReconocido();
  return texto;
}

const noReconocido = () => new ErrorDominio('archivo_no_reconocido', 'no es CSV ni Excel (.xlsx)');

function utf16(bytes: Uint8Array): string {
  const partes: string[] = [];
  for (let i = 2; i + 1 < bytes.length; i += 2) {
    partes.push(String.fromCharCode((bytes[i] as number) | ((bytes[i + 1] as number) << 8)));
  }
  return partes.join('');
}

// ——— Excel ———

const HOJA = /^xl\/worksheets\/[^/]+\.xml$/;
const SUELTOS = new Set(['xl/workbook.xml', 'xl/sharedStrings.xml', 'xl/styles.xml']);

function csvDeXlsx(bytes: Uint8Array): string {
  let abierto = 0;
  let archivos: Record<string, Uint8Array>;
  try {
    archivos = unzipSync(bytes, {
      filter: (f) => {
        if (!HOJA.test(f.name) && !SUELTOS.has(f.name)) return false;
        abierto += f.originalSize;
        if (abierto > MAX_ABIERTO) throw new ErrorDominio('archivo_pesado', 'el Excel abierto es muy grande');
        return true;
      },
    });
  } catch (e) {
    throw e instanceof ErrorDominio ? e : noReconocido();
  }
  const leer = (nombre: string) => {
    const a = archivos[nombre];
    // Sin prefijos de espacio de nombres: `<x:row>` es `<row>`.
    return a ? strFromU8(a).replace(/<(\/?)[a-z]\w*:/gi, '<$1') : '';
  };
  const textos = elementos(leer('xl/sharedStrings.xml'), 'si').map((x) => textoDe(x.dentro));
  const fechas = estilosDeFecha(leer('xl/styles.xml'));
  const desde1904 = /<workbookPr\b[^>]*\bdate1904="(?:1|true)"/.test(leer('xl/workbook.xml'));
  const hojas = Object.keys(archivos)
    .filter((n) => HOJA.test(n))
    .sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
    .map((n) => csvDe(filasDe(leer(n), textos, fechas, desde1904)))
    .filter((t) => t !== '');
  if (hojas.length === 0) return '';
  // La hoja de movimientos, si se reconoce; si no, la primera con algo.
  return hojas.find((t) => reconocerColumnas(leerTablaCsv(t)) !== null) ?? (hojas[0] as string);
}

interface Elemento {
  readonly atributos: string;
  readonly dentro: string;
}

/** Los elementos `<nombre …>…</nombre>` en orden. Avanza con `indexOf`: no se atora con un archivo mal formado. */
function elementos(xml: string, nombre: string): Elemento[] {
  const salida: Elemento[] = [];
  const cierre = `</${nombre}>`;
  let i = 0;
  while ((i = xml.indexOf(`<${nombre}`, i)) >= 0) {
    const tras = i + nombre.length + 1;
    const siguiente = xml[tras];
    const fin = xml.indexOf('>', tras);
    if (fin < 0) break;
    if (siguiente !== '>' && siguiente !== '/' && !/\s/.test(siguiente ?? '')) {
      i = tras;
      continue;
    }
    const vacio = xml[fin - 1] === '/';
    const hasta = vacio ? fin + 1 : xml.indexOf(cierre, fin);
    if (hasta < 0) break;
    salida.push({ atributos: xml.slice(tras, fin), dentro: vacio ? '' : xml.slice(fin + 1, hasta) });
    i = vacio ? hasta : hasta + cierre.length;
  }
  return salida;
}

const atributo = (e: Elemento, nombre: string) => new RegExp(`\\s${nombre}="([^"]*)"`).exec(e.atributos)?.[1];

const ENTIDADES: Readonly<Record<string, string>> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const sinEntidades = (s: string) =>
  s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(lt|gt|quot|apos|amp));/gi, (todo, dec, hex, nombre) => {
    if (nombre) return ENTIDADES[String(nombre).toLowerCase()] ?? String(todo);
    const n = dec ? Number(dec) : parseInt(String(hex), 16);
    return n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
const textoDe = (xml: string) =>
  elementos(xml, 't')
    .map((t) => sinEntidades(t.dentro))
    .join('');

/** Qué estilos de celda son fecha: Excel las guarda como número de días. */
function estilosDeFecha(xml: string): ReadonlySet<number> {
  const propios = new Map(
    elementos(xml, 'numFmt').map((f) => [
      Number(atributo(f, 'numFmtId')),
      // Sin lo que va entre comillas o corchetes («"MXN"», «[Red]»).
      sinEntidades(atributo(f, 'formatCode') ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''),
    ]),
  );
  const esFecha = (id: number) =>
    (id >= 14 && id <= 17) || id === 22 || /d.*[my]|[my].*d/i.test(propios.get(id) ?? '');
  const estilos = elementos(elementos(xml, 'cellXfs')[0]?.dentro ?? '', 'xf');
  return new Set(estilos.flatMap((x, i) => (esFecha(Number(atributo(x, 'numFmtId'))) ? [i] : [])));
}

/** «AB12» → 27. */
function columnaDe(referencia: string | undefined): number | null {
  const letras = /^[A-Z]{1,3}/.exec(referencia ?? '')?.[0];
  return letras ? Array.from(letras).reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : null;
}

function filasDe(
  xml: string,
  textos: readonly string[],
  fechas: ReadonlySet<number>,
  desde1904: boolean,
): string[][] {
  return elementos(xml, 'row').map((fila) => {
    const celdas: string[] = [];
    let siguiente = 0;
    for (const c of elementos(fila.dentro, 'c')) {
      const columna = columnaDe(atributo(c, 'r')) ?? siguiente;
      siguiente = columna + 1;
      if (columna >= MAX_COLUMNAS) continue;
      const valor = sinEntidades(elementos(c.dentro, 'v')[0]?.dentro ?? '');
      const tipo = atributo(c, 't') ?? 'n';
      let texto = valor;
      if (tipo === 's') texto = textos[Number(valor)] ?? '';
      else if (tipo === 'inlineStr') texto = textoDe(c.dentro);
      else if (tipo === 'd') texto = valor.slice(0, 10);
      else if (tipo === 'n' && valor !== '') {
        const n = Number(valor);
        if (!Number.isFinite(n)) texto = '';
        else if (fechas.has(Number(atributo(c, 's') ?? 0)) && n >= 1 && n < 100_000) {
          texto = sumarDias(desde1904 ? '1904-01-01' : '1899-12-30', Math.floor(n));
        } else texto = Number.isInteger(n) ? String(n) : n.toFixed(2);
      }
      while (celdas.length < columna) celdas.push('');
      celdas[columna] = texto;
    }
    return celdas;
  });
}

const csvDe = (filas: readonly (readonly string[])[]) =>
  filas
    .filter((f) => f.some((c) => c.trim() !== ''))
    .map((f) => f.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
    .join('\n');
