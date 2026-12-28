import { beforeEach, describe, expect, it } from 'vitest';
import { listarAccionesAsistente } from './acciones';
import { gasto } from './consultas';
import { deshacer } from './deshacer';
import { anularMovimiento, registrarMovimiento } from './formulario';
import { listarMovimientos } from './movimientos';
import { partesDelGasto, repartirGasto } from './repartir';
import { repartirPorVoz } from './repartir-voz';
import { registrarTextoLocal } from './registrar';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
let id: string;
const HOY = '2026-10-11';
beforeEach(() => {
  p = abrirPrueba(HOY);
  e = cargarEscenario(p.ctx, escenario('e4-01'));
  id = registrarMovimiento(p.ctx, {
    tipo: 'gasto',
    monto: 50_000,
    categoria: 'super',
    comercio: 'Soriana',
    origenId: e.cuentas.bbva as string,
  }).transaccionId;
});
const porCategoria = () =>
  Object.fromEntries(gasto(p.ctx, HOY, HOY, null).porCategoria.map((c) => [c.slug, c.monto]));
const codigo = (f: () => unknown) => {
  try {
    f();
  } catch (x) {
    return (x as { codigo?: string }).codigo;
  }
  return null;
};

describe('repartir un gasto entre categorías', () => {
  it('sigue siendo un solo pago del mismo total, y cada categoría cuenta su parte', () => {
    const r = repartirGasto(p.ctx, id, [
      { categoria: 'super', monto: 30_001 },
      { categoria: 'transporte', monto: 19_999 },
    ]);
    expect(r.partes.map((x) => [x.categoria, x.monto])).toEqual([
      ['super', 30_001],
      ['transporte', 19_999],
    ]);
    expect(porCategoria()).toEqual({ super: 30_001, transporte: 19_999 });
    const hoy = listarMovimientos(p.ctx, { desde: HOY }).flatMap((d) => d.movimientos);
    expect(hoy).toHaveLength(1);
    expect(hoy[0]).toMatchObject({ monto: 50_000, comercio: 'Soriana' });
  });

  it('deshacer regresa el gasto como estaba', () => {
    const r = repartirGasto(p.ctx, id, [
      { categoria: 'super', monto: 10_000 },
      { categoria: 'transporte', monto: 40_000 },
    ]);
    deshacer(p.ctx, r.deshacer);
    expect(porCategoria()).toEqual({ super: 50_000 });
  });

  it('se puede volver a repartir y a juntar; la misma categoría dos veces se suma', () => {
    const r = repartirGasto(p.ctx, id, [
      { categoria: 'super', monto: 10_000 },
      { categoria: 'transporte', monto: 40_000 },
    ]);
    const junto = repartirGasto(p.ctx, r.transaccionId, [
      { categoria: 'transporte', monto: 20_000 },
      { categoria: 'transporte', monto: 30_000 },
    ]);
    expect(partesDelGasto(p.ctx, junto.transaccionId)).toHaveLength(1);
    expect(porCategoria()).toEqual({ transporte: 50_000 });
  });

  it('si no cuadra al centavo, o el movimiento ya no está, no cambia nada', () => {
    expect(codigo(() => repartirGasto(p.ctx, id, [{ categoria: 'super', monto: 49_999 }]))).toBe(
      'reparto_no_cuadra',
    );
    expect(
      codigo(() =>
        repartirGasto(p.ctx, id, [
          { categoria: 'super', monto: 60_000 },
          { categoria: 'transporte', monto: -10_000 },
        ]),
      ),
    ).toBe('monto_invalido');
    expect(porCategoria()).toEqual({ super: 50_000 });
    anularMovimiento(p.ctx, id);
    expect(codigo(() => repartirGasto(p.ctx, id, [{ categoria: 'super', monto: 50_000 }]))).toBe(
      'ya_anulada',
    );
  });

  it('un ingreso no se reparte', () => {
    const i = registrarMovimiento(p.ctx, {
      tipo: 'ingreso',
      monto: 100,
      categoria: 'sueldo',
      destinoId: e.cuentas.bbva as string,
    });
    expect(codigo(() => repartirGasto(p.ctx, i.transaccionId, [{ categoria: 'super', monto: 100 }]))).toBe(
      'correccion_no_soportada',
    );
  });

  it('por voz: lo que no se menciona se queda donde estaba', () => {
    const frase = 'de los 500 del súper, 200 fueron de transporte';
    expect(registrarTextoLocal(p.ctx, frase, 'voz')).toBeNull();
    const r = repartirPorVoz(p.ctx, frase, 'voz');
    expect(r?.texto).toMatch(/^Repartí ese gasto de \$500: Súper \$300 · Transporte \$200\.$/);
    expect(porCategoria()).toEqual({ super: 30_000, transporte: 20_000 });
    expect(listarAccionesAsistente(p.ctx).map((a) => a.accion)).toEqual(['repartir']);
    deshacer(p.ctx, r?.deshacer ?? '');
    expect(porCategoria()).toEqual({ super: 50_000 });
  });

  it('por voz: el último gasto, y avisa si las partes se pasan', () => {
    const frase = 'divide ese gasto en 400 de súper y 200 de transporte';
    expect(registrarTextoLocal(p.ctx, frase, 'voz')).toBeNull();
    expect(repartirPorVoz(p.ctx, frase, 'voz')).toMatchObject({ deshacer: null });
    expect(porCategoria()).toEqual({ super: 50_000 });
    expect(repartirPorVoz(p.ctx, 'de los 777 del súper, 200 fueron de transporte', 'voz')?.texto).toMatch(
      /^No encontré/,
    );
    expect(repartirPorVoz(p.ctx, 'gasté 500 en el súper', 'voz')).toBeNull();
  });
});
