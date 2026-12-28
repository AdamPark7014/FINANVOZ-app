import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { leerMovimientosCsv, leerTablaCsv, reconocerColumnas, type ColumnasCsv } from '@cartera/core';
import { textoDeArchivoBanco } from './archivo-banco';

/** Escrito con openpyxl: dos hojas, renglones antes del encabezado, fechas y pesos con formato. */
const EXCEL = new Uint8Array(readFileSync(new URL('./__pruebas__/banco.xlsx', import.meta.url)));

const hoja = (celdas: string, extra: Record<string, string> = {}) =>
  zipSync({
    'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${celdas}</sheetData></worksheet>`),
    ...Object.fromEntries(Object.entries(extra).map(([n, x]) => [n, strToU8(x)])),
  });
const tabla = (b: Uint8Array) => leerTablaCsv(textoDeArchivoBanco(b));

describe('archivo del banco', () => {
  it('lee la hoja de movimientos de un Excel con fechas, centavos y textos exactos', () => {
    const filas = tabla(EXCEL);
    const r = leerMovimientosCsv(filas, reconocerColumnas(filas) as ColumnasCsv, {
      hoy: '2026-10-20',
      esTarjeta: false,
    });
    expect(r.sinLeer).toBe(0);
    expect(r.movimientos.map((m) => [m.fecha, m.descripcion, m.monto, m.sentido])).toEqual([
      ['2026-10-02', 'OXXO "ROMA", CDMX', 4_550, 'salida'],
      ['2026-10-05', 'RETIRO CAJERO', 30_000, 'salida'],
      ['2026-10-13', 'NÓMINA <QUINCENA>', 650_010, 'entrada'],
      ['2026-10-14', 'SÚPER', 123_456, 'salida'],
    ]);
  });

  it('entiende texto en línea, prefijos, huecos entre celdas, decimales sucios y el calendario de 1904', () => {
    const estilos = '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>';
    const celdas =
      '<x:row><x:c r="A1" t="inlineStr"><x:is><x:t>a&amp;b</x:t></x:is></x:c><x:c r="C1"><x:v>45.499999999999996</x:v></x:c><x:c r="D1" s="1"><x:v>1.0</x:v></x:c></x:row>';
    const libro = (atributos: string) => ({
      'xl/styles.xml': estilos,
      'xl/workbook.xml': `<workbook><workbookPr${atributos}/></workbook>`,
    });
    expect(tabla(hoja(celdas, libro('')))).toEqual([['a&b', '', '45.50', '1899-12-31']]);
    expect(tabla(hoja(celdas, libro(' date1904="1"')))).toEqual([['a&b', '', '45.50', '1904-01-02']]);
  });

  it('CSV en UTF-8, Windows-1252 y UTF-16', () => {
    const csv = 'Fecha;Descripción\n01/10/2026;CAFÉ';
    expect(textoDeArchivoBanco(strToU8(csv))).toBe(csv);
    expect(textoDeArchivoBanco(strToU8(csv, true))).toBe(csv);
    const utf16 = new Uint8Array([0xff, 0xfe, ...Array.from(csv).flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(textoDeArchivoBanco(utf16)).toBe(csv);
  });

  it('lo que no es CSV ni .xlsx se rechaza con su código', () => {
    const codigo = (b: Uint8Array) => {
      try {
        textoDeArchivoBanco(b);
        return null;
      } catch (e) {
        return (e as { codigo?: string }).codigo;
      }
    };
    expect(codigo(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0]))).toBe('archivo_no_reconocido');
    expect(codigo(strToU8('<html><table></table></html>'))).toBe('archivo_no_reconocido');
    expect(codigo(strToU8('%PDF-1.7'))).toBe('archivo_no_reconocido');
    expect(codigo(EXCEL.slice(0, 200))).toBe('archivo_no_reconocido');
    expect(codigo(new Uint8Array(10_000_001))).toBe('archivo_pesado');
    expect(codigo(hoja(' '.repeat(41_000_000)))).toBe('archivo_pesado');
    expect(textoDeArchivoBanco(hoja('<row><c r="A1"'))).toBe('');
  });
});
