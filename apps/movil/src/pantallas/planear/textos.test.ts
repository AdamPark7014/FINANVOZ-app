import { cargarEscenario, fijarColchon, pronosticar } from '../../servicios';
import { abrirPruebaPantalla, escenario } from '../principal/__pruebas__/base';
import { partesPronostico } from './textos';

describe('la frase de Plan', () => {
  it('no cuenta como tuyo lo que se paga de la tarjeta después del plazo', () => {
    const p = abrirPruebaPantalla('2026-10-11');
    cargarEscenario(p.ctx, escenario('e4-01'));
    const partes = partesPronostico(pronosticar(p.ctx, 30));
    expect(partes[0]).toMatch(/^Vas bien: el .+ tendrías unos $/);
    expect(partes.slice(2)).toEqual([', sin contar ', '$2,000', ' de tus tarjetas, que se pagan después.']);
    p.cerrar();
  });

  it('no dice «Vas bien» si Inicio dice que hoy te falta', () => {
    const p = abrirPruebaPantalla('2026-10-11');
    cargarEscenario(p.ctx, escenario('e4-01'));
    fijarColchon(p.ctx, 200_000);
    const partes = partesPronostico(pronosticar(p.ctx, 30));
    expect(partes.join('')).not.toContain('Vas bien');
    p.cerrar();
  });
});
