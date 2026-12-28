import { beforeEach, describe, expect, it } from 'vitest';
import { sumarDias } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { registrarMovimiento } from './formulario';
import { pronosticar } from './planeacion';
import { registrarTextoLocal } from './registrar';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { simularCambio } from './simular-cambios';
import { simularPorVoz } from './simular-voz';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
});
const entra = (eventos: readonly { tipo: string; monto: number }[]) =>
  eventos.filter((e) => e.tipo === 'ingreso').reduce((s, e) => s + e.monto, 0);

describe('¿qué pasa si…?', () => {
  it('un ingreso 10 % mayor sube el saldo final justo lo que entra de más', () => {
    const r = simularCambio(p.ctx, { tipo: 'ingreso', nuevo: { bp: 1_000 } });
    const extra = entra(r.despues.eventos) - entra(r.antes.eventos);
    expect(extra).toBeGreaterThan(0);
    expect(r.despues.escenarios.base.saldo_final - r.antes.escenarios.base.saldo_final).toBe(extra);
  });

  it('sin cambio da exactamente el pronóstico', () => {
    const r = simularCambio(p.ctx, { tipo: 'ingreso', nuevo: { bp: 0 } });
    expect(r.despues).toEqual(pronosticar(p.ctx, 90));
  });

  it('gastar menos: sin historial lo dice; con historial sube el saldo final', () => {
    expect(simularPorVoz(p.ctx, '¿qué pasa si gasto 10 % menos?')?.texto).toMatch(/^Todavía no tengo/);
    for (let i = 0; i < 40; i++)
      registrarMovimiento(p.ctx, {
        tipo: 'gasto',
        monto: 10_000,
        categoria: 'super',
        fecha: sumarDias('2026-10-12', i),
        origenId: e.cuentas.efectivo as string,
      });
    p.reloj.fijar('2026-11-21');
    const r = simularCambio(p.ctx, { tipo: 'gasto_diario', bp: -1_000 });
    expect(r.antes.gastoDiario.base).toBeGreaterThan(0);
    expect(r.despues.escenarios.base.saldo_final).toBeGreaterThan(r.antes.escenarios.base.saldo_final);
  });

  it('un crédito entra hoy y sale en mensualidades', () => {
    const r = simularCambio(p.ctx, { tipo: 'credito', monto: 1_200_000, meses: 2, tasaAnualBp: 0 });
    expect(r.credito).toEqual({ mensualidad: 600_000, intereses: 0, total: 1_200_000, porPagar: 0 });
    expect(r.despues.escenarios.base.saldo_final).toBe(r.antes.escenarios.base.saldo_final);
    expect(r.despues.escenarios.base.serie[0]).toBe((r.antes.escenarios.base.serie[0] ?? 0) + 1_200_000);
  });

  it('un pago que no existe se dice, y simular no escribe nada', () => {
    const filas = () => p.ctx.db.select().from(esquema.transaccion).all().length;
    const antes = filas();
    expect(simularPorVoz(p.ctx, '¿qué pasa si cancelo Spotify Marciano?')?.texto).toMatch(
      /^No encontré ese pago/,
    );
    const credito = simularPorVoz(p.ctx, '¿qué pasa si pido un préstamo de 50,000 a 12 meses al 30 %?');
    expect(credito?.texto).toMatch(/todavía te faltaría pagar .* Es una estimación/);
    expect(filas()).toBe(antes);
  });

  it.each([
    '¿qué pasa si me suben el sueldo 10 %?',
    '¿qué pasa si gasto 10 % menos?',
    '¿qué pasa si pido un préstamo de 50,000 a 12 meses al 30 %?',
    '¿qué pasa si pido un préstamo de 50,000?',
    '¿qué pasa si cancelo Netflix?',
  ])('el nivel 0 la deja pasar y se contesta en el teléfono: %s', (frase) => {
    expect(registrarTextoLocal(p.ctx, frase, 'voz')).toBeNull();
    expect(simularPorVoz(p.ctx, frase)).toMatchObject({ resultado: 'plan', deshacer: null });
  });

  it('a un crédito sin plazo ni tasa se le piden', () => {
    expect(simularPorVoz(p.ctx, '¿qué pasa si pido un préstamo de 50,000?')?.texto).toMatch(/^Dime el plazo/);
    expect(simularPorVoz(p.ctx, 'gasté 50 en tacos')).toBeNull();
  });
});
