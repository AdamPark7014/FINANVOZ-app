import fc from 'fast-check';
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorDominio } from '@cartera/core';
import { comprobarIntegridad } from '@cartera/datos';
import {
  apartar,
  buscarApartados,
  cambiarApartado,
  cambiarEstadoRegla,
  cerrarApartado,
  crearApartado,
  crearReglaIngreso,
  listarApartados,
  listarReglas,
  obtenerApartado,
  retirarApartado,
} from './apartados';
import { procesarApertura } from './apertura';
import { aplicarCorreccion } from './correcciones';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { obtenerHoy } from './hoy';
import { libreAlDia } from './libre';
import { confirmarIngresoRecibido, listarOcurrencias } from './ocurrencias';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
  procesarApertura(p.ctx);
});

const cuenta = (clave: string) => e.cuentas[clave] as string;
const libre = () => libreAlDia(p.ctx);
const codigo = (f: () => unknown) => {
  try {
    f();
  } catch (error) {
    if (error instanceof ErrorDominio) return error.codigo;
    throw error;
  }
  return 'sin_error';
};
const viaje = (meta = 1_000_000, fechaMeta: string | null = '2026-12-31') =>
  crearApartado(p.ctx, { tipo: 'meta', nombre: 'Viaje', meta, fechaMeta }).apartadoId;
const asientos = () => p.ctx.db.get<{ n: number }>(sql`SELECT count(*) AS n FROM asiento`)?.n;
const saldo = (id: string) => obtenerApartado(p.ctx, id).saldo;
const ingreso = (monto = 650_000, categoria = 'sueldo') =>
  registrarMovimiento(p.ctx, { tipo: 'ingreso', monto, categoria, destinoId: cuenta('bbva') });

describe('metas y sobres (E18)', () => {
  it('apartar baja lo libre en la misma cantidad, sin tocar el libro, y sale en lo reservado', () => {
    const antes = libre();
    const n = asientos();
    const id = viaje();
    const r = apartar(p.ctx, { apartadoId: id, monto: 50_000, origen: 'voz' });
    expect(r).toMatchObject({ resultado: 'hecho', nombre: 'Viaje', monto: 50_000, saldo: 50_000 });
    expect(antes).toBe(85_600);
    expect(libre()).toBe(35_600);
    expect(asientos()).toBe(n);
    const hoy = obtenerHoy(p.ctx);
    expect(hoy.desglose.apartados).toBe(50_000);
    expect(hoy.reservadoDetalle).toContainEqual({
      tipo: 'apartado',
      concepto: 'Viaje',
      monto: 50_000,
      fecha: null,
    });
    expect(hoy.reservadoDetalle.reduce((s, c) => s + c.monto, 0)).toBe(hoy.reservado);
    if (r.resultado === 'hecho') deshacer(p.ctx, r.deshacer);
    expect(libre()).toBe(antes);
    expect(obtenerApartado(p.ctx, id).movimientos.map((m) => m.monto)).toEqual([-50_000, 50_000]);
  });

  it('sin haber abierto Hoy, los pagos por venir igual cuentan', () => {
    const nueva = abrirPrueba('2026-10-11');
    cargarEscenario(nueva.ctx, escenario('e4-01'));
    const { apartadoId } = crearApartado(nueva.ctx, { tipo: 'sobre', nombre: 'Ahorro' });
    expect(apartar(nueva.ctx, { apartadoId, monto: 100_000 })).toMatchObject({ maximo: 85_600 });
  });

  it('no deja apartar más de lo libre ni retirar más de lo apartado, y dice el máximo', () => {
    const id = viaje();
    expect(apartar(p.ctx, { apartadoId: id, monto: 85_601 })).toEqual({
      resultado: 'no_alcanza',
      nombre: 'Viaje',
      maximo: 85_600,
    });
    expect(apartar(p.ctx, { apartadoId: id, monto: 85_600 }).resultado).toBe('hecho');
    expect(retirarApartado(p.ctx, { apartadoId: id, monto: 85_601 })).toMatchObject({ maximo: 85_600 });
    expect(retirarApartado(p.ctx, { apartadoId: id, monto: 600 })).toMatchObject({ saldo: 85_000 });
    expect(libre()).toBe(600);
  });

  it('la misma clave no aparta dos veces; con otros datos es un error', () => {
    const id = viaje();
    const entrada = { apartadoId: id, monto: 1_000, claveIdempotencia: 'voz:1' };
    const a = apartar(p.ctx, entrada);
    expect(apartar(p.ctx, entrada)).toEqual(a);
    expect(saldo(id)).toBe(1_000);
    expect(codigo(() => apartar(p.ctx, { ...entrada, monto: 2_000 }))).toBe('clave_repetida');
  });

  it('valida nombre repetido, fecha pasada y montos', () => {
    viaje();
    expect(codigo(() => crearApartado(p.ctx, { tipo: 'sobre', nombre: 'el viaje' }))).toBe(
      'apartado_repetido',
    );
    expect(
      codigo(() =>
        crearApartado(p.ctx, { tipo: 'meta', nombre: 'Auto', meta: 100, fechaMeta: '2026-10-11' }),
      ),
    ).toBe('fecha_invalida');
    expect(codigo(() => crearApartado(p.ctx, { tipo: 'meta', nombre: 'Auto', meta: 1.5 }))).toBe(
      'apartado_invalido',
    );
  });

  it('calcula avance y aporte por pago con las fechas del ingreso', () => {
    const id = viaje(1_000_000, '2026-12-31');
    apartar(p.ctx, { apartadoId: id, monto: 40_000 });
    // 15 y 30 oct, 13 y 30 nov, 15 y 31 dic: seis pagos.
    expect(listarApartados(p.ctx).apartados[0]).toMatchObject({
      estado: 'en_camino',
      avance: 4,
      faltante: 960_000,
      pagosRestantes: 6,
      aportePorPago: 160_000,
    });
  });

  it('cambiar, cerrar y deshacer cada cosa', () => {
    const id = viaje();
    const cambio = cambiarApartado(p.ctx, id, { nombre: 'Playa', fechaMeta: null });
    expect(obtenerApartado(p.ctx, id)).toMatchObject({ nombre: 'Playa', estado: 'sin_fecha' });
    deshacer(p.ctx, cambio.deshacer);
    expect(obtenerApartado(p.ctx, id)).toMatchObject({ nombre: 'Viaje', fechaMeta: '2026-12-31' });

    apartar(p.ctx, { apartadoId: id, monto: 10_000 });
    const cierre = cerrarApartado(p.ctx, id);
    expect(cierre.liberado).toBe(10_000);
    expect(libre()).toBe(85_600);
    expect(listarApartados(p.ctx).apartados).toEqual([]);
    deshacer(p.ctx, cierre.deshacer);
    expect(saldo(id)).toBe(10_000);
    expect(libre()).toBe(75_600);
  });

  it('deshacer una entrada de la que ya se sacó dinero regresa solo lo que queda', () => {
    const id = viaje();
    const r = apartar(p.ctx, { apartadoId: id, monto: 10_000 });
    retirarApartado(p.ctx, { apartadoId: id, monto: 7_000 });
    if (r.resultado === 'hecho') {
      deshacer(p.ctx, r.deshacer);
      deshacer(p.ctx, r.deshacer);
    }
    expect(saldo(id)).toBe(0);
  });

  it('busca por nombre sin acentos ni artículos', () => {
    const id = crearApartado(p.ctx, { tipo: 'sobre', nombre: 'Fondo de emergencia' }).apartadoId;
    viaje();
    for (const t of ['mi fondo de emergencia', 'emergencia', 'EMERGÉNCIA']) {
      expect(buscarApartados(p.ctx, t).map((a) => a.id)).toEqual([id]);
    }
    expect(buscarApartados(p.ctx, 'coche')).toEqual([]);
  });

  it('propiedad: con cualquier serie de operaciones el saldo nunca es negativo y lo libre cuadra', () => {
    const id = crearApartado(p.ctx, { tipo: 'sobre', nombre: 'Sobre' }).apartadoId;
    const inicial = libre();
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.boolean(), fc.integer({ min: 1, max: 120_000 })), { maxLength: 6 }),
        (pasos) => {
          for (const [entra, monto] of pasos) {
            (entra ? apartar : retirarApartado)(p.ctx, { apartadoId: id, monto });
            const s = saldo(id);
            expect(s).toBeGreaterThanOrEqual(0);
            const l = libre();
            expect(l).toBe(inicial - s);
            expect(l).toBeGreaterThanOrEqual(0);
          }
        },
      ),
      { numRuns: 25 },
    );
  }, 30_000);
});

describe('reglas de ingreso (E23)', () => {
  const regla = (id: string, bp = 2_000, alcance: 'pago' | 'todo' = 'pago') =>
    crearReglaIngreso(p.ctx, { apartadoId: id, accion: { tipo: 'porcentaje', bp }, alcance });

  it('«cada que me paguen, aparta el 20 %»: corre con el pago, una sola vez, y lo dice', () => {
    const id = viaje();
    const r = regla(id);
    expect(r.frase).toBe('Cada que te paguen, aparto el 20 % para Viaje.');
    p.reloj.fijar('2026-10-15');
    const m = ingreso();
    expect(m.cobertura?.decision).toBe('cubierta');
    expect(m.apartado).toEqual([
      { reglaId: r.reglaId, nombre: 'Viaje', pedido: 130_000, monto: 130_000, estado: 'completa' },
    ]);
    expect(saldo(id)).toBe(130_000);
    expect(listarReglas(p.ctx)[0]?.ejecuciones).toMatchObject([{ monto: 130_000, revertida: false }]);
    expect(comprobarIntegridad(p.ctx.db)).toEqual([]);
  });

  it('«Sí, ya llegó» también corre la regla', () => {
    const id = viaje();
    regla(id);
    p.reloj.fijar('2026-10-15');
    obtenerHoy(p.ctx);
    const [o] = listarOcurrencias(p.ctx, { tipo: 'ingreso', estado: 'pendiente' });
    if (!o) throw new Error('sin ocurrencia');
    const m = confirmarIngresoRecibido(p.ctx, {
      programadoId: o.programadoId,
      fecha: o.fecha,
      destinoId: cuenta('bbva'),
    });
    expect(m.apartado).toMatchObject([{ monto: 130_000 }]);
    expect(saldo(id)).toBe(130_000);
  });

  it('un ingreso que no es tu pago solo corre las de «cualquier ingreso»', () => {
    const id = viaje();
    regla(id);
    expect(ingreso(10_000, 'ventas').apartado).toEqual([]);
    regla(id, 1_000, 'todo');
    expect(ingreso(10_000, 'ventas').apartado).toMatchObject([{ monto: 1_000 }]);
  });

  it('anular el ingreso regresa lo apartado; corregirlo vuelve a calcular', () => {
    const id = viaje();
    regla(id);
    p.reloj.fijar('2026-10-15');
    const m = ingreso();
    const c = aplicarCorreccion(p.ctx, m.transaccionId, { monto: 700_000 });
    expect(saldo(id)).toBe(140_000);
    deshacer(p.ctx, c.deshacer);
    expect(saldo(id)).toBe(130_000);
    const vigente = listarReglas(p.ctx)[0]?.ejecuciones.find((x) => !x.revertida);
    if (!vigente) throw new Error('sin ejecución');
    deshacer(p.ctx, vigente.transaccionId);
    expect(saldo(id)).toBe(0);
    expect(listarReglas(p.ctx)[0]?.ejecuciones.every((x) => x.revertida)).toBe(true);
  });

  it('no toca ingresos registrados antes de la regla aunque se corrijan después', () => {
    const id = viaje();
    p.reloj.fijar('2026-10-15');
    const m = ingreso();
    regla(id);
    aplicarCorreccion(p.ctx, m.transaccionId, { monto: 700_000 });
    expect(saldo(id)).toBe(0);
  });

  it('nunca aparta más de lo libre: aplica una parte y lo dice', () => {
    const id = viaje();
    regla(id, 10_000);
    p.reloj.fijar('2026-10-15');
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 200_000,
      categoria: 'hogar',
      origenId: cuenta('bbva'),
    });
    const m = ingreso();
    // Libre con el ingreso: 85,600 − 200,000 + 650,000.
    expect(m.apartado).toMatchObject([{ estado: 'parcial', pedido: 650_000, monto: 535_600 }]);
    expect(libre()).toBe(0);
  });

  it('en pausa no corre, repetida no se crea, y deshacer la borra', () => {
    const id = viaje();
    const r = regla(id);
    expect(codigo(() => regla(id))).toBe('regla_repetida');
    const pausa = cambiarEstadoRegla(p.ctx, r.reglaId, 'pausada');
    p.reloj.fijar('2026-10-15');
    expect(ingreso().apartado).toEqual([]);
    deshacer(p.ctx, pausa.deshacer);
    expect(listarReglas(p.ctx)[0]?.estado).toBe('activa');
    deshacer(p.ctx, r.deshacer);
    expect(listarReglas(p.ctx)).toEqual([]);
  });
});
