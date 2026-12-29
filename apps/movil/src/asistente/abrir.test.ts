import { describe, expect, it, vi } from 'vitest';
import { cargarEscenario } from '../servicios/semilla';
import { abrirPrueba, escenario } from '../servicios/__pruebas__/base';
import { abrirDestino, destinoVoz } from './abrir';

describe('abrir por voz (06 §9.7)', () => {
  const p = abrirPrueba('2026-10-11');
  cargarEscenario(p.ctx, escenario('e4-01'));

  it('una pantalla abre su ruta', () => {
    expect(destinoVoz(p.ctx, 'abre mis tarjetas')).toEqual({ clase: 'ruta', ruta: '/cuentas' });
    expect(destinoVoz(p.ctx, 'llévame a ajustes')).toEqual({ clase: 'ajustes' });
    expect(destinoVoz(p.ctx, 'abre el calendario')).toEqual({ clase: 'ruta', ruta: '/calendario' });
  });

  it('los gastos llevan fechas y categorías; los ingresos, solo lo que entra', () => {
    const comida = destinoVoz(p.ctx, 'muéstrame mis gastos de comida de esta semana');
    expect(comida).toMatchObject({
      clase: 'movimientos',
      filtro: { soloGastos: true, desde: '2026-10-05', hasta: '2026-10-11' },
    });
    if (comida?.clase === 'movimientos') expect(comida.filtro.categorias).toContain('super');
    expect(destinoVoz(p.ctx, 'enséñame los movimientos de ayer')).toEqual({
      clase: 'movimientos',
      filtro: { desde: '2026-10-10', hasta: '2026-10-10' },
    });
    expect(destinoVoz(p.ctx, 'muéstrame mis ingresos')).toEqual({
      clase: 'movimientos',
      filtro: { sentido: 'entrada' },
    });
  });

  it('un filtro que no se entiende no se adivina', () => {
    expect(destinoVoz(p.ctx, 'muéstrame mis gastos de la fiesta de Caro')).toBeNull();
  });

  it('solo dice que abrió si la pantalla sabe abrirlo', () => {
    const nav = { alVerMovimientos: vi.fn(), alAbrirFormulario: vi.fn() };
    expect(abrirDestino({ clase: 'ruta', ruta: '/cuentas' }, nav)).toBe(false);
    expect(abrirDestino({ clase: 'movimientos', filtro: {} }, nav)).toBe(true);
    expect(nav.alVerMovimientos).toHaveBeenCalledWith({});
  });
});
