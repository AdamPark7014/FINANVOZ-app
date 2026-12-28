import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { construirGasto, construirIngreso, sumarDias } from '@cartera/core';
import { listarMovimientos, listarParteMovimientos, type FiltroMovimientos } from './movimientos';
import { cargarEscenario } from './semilla';
import { abrirPrueba, escenario } from './__pruebas__/base';

/**
 * Leer solo lo que se muestra no puede cambiar lo que se muestra: con límite, por partes o por búsqueda sale lo mismo
 * que al leer el historial completo y recortarlo.
 */
const PALABRAS = ['Café', 'cafe Ñandú', 'OXXO', 'súper  grande', 'Uber 250', 'Renta', null] as const;

function conHistorial(n: number, dias: number) {
  const p = abrirPrueba('2026-10-11');
  const e = cargarEscenario(p.ctx, escenario('e4-01'));
  const pagos = Object.values(e.cuentas) as string[];
  p.ctx.db.transaction(() => {
    for (let i = 0; i < n; i++) {
      const pago = pagos[(i * 7) % pagos.length] as string;
      const monto = 100 * (1 + ((i * 31) % 900)) + (i % 100);
      const descripcion = PALABRAS[i % 7];
      const comercio = PALABRAS[(i * 3) % 7];
      p.ctx.libro.registrar({
        ...(i % 4 === 0
          ? construirIngreso({ destino: pago, categoria: 'cat:personal:ventas', monto })
          : construirGasto({
              categoria: i % 3 === 0 ? 'cat:personal:super' : 'cat:personal:antojos',
              pago,
              monto,
            })),
        fecha: sumarDias(e.hoy, -((i * 13) % dias)),
        origen: 'manual',
        claveIdempotencia: `partes:${i}`,
        ...(descripcion ? { descripcion } : {}),
        ...(comercio ? { comercio } : {}),
      });
    }
  });
  return { p, ctx: p.ctx, hoy: e.hoy, pagos };
}

const planos = (dias: ReturnType<typeof listarParteMovimientos>['dias']) =>
  dias.flatMap((d) => d.movimientos);

describe('Movimientos sin leer todo el historial', () => {
  it('con límite sale el principio de la lista completa, con cualquier filtro', () => {
    const { p, ctx, hoy, pagos } = conHistorial(700, 200);
    const filtros: FiltroMovimientos[] = [
      {},
      { cuentaId: pagos[0] as string },
      { cuentaId: 'no-existe' },
      { categoria: 'super' },
      { soloGastos: true },
      { sentido: 'entrada' },
      { medio: 'tarjeta' },
      { desde: sumarDias(hoy, -40) },
      ...['cafe', 'ñandu', '25', 'zzz', '%', "'", 'super grande'].map((texto) => ({ texto })),
      { texto: 'oxxo', sentido: 'salida' },
    ];
    for (const f of filtros) {
      const completa = planos(listarMovimientos(ctx, f));
      for (const limite of [1, 5, 70, 600]) {
        expect(planos(listarMovimientos(ctx, { ...f, limite })), JSON.stringify(f)).toEqual(
          completa.slice(0, limite),
        );
      }
    }
    p.base.cerrar();
  }, 60_000);

  it('la búsqueda encuentra lo mismo que revisar uno por uno', () => {
    const { p, ctx } = conHistorial(700, 200);
    const todos = planos(listarMovimientos(ctx));
    const textos = (m: (typeof todos)[number]) => `${m.descripcion ?? ''}|${m.comercio ?? ''}`;
    const cafes = todos.filter((m) => /caf[eé]/i.test(textos(m)));
    expect(cafes.length).toBeGreaterThan(100);
    expect(planos(listarMovimientos(ctx, { texto: 'CAFÉ' }))).toEqual(cafes);
    const con25 = todos.filter(
      (m) => String(Math.floor(m.monto / 100)).includes('25') || textos(m).includes('25'),
    );
    expect(planos(listarMovimientos(ctx, { texto: '25' }))).toEqual(con25);
    p.base.cerrar();
  }, 60_000);

  it('por partes: días completos, sin huecos y hasta el final', () => {
    const { p, ctx, hoy } = conHistorial(700, 200);
    const filtros: Omit<FiltroMovimientos, 'limite'>[] = [
      {},
      { texto: 'cafe' },
      { desde: sumarDias(hoy, -40) },
    ];
    for (const f of filtros) {
      const completa = listarMovimientos(ctx, f);
      let cuantos = 50;
      for (;;) {
        const parte = listarParteMovimientos(ctx, f, cuantos);
        // Mismos días y mismos totales que la lista completa: el último día no sale a medias.
        expect(parte.dias).toEqual(completa.slice(0, parte.dias.length));
        expect(parte.hayMas).toBe(parte.dias.length < completa.length);
        if (!parte.hayMas) break;
        expect(planos(parte.dias).length).toBeGreaterThanOrEqual(cuantos);
        cuantos += 50;
      }
    }
    p.base.cerrar();
  }, 60_000);

  it('por partes: alcanza al movimiento viejo que se quiere abrir', () => {
    const { p, ctx } = conHistorial(700, 200);
    const viejo = planos(listarMovimientos(ctx)).at(-3);
    const parte = listarParteMovimientos(ctx, {}, 20, viejo?.id ?? null);
    expect(planos(parte.dias).some((m) => m.id === viejo?.id)).toBe(true);
    expect(listarParteMovimientos(ctx, {}, 20, 'no-existe').dias).toEqual(
      listarParteMovimientos(ctx, {}, 20).dias,
    );
    p.base.cerrar();
  }, 60_000);

  it('RNF-01: con 25,000 movimientos, los últimos 4 y la primera parte salen al momento', () => {
    const { p, ctx, pagos } = conHistorial(25_000, 730);
    const medir = (f: () => void): number => {
      f();
      const t = [0, 1, 2].map(() => {
        const a = performance.now();
        f();
        return performance.now() - a;
      });
      return t.sort((a, b) => a - b)[1] as number;
    };
    const tiempos = {
      ultimos: medir(() => listarMovimientos(ctx, { limite: 4 })),
      cuenta: medir(() => listarMovimientos(ctx, { cuentaId: pagos[0] as string, limite: 5 })),
      parte: medir(() => listarParteMovimientos(ctx, {}, 100)),
      busqueda: medir(() => listarMovimientos(ctx, { texto: 'zzz', limite: 21 })),
    };
    console.info(`RNF-01 Movimientos (Node): ${JSON.stringify(tiempos)}`);
    // Antes, unos 2,000 ms cada uno. El margen es para servidores cargados, no para volver a leerlo todo.
    expect(tiempos.ultimos).toBeLessThan(100);
    expect(tiempos.cuenta).toBeLessThan(100);
    expect(tiempos.parte).toBeLessThan(200);
    expect(tiempos.busqueda).toBeLessThan(1_000);
    p.base.cerrar();
  }, 180_000);
});
