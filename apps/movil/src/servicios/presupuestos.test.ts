import { beforeEach, describe, expect, it } from 'vitest';
import { crearApartado, obtenerApartado } from './apartados';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { calcularLibre } from './libre';
import {
  ajustarPresupuesto,
  fijarPresupuesto,
  listarPresupuestos,
  obtenerPresupuesto,
  pasarDePresupuestoAApartado,
  quitarPresupuesto,
} from './presupuestos';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
});

const gastar = (monto: number, categoria: string, fecha = '2026-10-11') =>
  registrarMovimiento(p.ctx, {
    tipo: 'gasto',
    monto,
    categoria,
    fecha,
    origenId: e.cuentas.efectivo as string,
  });
const fijar = (categoria: string, limite: number, periodo: 'semanal' | 'quincenal' | 'mensual' = 'mensual') =>
  fijarPresupuesto(p.ctx, { categoria, limite, periodo });

describe('presupuestos (E19)', () => {
  it('cuenta el gasto del periodo y del grupo, y no cambia lo libre', () => {
    const libre = calcularLibre(p.ctx).r.libre;
    const { presupuesto } = fijar('comida', 100_000);
    expect(calcularLibre(p.ctx).r.libre).toBe(libre);
    gastar(10_000, 'antojos');
    gastar(20_000, 'super', '2026-10-01');
    gastar(5_000, 'super', '2026-09-30');
    gastar(7_000, 'gasolina');
    expect(obtenerPresupuesto(p.ctx, presupuesto.id)).toMatchObject({
      nombre: 'comida',
      desde: '2026-10-01',
      hasta: '2026-10-31',
      gastado: 30_000,
      restante: 70_000,
      estado: 'bien',
    });
  });

  it('avisa cuando está por agotarse y ordena primero lo urgente', () => {
    fijar('todo', 10_000_000);
    fijar('gasolina', 10_000);
    fijar('comida', 10_000);
    gastar(8_000, 'gasolina');
    gastar(10_001, 'antojos');
    expect(listarPresupuestos(p.ctx).map((x) => [x.categoria, x.estado])).toEqual([
      ['comida', 'excedido'],
      ['gasolina', 'por_agotarse'],
      ['todo', 'bien'],
    ]);
  });

  it('anular un gasto lo descuenta del presupuesto', () => {
    const { presupuesto } = fijar('gasolina', 10_000);
    const g = gastar(8_000, 'gasolina');
    deshacer(p.ctx, g.deshacer);
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).gastado).toBe(0);
  });

  it('fijar otra vez reemplaza; deshacer regresa el anterior; quitar también se deshace', () => {
    fijar('comida', 100_000);
    const r = fijar('comida', 200_000, 'quincenal');
    expect(r.reemplazo).toBe(true);
    expect(listarPresupuestos(p.ctx).map((x) => x.limite)).toEqual([200_000]);
    deshacer(p.ctx, r.deshacer);
    const [unico] = listarPresupuestos(p.ctx);
    expect(unico?.limite).toBe(100_000);
    const q = quitarPresupuesto(p.ctx, unico?.id ?? '');
    expect(listarPresupuestos(p.ctx)).toEqual([]);
    deshacer(p.ctx, q.deshacer);
    expect(listarPresupuestos(p.ctx)).toHaveLength(1);
  });

  it('el ajuste vale solo en su periodo y se deshace una sola vez', () => {
    const { presupuesto } = fijar('comida', 100_000);
    const a = ajustarPresupuesto(p.ctx, { presupuestoId: presupuesto.id, monto: 50_000 });
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(150_000);
    p.reloj.fijar('2026-11-01');
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(100_000);
    p.reloj.fijar('2026-10-11');
    if (a.resultado !== 'hecho') throw new Error(a.resultado);
    deshacer(p.ctx, a.deshacer);
    deshacer(p.ctx, a.deshacer);
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(100_000);
  });

  it('«pasa 200 de entretenimiento a mi ahorro»: las dos cosas o ninguna', () => {
    const { presupuesto } = fijar('entretenimiento', 100_000);
    const { apartadoId } = crearApartado(p.ctx, { tipo: 'sobre', nombre: 'Ahorro' });
    const pasar = (monto: number) =>
      pasarDePresupuestoAApartado(p.ctx, { presupuestoId: presupuesto.id, apartadoId, monto });
    expect(pasar(100_001)).toEqual({ resultado: 'no_alcanza', por: 'presupuesto', maximo: 100_000 });
    expect(pasar(90_000)).toEqual({ resultado: 'no_alcanza', por: 'libre', maximo: 85_600 });
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(100_000);
    const r = pasar(20_000);
    expect(r).toMatchObject({ resultado: 'hecho', apartado: 'Ahorro', saldo: 20_000 });
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(80_000);
    if (r.resultado === 'hecho') deshacer(p.ctx, r.deshacer);
    expect(obtenerPresupuesto(p.ctx, presupuesto.id).tope).toBe(100_000);
    expect(obtenerApartado(p.ctx, apartadoId).saldo).toBe(0);
  });

  it('rechaza categorías y montos inválidos', () => {
    expect(() => fijar('sueldo', 100)).toThrow(/revisa/);
    expect(() => fijar('comida', 0)).toThrow(/revisa/);
  });
});
