import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { cargarVectores } from './__pruebas__/vectores';
import { aplicarReglasIngreso, estadoApartado, type EntradaApartado } from './apartados';
import { multiplicarDividir } from './enteros';
import { gastoDiarioEscenarios, proyectarFlujo, type EntradaFlujo } from './flujo';
import { autonomia, patrimonio, type EntradaAutonomia, type EntradaPatrimonio } from './patrimonio';
import { planDeudas, type EntradaPlanDeudas } from './plan-deudas';
import {
  estadoPresupuesto,
  periodoPresupuesto,
  type EntradaPresupuesto,
  type PeriodoPresupuesto,
} from './presupuesto';

interface Vector<E> {
  id: string;
  descripcion: string;
  entrada: E;
  esperado: unknown;
}

const todos = cargarVectores();

function casos<E>(motor: string, grupo: string | null, cuantos: number, f: (e: E) => unknown) {
  const raiz = todos[motor] as Record<string, unknown> | undefined;
  const vectores = ((grupo === null ? raiz : raiz?.[grupo]) ?? []) as unknown as Vector<E>[];
  it(`${motor} ${grupo ?? ''}: carga ${cuantos} vectores`, () => expect(vectores.length).toBe(cuantos));
  for (const v of vectores) {
    it(`${v.id} · ${v.descripcion}`, () => expect(f(v.entrada)).toEqual(v.esperado));
  }
}

describe('E18–E23 contra el oráculo', () => {
  casos<EntradaApartado>('E18', null, 8, estadoApartado);
  casos<{ tipo: PeriodoPresupuesto; hoy: string }>('E19', 'periodos', 4, (e) =>
    periodoPresupuesto(e.tipo, e.hoy),
  );
  casos<EntradaPresupuesto>('E19', 'estado', 8, estadoPresupuesto);
  casos<number[]>('E20', 'gasto_diario', 4, gastoDiarioEscenarios);
  casos<EntradaFlujo>('E20', 'flujo', 3, proyectarFlujo);
  casos<EntradaPatrimonio>('E21', 'patrimonio', 1, patrimonio);
  casos<EntradaAutonomia>('E21', 'autonomia', 3, autonomia);
  casos<EntradaPlanDeudas>('E22', null, 6, planDeudas);
  casos<Parameters<typeof aplicarReglasIngreso>[0]>('E23', null, 5, aplicarReglasIngreso);
});

const centavos = fc.integer({ min: 0, max: 1e10 });

describe('propiedades', () => {
  it('multiplicarDividir es exacto por encima de 2^53', () => {
    expect(multiplicarDividir(9_007_199_254_740_991, 10_000, 10_000)).toBe(9_007_199_254_740_991);
    expect(multiplicarDividir(7, 1, 2, 'techo')).toBe(4);
    expect(multiplicarDividir(5, 1, 2, 'medio')).toBe(3);
    expect(() => multiplicarDividir(1, 1, 0)).toThrow(/c > 0/);
  });

  it('E18: aportar lo sugerido en cada pago siempre llega a la meta', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1e9 }),
        centavos,
        fc.integer({ min: 1, max: 24 }),
        (meta, saldo, n) => {
          const fechas_pago = Array.from(
            { length: n },
            (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`,
          );
          const r = estadoApartado({
            saldo,
            meta,
            desde: '2026-10-01',
            hoy: '2026-10-11',
            fecha_meta: '2026-12-31',
            fechas_pago,
          });
          if (r.estado === 'cumplida') expect(saldo).toBeGreaterThanOrEqual(meta);
          else expect(saldo + (r.aporte_por_pago ?? 0) * n).toBeGreaterThanOrEqual(meta);
        },
      ),
    );
  });

  it('E23: nunca aparta más que lo libre ni más que lo que falta', () => {
    fc.assert(
      fc.property(
        centavos,
        fc.integer({ min: -1e9, max: 1e10 }),
        fc.array(
          fc.record({ bp: fc.integer({ min: 1, max: 10_000 }), falta: fc.option(centavos, { nil: null }) }),
          { maxLength: 6 },
        ),
        (ingreso, libre, reglas) => {
          const r = aplicarReglasIngreso({
            ingreso,
            libre,
            reglas: reglas.map((x, i) => ({
              id: `r${i}`,
              apartado: `a${i}`,
              accion: { tipo: 'porcentaje' as const, bp: x.bp },
              faltante_meta: x.falta,
            })),
          });
          expect(r.reduce((s, x) => s + x.monto, 0)).toBeLessThanOrEqual(Math.max(0, libre));
          r.forEach((x, i) => {
            const falta = reglas[i]?.falta;
            if (typeof falta === 'number') expect(x.monto).toBeLessThanOrEqual(falta);
          });
        },
      ),
    );
  });

  it('E19: gastar lo que toca por día no rebasa el tope', () => {
    fc.assert(
      fc.property(centavos, centavos, fc.integer({ min: 1, max: 31 }), (limite, gastado, dia) => {
        const r = estadoPresupuesto({
          limite,
          ajustes: 0,
          gastado,
          desde: '2026-10-01',
          hasta: '2026-10-31',
          hoy: `2026-10-${String(dia).padStart(2, '0')}`,
        });
        if (r.estado !== 'excedido')
          expect(r.gastado + r.por_dia * r.dias_restantes).toBeLessThanOrEqual(r.tope);
        else expect(r.por_dia).toBe(0);
      }),
    );
  });

  it('E20: conservador ≤ base ≤ optimista cada día, a 365 días', () => {
    const evento = fc.record({
      concepto: fc.constant('x'),
      fecha: fc.integer({ min: 1, max: 28 }).map((d) => `2027-02-${String(d).padStart(2, '0')}`),
      monto: fc.integer({ min: -1e8, max: 1e8 }),
      certeza: fc.constantFrom('confirmado' as const, 'estimado' as const),
    });
    fc.assert(
      fc.property(
        fc.array(evento, { maxLength: 10 }),
        fc.array(centavos, { maxLength: 12 }),
        (eventos, semanas) => {
          const { conservador, base, optimista } = gastoDiarioEscenarios(semanas);
          const r = proyectarFlujo({
            hoy: '2026-10-11',
            dias: 365,
            saldo: 0,
            colchon: 0,
            eventos,
            gasto_diario: { conservador, base, optimista },
          });
          expect(r.base.serie).toHaveLength(366);
          for (let i = 0; i < 366; i++) {
            expect(r.conservador.serie[i]).toBeLessThanOrEqual(r.base.serie[i] ?? NaN);
            expect(r.base.serie[i]).toBeLessThanOrEqual(r.optimista.serie[i] ?? NaN);
          }
        },
      ),
      { numRuns: 30 },
    );
    expect(() =>
      proyectarFlujo({
        hoy: '2026-10-11',
        dias: 366,
        saldo: 0,
        colchon: 0,
        eventos: [],
        gasto_diario: { conservador: 0, base: 0, optimista: 0 },
      }),
    ).toThrow(/365/);
  });

  it('E22: lo pagado es exactamente deuda más intereses, y cada deuda se liquida una vez', () => {
    const deuda = fc.record({
      saldo: fc.integer({ min: 1, max: 1e8 }),
      tasa_anual_bp: fc.integer({ min: 0, max: 9000 }),
      pago_minimo: fc.integer({ min: 0, max: 1e6 }),
    });
    fc.assert(
      fc.property(
        fc.array(deuda, { minLength: 1, maxLength: 5 }),
        fc.integer({ min: 1e6, max: 1e8 }),
        fc.constantFrom('avalancha' as const, 'bola_de_nieve' as const),
        (lista, presupuesto_mensual, estrategia) => {
          const deudas = lista.map((d, i) => ({ id: `d${i}`, ...d }));
          const r = planDeudas({ deudas, presupuesto_mensual, estrategia, iva_interes_bp: 1600 });
          if (r.estado !== 'termina') return;
          expect(r.total_pagado).toBe(deudas.reduce((s, d) => s + d.saldo, 0) + (r.intereses ?? 0));
          expect(new Set(r.liquidadas.map((l) => l.id)).size).toBe(deudas.length);
        },
      ),
    );
  });
});
