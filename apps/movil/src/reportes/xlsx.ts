import { strToU8, zipSync } from 'fflate';
import type { Reporte } from './datos';

/** Una celda: texto, dinero en centavos o vacía. */
type Celda = string | { readonly centavos: number } | null;

const escapar = (s: string) =>
  s
    // XML 1.0 no admite caracteres de control.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Centavos a pesos escritos como texto exacto; Excel los lee como número. */
const decimal = (c: number) =>
  `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;

function hoja(filas: readonly (readonly Celda[])[], anchos: readonly number[]): string {
  const cols = anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`);
  const datos = filas.map((fila, i) => {
    const celdas = fila.map((c, j) => {
      const ref = `${String.fromCharCode(65 + j)}${i + 1}`;
      if (c === null) return '';
      // Texto en línea: nunca es una fórmula, aunque un comercio empiece con «=».
      if (typeof c === 'string')
        return `<c r="${ref}" t="inlineStr"${i === 0 ? ' s="2"' : ''}><is><t xml:space="preserve">${escapar(c)}</t></is></c>`;
      return `<c r="${ref}" s="1"><v>${decimal(c.centavos)}</v></c>`;
    });
    return `<row r="${i + 1}">${celdas.join('')}</row>`;
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols.join('')}</cols><sheetData>${datos.join('')}</sheetData></worksheet>`;
}

const HOJAS = ['Resumen', 'Categorías', 'Movimientos'] as const;
const NS = 'http://schemas.openxmlformats.org';

/** Libro de Excel con tres hojas. Se arma en el teléfono, sin fórmulas ni macros. */
export function reporteXlsx(r: Reporte): Uint8Array {
  const pesos = (centavos: number): Celda => ({ centavos });
  const hojas = [
    hoja(
      [
        ['Concepto', 'Monto'],
        ['Desde', r.desde],
        ['Hasta', r.hasta],
        ['Entró', pesos(r.ingresos)],
        ['Gastaste', pesos(r.gastos)],
        ['Diferencia', pesos(r.resultado)],
        ['Gastaste en el periodo anterior', pesos(r.anterior.gastos)],
      ],
      [34, 16],
    ),
    hoja(
      [
        ['Categoría', 'Gastaste', 'Cambio'],
        ...r.categorias.map((c) => [c.nombre, pesos(c.monto), pesos(c.cambio)]),
      ],
      [28, 14, 14],
    ),
    hoja(
      [
        ['Fecha', 'Descripción', 'Categoría', 'Sale de', 'Llega a', 'Monto'],
        ...r.movimientos.map((m): Celda[] => [
          m.fecha,
          m.descripcion ?? m.comercio ?? '',
          m.categoria ?? '',
          m.saleDe.join('; '),
          m.llegaA.join('; '),
          pesos(m.monto),
        ]),
      ],
      [12, 32, 22, 22, 22, 14],
    ),
  ];
  const xml = (s: string) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`);
  return zipSync({
    '[Content_Types].xml': xml(
      `<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${HOJAS.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    ),
    '_rels/.rels': xml(
      `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    'xl/workbook.xml': xml(
      `<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${HOJAS.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': xml(
      `<Relationships xmlns="${NS}/package/2006/relationships">${HOJAS.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId4" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': xml(
      `<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    ),
    ...Object.fromEntries(hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, strToU8(h)])),
  });
}
