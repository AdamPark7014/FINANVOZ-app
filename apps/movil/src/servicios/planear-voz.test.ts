import { beforeEach, describe, expect, it } from 'vitest';
import { sumarDias } from '@cartera/core';
import { listarApartados, listarReglas } from './apartados';
import { deshacer } from './deshacer';
import { registrarMovimiento } from './formulario';
import { libreAlDia } from './libre';
import { obtenerObservaciones } from './observaciones';
import { confirmarIngresoRecibido, listarOcurrencias, materializarOcurrencias } from './ocurrencias';
import { textoReglasAplicadas } from './planear-voz';
import { listarPresupuestos, presupuestoDe } from './presupuestos';
import { registrarTexto } from './registrar';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
});
const decir = (texto: string) => registrarTexto(p.ctx, texto, 'voz');
async function plan(texto: string) {
  const r = await decir(texto);
  if (r.resultado !== 'plan') throw new Error(`«${texto}» → ${r.resultado}`);
  return r;
}
async function preguntar(texto: string) {
  const r = await decir(texto);
  if (r.resultado !== 'consulta') throw new Error(`«${texto}» → ${r.resultado}`);
  return r.respuesta;
}
const total = () => listarApartados(p.ctx).total;

describe('planear hablando (06 §9.6)', () => {
  it('«aparta 100 para ahorrar» crea el sobre, baja lo libre y Deshacer lo deja como estaba', async () => {
    const libre = libreAlDia(p.ctx);
    const r = await plan('aparta 100 para ahorrar');
    expect(r.texto).toMatch(/^Aparté \$100 para Ahorro\. Llevas \$100\./);
    expect(total()).toBe(10_000);
    expect(libreAlDia(p.ctx)).toBe(libre - 10_000);
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarApartados(p.ctx).apartados).toEqual([]);
    expect(libreAlDia(p.ctx)).toBe(libre);
  });

  it('sin dinero libre no aparta, lo dice con la cifra y no deja un sobre vacío', async () => {
    const libre = libreAlDia(p.ctx);
    const r = await plan('aparta 5 mil para ahorrar');
    expect(r.deshacer).toBeNull();
    expect(r.texto).toContain('No aparté nada');
    expect(listarApartados(p.ctx).apartados).toEqual([]);
    expect(libreAlDia(p.ctx)).toBe(libre);
  });

  it('con dos metas y sin decir cuál, pregunta; la respuesta pegada a la frase lo resuelve', async () => {
    await plan('quiero juntar 20 mil para un viaje en diciembre');
    await plan('quiero juntar 5 mil para una bici');
    const r = await decir('aparta 50');
    expect(r).toMatchObject({ resultado: 'aclarar', opciones: ['Viaje', 'Bici'] });
    await plan('aparta 50, Bici');
    expect(listarApartados(p.ctx).apartados.map((a) => [a.nombre, a.saldo])).toEqual([
      ['Viaje', 0],
      ['Bici', 5_000],
    ]);
  });

  it('la meta dice cuánto apartar de cada pago y se puede preguntar cómo va', async () => {
    const r = await plan('quiero juntar 20 mil para un viaje en diciembre');
    expect(r.texto).toMatch(/^Meta Viaje: \$20,000 para el .*Apartando \$[\d,.]+ de cada pago/);
    await plan('aparta 100 para el viaje');
    expect((await preguntar('¿cómo va mi meta de viaje?')).texto).toMatch(
      /^En Viaje llevas \$100 de \$20,000; te faltan \$19,900\./,
    );
    expect((await preguntar('¿cómo van mis metas?')).lineas).toEqual([
      { etiqueta: 'Viaje', valor: '$100 de $20,000' },
    ]);
  });

  it('«cada que me paguen, aparta el 20%…» crea la regla y se cumple al confirmar la quincena', async () => {
    const r = await plan('cada que me paguen, aparta el 20% para mi fondo de emergencia');
    expect(r.texto).toMatch(/^Cada que te paguen, aparto el 20 % para Fondo de emergencia\./);
    materializarOcurrencias(p.ctx);
    p.reloj.fijar('2026-10-15');
    const o = listarOcurrencias(p.ctx, { estado: 'pendiente' }).find((x) => x.tipo === 'ingreso');
    if (!o) throw new Error('falta la quincena');
    confirmarIngresoRecibido(p.ctx, {
      programadoId: o.programadoId,
      fecha: o.fecha,
      destinoId: e.cuentas.bbva as string,
    });
    expect(total()).toBe(130_000);
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarReglas(p.ctx)).toEqual([]);
  });

  it('al registrar un ingreso por voz se sabe cuánto apartó la regla', async () => {
    await plan('cada que reciba dinero aparta el 20% para mi fondo de emergencia');
    p.reloj.fijar('2026-10-15');
    const r = await decir('me depositaron la quincena en BBVA, 4,500');
    if (r.resultado !== 'registrado') throw new Error(r.resultado);
    const aplicadas = r.movimientos[0]?.apartado ?? [];
    expect(aplicadas).toMatchObject([{ pedido: 90_000, monto: 90_000 }]);
    expect(textoReglasAplicadas(aplicadas)).toBe('Aparté $900 para Fondo de emergencia.');
    deshacer(p.ctx, r.deshacer);
    expect(total()).toBe(0);
  });

  it('presupuesto por voz, aviso cuando está por agotarse y pasar una parte a una meta', async () => {
    const sin = await plan('avísame cuando mi presupuesto de comida esté por agotarse');
    expect(sin.texto).toContain('Todavía no tienes presupuesto de comida');
    const r = await plan('no quiero gastar más de mil en comida al mes');
    expect(r.texto).toBe('Tu presupuesto de comida es de $1,000 al mes. Llevas $0 y te quedan $1,000.');
    const m = await plan('pasa 100 de mi presupuesto de comida a mi objetivo de ahorro');
    expect(total()).toBe(10_000);
    expect(presupuestoDe(p.ctx, 'comida')?.restante).toBe(90_000);
    deshacer(p.ctx, m.deshacer ?? '');
    expect(total()).toBe(0);
    expect(presupuestoDe(p.ctx, 'comida')?.restante).toBe(100_000);
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 90_000,
      categoria: 'super',
      origenId: e.cuentas.bbva as string,
    });
    expect(obtenerObservaciones(p.ctx)[0]).toMatchObject({ tipo: 'presupuesto', estado: 'por_agotarse' });
    expect((await preguntar('¿cuánto me queda de mi presupuesto de comida?')).texto).toContain(
      'te quedan $100',
    );
    deshacer(p.ctx, r.deshacer ?? '');
    expect(listarPresupuestos(p.ctx)).toEqual([]);
  });

  it('las preguntas contestan con cifras del libro y dicen cuándo son aproximadas', async () => {
    const libre = libreAlDia(p.ctx);
    expect((await preguntar('¿cuánto puedo gastar hasta mi próxima quincena?')).texto).toContain(
      `$${(libre / 100).toLocaleString('en-US')}`,
    );
    expect((await preguntar('¿cuál es mi patrimonio?')).texto).toMatch(/tienes \$[\d,]+ y debes \$2,000/);
    expect((await preguntar('¿cómo voy a cerrar el mes?')).texto).toContain('Es aproximado');
    expect((await preguntar('¿qué deuda pago primero?')).texto).toContain('Me falta la tasa');
    expect((await preguntar('¿cuánto tiempo podría vivir sin ingresos?')).texto).toContain(
      'Todavía no conozco',
    );
    for (let i = 0; i <= 30; i++) {
      registrarMovimiento(p.ctx, {
        tipo: 'gasto',
        monto: 1_000,
        categoria: 'super',
        fecha: sumarDias('2026-10-11', i),
        origenId: e.cuentas.efectivo as string,
      });
    }
    p.reloj.fijar('2026-11-11');
    expect((await preguntar('¿cuánto tiempo podría vivir sin ingresos?')).texto).toMatch(
      /^Sin ingresos te alcanzaría para 6 meses y 12 días, gastando \$300 al mes\.$/,
    );
  });
});
