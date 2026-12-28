import { describe, expect, it } from 'vitest';
import { limpiarTemporales, type EntradaCache } from './temporales';

function cache(nombres: readonly string[], falla: readonly string[] = []) {
  const borrados: string[] = [];
  const entradas = nombres.map((n): EntradaCache => {
    const nombre = n.replace(/\/$/, '');
    return {
      nombre,
      esCarpeta: n.endsWith('/'),
      borrar() {
        if (falla.includes(nombre)) throw new Error('en uso');
        borrados.push(nombre);
      },
    };
  });
  return { borrados, listar: () => entradas };
}

describe('archivos temporales sin cifrar', () => {
  it('borra reportes, exportaciones, copias elegidas, compartidas y fotos; lo de otras librerías se queda', () => {
    const c = cache([
      'finanvoz-reporte.pdf',
      'finanvoz-datos.json',
      'finanvoz-2026-10-11.cartera',
      'Estado de cuenta.PDF',
      'factura.xml',
      'DocumentPicker/',
      'Camera/',
      'http-cache/',
      'otra.json',
      'sentry/',
    ]);
    limpiarTemporales(c.listar);
    expect(c.borrados).toEqual([
      'finanvoz-reporte.pdf',
      'finanvoz-datos.json',
      'finanvoz-2026-10-11.cartera',
      'Estado de cuenta.PDF',
      'factura.xml',
      'DocumentPicker',
      'Camera',
    ]);
  });

  it('un archivo que no se deja borrar no detiene a los demás ni impide abrir la app', () => {
    const c = cache(['finanvoz-reporte.pdf', 'finanvoz-movimientos.csv'], ['finanvoz-reporte.pdf']);
    limpiarTemporales(c.listar);
    expect(c.borrados).toEqual(['finanvoz-movimientos.csv']);
    expect(() =>
      limpiarTemporales(() => {
        throw new Error('sin caché');
      }),
    ).not.toThrow();
  });
});
