import { beforeEach, describe, expect, it } from 'vitest';
import { deshacer } from './deshacer';
import { libreAlDia } from './libre';
import { patrimonioPorVoz } from './patrimonio-voz';
import { listarDeudas, listarPartidas, obtenerPatrimonio } from './planeacion';
import { registrarTexto } from './registrar';
import { cargarEscenario } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  cargarEscenario(p.ctx, escenario('e4-01'));
});
function decir(texto: string) {
  const r = patrimonioPorVoz(p.ctx, texto, 'voz');
  if (!r) throw new Error(`«${texto}» no se entendió`);
  return r;
}
const neto = () => obtenerPatrimonio(p.ctx).neto;

describe('patrimonio por voz (06 §9.14)', () => {
  it('anota un bien, sube el patrimonio, no toca el dinero libre y se deshace', () => {
    const antes = neto();
    const libre = libreAlDia(p.ctx);
    const r = decir('mi coche vale 180 mil');
    expect(r.texto).toMatch(/^Anoté Coche en lo que tienes: \$180,000\. Tu patrimonio es de \$/);
    expect(neto()).toBe(antes + 18_000_000);
    expect(libreAlDia(p.ctx)).toBe(libre);
    deshacer(p.ctx, r.deshacer ?? '');
    expect(neto()).toBe(antes);
    expect(listarPartidas(p.ctx)).toEqual([]);
  });

  it('decirlo otra vez lo actualiza en vez de duplicarlo, también con otro nombre del coche', () => {
    decir('mi coche vale 180 mil');
    const r = decir('mi carro ahora vale 170 mil');
    expect(r.texto).toMatch(/^Coche: \$170,000\. Antes tenías \$180,000\./);
    expect(listarPartidas(p.ctx)).toHaveLength(1);
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarPartidas(p.ctx)[0]?.monto).toBe(18_000_000);
  });

  it('un crédito entra al plan de deudas; la tasa se puede decir después y se deshace', () => {
    const r = decir('debo 120 mil del coche');
    expect(r.texto).toContain('Si me dices la tasa');
    expect(listarDeudas(p.ctx)).toContainEqual(
      expect.objectContaining({ nombre: 'Crédito del coche', saldo: 12_000_000, tasaAnualBp: null }),
    );
    const t = decir('mi crédito del coche es al 14.5% y pago 4 mil al mes');
    expect(t.texto).toBe('Crédito del coche: debes $120,000 al 14.5 % anual y pagando $4,000 al mes.');
    expect(listarDeudas(p.ctx)).toContainEqual(
      expect.objectContaining({ tasaAnualBp: 1_450, pagoMinimo: 400_000 }),
    );
    deshacer(p.ctx, t.deshacer ?? '');
    expect(listarDeudas(p.ctx)).toContainEqual(
      expect.objectContaining({ nombre: 'Crédito del coche', tasaAnualBp: null, pagoMinimo: null }),
    );
  });

  it('actualizar monto y tasa juntos se deshace de una vez', () => {
    decir('debo 900 mil de la hipoteca al 11%');
    const r = decir('mi hipoteca es de 880 mil al 10%');
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarPartidas(p.ctx)).toMatchObject([{ monto: 90_000_000, tasaAnualBp: 1_100 }]);
  });

  it('quitar lo que ya no está; si no existe no escribe nada', () => {
    decir('tengo una moto de 40 mil');
    const r = decir('ya no tengo la moto');
    expect(listarPartidas(p.ctx)).toEqual([]);
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarPartidas(p.ctx)).toHaveLength(1);
    expect(decir('ya no tengo el coche').deshacer).toBeNull();
    expect(decir('mi hipoteca es al 11%').texto).toMatch(/^¿Cuánto debes\?/);
  });

  it('después se puede preguntar por el patrimonio y las deudas', async () => {
    decir('mi casa vale 2 millones');
    decir('debo 900 mil de la hipoteca al 11%');
    const r = await registrarTexto(p.ctx, '¿qué deuda pago primero?', 'voz');
    if (r.resultado !== 'consulta') throw new Error(r.resultado);
    expect(r.respuesta.lineas).toContainEqual({ etiqueta: 'Hipoteca', valor: '$900,000' });
  });
});
