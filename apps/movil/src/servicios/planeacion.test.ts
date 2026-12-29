import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { sumarDias } from '@cartera/core';
import { fijarColchon } from './ajustes';
import { apartar, crearApartado } from './apartados';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { liquidez } from './libre';
import { crearPersona, registrarPrestamo } from './personas';
import {
  actualizarPartida,
  agregarPartida,
  calendario,
  obtenerPatrimonio,
  planDeDeudas,
  pronosticar,
  quitarPartida,
} from './planeacion';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
});
const cuenta = (clave: string) => e.cuentas[clave] as string;
const gastar = (monto: number, categoria: string, fecha: string, origen = 'efectivo') =>
  registrarMovimiento(p.ctx, { tipo: 'gasto', monto, categoria, fecha, origenId: cuenta(origen) });

describe('pronóstico (E20)', () => {
  it('cuadra: saldo de hoy + eventos = saldo final, sin gastos registrados', () => {
    const r = pronosticar(p.ctx, 40);
    expect(r.saldo).toBe(liquidez(p.ctx));
    expect(r.suficiente).toBe(false);
    const total = r.eventos.reduce((s, x) => s + x.monto, 0);
    expect(r.escenarios.base.saldo_final).toBe(r.saldo + total);
    // La Nu vence el 18 de noviembre (corte del 28 de octubre).
    expect(r.eventos.map((x) => [x.concepto, x.fecha, x.monto])).toEqual(
      expect.arrayContaining([
        ['tanda', '2026-10-13', -50_000],
        ['internet', '2026-10-14', -67_400],
        ['quincena', '2026-10-15', 650_000],
        ['quincena', '2026-10-30', 650_000],
        ['renta', '2026-10-31', -450_000],
      ]),
    );
    expect(r.eventos.filter((x) => x.tipo === 'tarjeta').reduce((s, x) => s + x.monto, 0)).toBe(-200_000);
    expect(r.estado).toBe('llega_bien');
    expect(r.tarjetasDespues).toBe(0);
  });

  it('dice la deuda de tarjeta que se paga después del plazo y si a Hoy ya le falta', () => {
    const r = pronosticar(p.ctx, 30);
    expect(r.eventos.some((x) => x.tipo === 'tarjeta')).toBe(false);
    expect(r.tarjetasDespues).toBe(200_000);
    expect(r.hoyFalta).toBe(false);
    fijarColchon(p.ctx, 200_000);
    const corto = pronosticar(p.ctx, 30);
    expect(corto.hoyFalta).toBe(true);
    // La regla de E20 no cambia: solo se sabe más.
    expect(corto.escenarios.base.saldo_final).toBe(r.escenarios.base.saldo_final);
  });

  it('a un año sigue las mismas reglas más allá de lo ya anotado, sin repetir ni saltar días', () => {
    const ingresos = pronosticar(p.ctx, 365).eventos.filter((x) => x.tipo === 'ingreso');
    expect(new Set(ingresos.map((x) => x.fecha)).size).toBe(ingresos.length);
    expect(ingresos).toHaveLength(24);
  });

  it('aprende el gasto diario y avisa cuando se queda corto', () => {
    p.reloj.fijar('2026-10-11');
    for (let i = 1; i <= 35; i++) gastar(60_000, 'super', sumarDias('2026-10-11', i), 'bbva');
    p.reloj.fijar('2026-11-16');
    const r = pronosticar(p.ctx, 60);
    expect(r.suficiente).toBe(true);
    expect(r.gastoDiario.base).toBe(60_000);
    expect(r.estado).toBe('se_queda_corto');
    expect(r.escenarios.base.primer_negativo).not.toBeNull();
  });

  it('un ingreso que ya debió llegar no cuenta en el conservador', () => {
    pronosticar(p.ctx, 10);
    p.reloj.fijar('2026-10-17');
    const r = pronosticar(p.ctx, 5);
    const quincena = r.eventos.find((x) => x.tipo === 'ingreso');
    expect(quincena).toMatchObject({ certeza: 'estimado', vencido: true });
    expect(r.escenarios.base.saldo_final - r.escenarios.conservador.saldo_final).toBe(650_000);
  });

  it('el calendario trae cada día con sus eventos y saldos', () => {
    const r = pronosticar(p.ctx, 10);
    const dias = calendario(r);
    expect(dias).toHaveLength(11);
    expect(dias.flatMap((d) => d.eventos)).toHaveLength(r.eventos.length);
    expect(dias.at(-1)?.saldos.base).toBe(r.escenarios.base.saldo_final);
  });

  it('lo apartado se dice aparte y no cambia el saldo', () => {
    const { apartadoId } = crearApartado(p.ctx, { tipo: 'sobre', nombre: 'Ahorro' });
    const antes = pronosticar(p.ctx, 10).saldo;
    apartar(p.ctx, { apartadoId, monto: 10_000 });
    expect(pronosticar(p.ctx, 10)).toMatchObject({ saldo: antes, apartado: 10_000 });
  });

  it('rechaza plazos fuera de 1 a 365', () => {
    expect(() => pronosticar(p.ctx, 366)).toThrow(/365/);
  });
});

describe('patrimonio y autonomía (E21)', () => {
  it('el neto es la suma de todos los saldos que no son ingreso, gasto ni capital', () => {
    const personaId = crearPersona(p.ctx, { nombre: 'Persona de prueba' });
    registrarPrestamo(p.ctx, {
      tipo: 'prestamo_otorgado',
      personaId,
      monto: 30_000,
      cuentaId: cuenta('efectivo'),
    });
    const r = obtenerPatrimonio(p.ctx);
    const suma = p.ctx.db.get<{ n: number }>(sql`
      SELECT sum(a.monto) AS n FROM asiento a JOIN cuenta c ON c.id = a.cuenta_id
      WHERE c.naturaleza IN ('activo','pasivo','contraparte') AND c.espacio = 'personal'`)?.n;
    expect(r.neto).toBe(suma);
    expect(r).toMatchObject({ activos: 423_000, pasivos: 200_000, neto: 223_000, liquido: 393_000 });
    expect(r.autonomia.dias).toBeNull();
  });

  it('lo que declaras suma o resta, se actualiza, envejece y se deshace', () => {
    const coche = agregarPartida(p.ctx, {
      clase: 'activo',
      tipo: 'vehiculo',
      nombre: 'Coche',
      monto: 15_000_000,
    });
    agregarPartida(p.ctx, { clase: 'deuda', tipo: 'credito_auto', nombre: 'Crédito', monto: 9_000_000 });
    const base = 223_000;
    expect(obtenerPatrimonio(p.ctx).neto).toBe(base + 6_000_000);
    const c = actualizarPartida(p.ctx, coche.partidaId, 14_000_000);
    expect(obtenerPatrimonio(p.ctx).neto).toBe(base + 5_000_000);
    deshacer(p.ctx, c.deshacer);
    expect(obtenerPatrimonio(p.ctx).neto).toBe(base + 6_000_000);
    const q = quitarPartida(p.ctx, coche.partidaId);
    expect(obtenerPatrimonio(p.ctx).neto).toBe(base - 9_000_000);
    deshacer(p.ctx, q.deshacer);
    p.reloj.fijar('2027-05-01');
    expect(obtenerPatrimonio(p.ctx).tienes.find((l) => l.id === coche.partidaId)?.porActualizar).toBe(true);
    deshacer(p.ctx, coche.deshacer);
    expect(obtenerPatrimonio(p.ctx).neto).toBe(base - 9_000_000);
  });

  it('«¿cuánto podría vivir sin ingresos?»: descuenta lo que se debe y separa lo esencial', () => {
    for (let i = 0; i <= 30; i++)
      gastar(1_000, i % 2 ? 'super' : 'entretenimiento', sumarDias('2026-10-11', i));
    p.reloj.fijar('2026-11-11');
    const { autonomia } = obtenerPatrimonio(p.ctx);
    // 423,000 − 31,000 gastados − 200,000 de la Nu; 31 días a 1,000 y quince de ellos de súper.
    expect(autonomia).toMatchObject({
      disponible: 192_000,
      gastoMensual: 30_000,
      gastoMensualEsencial: 14_517,
      dias: 192,
      diasEsencial: 396,
      suficiente: true,
    });
  });
});

describe('plan de deudas (E22)', () => {
  it('compara las dos estrategias y dice qué deudas no tienen tasa', () => {
    agregarPartida(p.ctx, {
      clase: 'deuda',
      tipo: 'prestamo',
      nombre: 'Banco',
      monto: 1_000_000,
      tasaAnualBp: 3_000,
      pagoMensual: 50_000,
    });
    const r = planDeDeudas(p.ctx, 150_000);
    expect(r.total).toBe(1_200_000);
    expect(r.sinTasa).toEqual([cuenta('nu')]);
    expect(r.estrategias.avalancha.estado).toBe('termina');
    expect(r.estrategias.avalancha.intereses ?? 0).toBeLessThanOrEqual(
      r.estrategias.bola_de_nieve.intereses ?? 0,
    );
    expect(planDeDeudas(p.ctx, 40_000).estrategias.avalancha.estado).toBe('no_alcanza');
  });
});
