import { describe, expect, it } from 'vitest';
import { cargarBanco, evaluarBanco, expandirBanco } from './banco';
import { cargarContexto } from './fixtures';

// La app corre hoy solo con el espacio personal: el banco se mide igual.
const contexto = { ...cargarContexto().contexto, espacios: ['personal' as const] };
const frases = expandirBanco(cargarBanco(), contexto.fecha_referencia);
const resultados = evaluarBanco(frases, contexto);
const resumen = (l: string) =>
  resultados.filter((r) => r.lectura === l).map((r) => `${r.texto} → ${r.fallas.join(', ')}`);

describe('banco de frases por plantillas (06 §9.15)', () => {
  it('arma más de 10,000 frases, sin huecos por llenar', () => {
    expect(frases.length).toBeGreaterThan(10_000);
    expect(frases.filter((f) => /[{}]/.test(f.texto))).toEqual([]);
  });

  it('nunca registra algo distinto de lo dicho', () => {
    expect(resumen('mal')).toEqual([]);
  });

  it('el teléfono entiende todas sin la nube', () => {
    expect(resumen('sin_leer')).toEqual([]);
  });
});
