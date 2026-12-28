import { describe, expect, it } from 'vitest';
import { parafrasear } from '../reglas/parafrasis';
import { evaluarNatural, leerEnTelefono } from './evaluar-natural';
import { cargarContexto, cargarGoldenNatural, cargarTrampasTelefono } from './fixtures';

const { contexto } = cargarContexto();

describe('frases naturales en el teléfono (06 §9.12)', () => {
  const resultados = evaluarNatural(cargarGoldenNatural(), contexto);

  it('nunca lee mal: lo que no entiende completo se queda sin respuesta', () => {
    const mal = resultados.filter((r) => r.respondio && !r.correcto);
    expect(mal.map((r) => `${r.id}: ${r.fallas.join(', ')}`)).toEqual([]);
  });

  it('entiende todas las de ajuste y al menos 9 de cada 10 de reserva', () => {
    const cubre = (grupo: string) => {
      const casos = resultados.filter((r) => r.grupo === grupo);
      return casos.filter((r) => r.correcto).length / casos.length;
    };
    expect(cubre('ajuste')).toBe(1);
    expect(cubre('reserva')).toBeGreaterThanOrEqual(0.9);
  });

  it.each(cargarTrampasTelefono())('$id no se lee en el teléfono', ({ texto }) => {
    expect(leerEnTelefono(texto, contexto)).toBeNull();
  });

  it('una paráfrasis conserva lo dicho, con sus mayúsculas y acentos', () => {
    const formas = parafrasear('Oye, se me fueron 85 en el Oxxo por favor').map((p) => p.texto);
    expect(formas).toContain('gasté 85 en el Oxxo');
  });
});
