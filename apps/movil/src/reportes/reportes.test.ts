import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { destinoVoz } from '../asistente/abrir';
import { anularMovimiento, registrarMovimiento } from '../servicios/formulario';
import * as lista from '../servicios/movimientos';
import { cargarEscenario, type EscenarioCargado } from '../servicios/semilla';
import { abrirPrueba, escenario, type Prueba } from '../servicios/__pruebas__/base';
import { obtenerReporte, textoReporte, tituloPeriodo } from './datos';
import { reportePdf } from './pdf';
import { reporteXlsx } from './xlsx';

let p: Prueba;
let e: EscenarioCargado;
const OCTUBRE = { desde: '2026-10-01', hasta: '2026-10-31' } as const;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
  const bbva = e.cuentas.bbva as string;
  const gasto = (monto: number, categoria: string, fecha: string, descripcion: string) =>
    registrarMovimiento(p.ctx, { tipo: 'gasto', monto, categoria, fecha, descripcion, origenId: bbva });
  gasto(30_000, 'super', '2026-09-20', 'despensa');
  gasto(45_050, 'super', '2026-10-05', '=HYPERLINK("x") & <súper>');
  gasto(10_000, 'transporte', '2026-10-06', 'taxi (noche)');
  registrarMovimiento(p.ctx, {
    tipo: 'ingreso',
    monto: 100_000,
    categoria: 'sueldo',
    fecha: '2026-10-07',
    destinoId: bbva,
  });
});
const latin = (b: Uint8Array) => Array.from(b, (n) => String.fromCharCode(n)).join('');

describe('reporte de un periodo', () => {
  it('suma ingresos, gastos y categorías del libro y compara con el periodo anterior', () => {
    const r = obtenerReporte(p.ctx, OCTUBRE);
    expect(r).toMatchObject({ ingresos: 100_000, gastos: 55_050, resultado: 44_950 });
    expect(r.anterior).toEqual({ desde: '2026-08-31', hasta: '2026-09-30', gastos: 30_000 });
    expect(r.categorias[0]).toMatchObject({ monto: 45_050, cambio: 15_050 });
    expect(r.categorias.reduce((s, c) => s + c.monto, 0)).toBe(r.gastos);
    expect(r.movimientos).toHaveLength(3);
    expect(r.cuantos).toBe(3);
    expect(tituloPeriodo(r)).toBe('Octubre 2026');
    expect(textoReporte(r)).toMatch(
      /^Octubre 2026: entraron \$1,000 y gastaste \$550\.50\. Lo más grande fue /,
    );
  });

  it('un movimiento anulado no cuenta', () => {
    const taxi = obtenerReporte(p.ctx, OCTUBRE).movimientos.find((m) => m.descripcion?.startsWith('taxi'));
    anularMovimiento(p.ctx, taxi?.id ?? '');
    const despues = obtenerReporte(p.ctx, OCTUBRE);
    expect(despues.gastos).toBe(45_050);
    expect(despues.cuantos).toBe(2);
    expect(despues.movimientos).toHaveLength(2);
  });

  it('armar los totales no lee los movimientos uno por uno; pedirlos dos veces los lee una', () => {
    const espia = vi.spyOn(lista, 'listarMovimientos');
    const r = obtenerReporte(p.ctx, OCTUBRE);
    textoReporte(r);
    expect(espia).not.toHaveBeenCalled();
    expect(r.movimientos).toBe(r.movimientos);
    expect(espia).toHaveBeenCalledTimes(1);
    espia.mockRestore();
  });

  it('un periodo sin nada dice que no hay', () => {
    const r = obtenerReporte(p.ctx, { desde: '2025-01-01', hasta: '2025-01-31' });
    expect(r).toMatchObject({ ingresos: 0, gastos: 0, resultado: 0, cuantos: 0 });
    expect(textoReporte(r)).toMatch(/no hay movimientos/);
  });

  it('Excel: montos exactos como número y textos que nunca son fórmula', () => {
    const z = unzipSync(reporteXlsx(obtenerReporte(p.ctx, OCTUBRE)));
    expect(Object.keys(z)).toContain('xl/workbook.xml');
    const hoja = strFromU8(z['xl/worksheets/sheet3.xml'] as Uint8Array);
    expect(hoja).toContain('<v>450.50</v>');
    expect(hoja).toContain('=HYPERLINK("x") &amp; &lt;súper&gt;');
    expect(hoja).not.toContain('<f>');
  });

  it('PDF: cada objeto está donde dice la tabla y los paréntesis van escapados', () => {
    const s = latin(reportePdf(obtenerReporte(p.ctx, OCTUBRE)));
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s).toContain('taxi \\(noche\\)');
    expect(s).toContain('$550.50');
    const inicio = Number(/startxref\n(\d+)/.exec(s)?.[1]);
    expect(s.slice(inicio, inicio + 4)).toBe('xref');
    [...s.slice(inicio).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) =>
      expect(s.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)).toBe(true),
    );
    for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) {
      const fin = (m.index ?? 0) + m[0].length + Number(m[1]);
      expect(s.slice(fin, fin + 10)).toBe('\nendstream');
    }
  });

  it('muchos movimientos abren más páginas', () => {
    for (let i = 0; i < 80; i++)
      registrarMovimiento(p.ctx, {
        tipo: 'gasto',
        monto: 100,
        categoria: 'super',
        fecha: '2026-10-08',
        origenId: e.cuentas.efectivo as string,
      });
    expect(latin(reportePdf(obtenerReporte(p.ctx, OCTUBRE)))).toMatch(/\/Count [23] /);
  });

  it('por voz: el mes en curso por omisión, o el periodo dicho', () => {
    expect(destinoVoz(p.ctx, 'hazme un reporte')).toEqual({
      clase: 'reporte',
      desde: '2026-10-01',
      hasta: '2026-10-11',
    });
    expect(destinoVoz(p.ctx, 'genera un reporte de mis gastos de septiembre en excel')).toEqual({
      clase: 'reporte',
      desde: '2026-09-01',
      hasta: '2026-09-30',
    });
  });
});
