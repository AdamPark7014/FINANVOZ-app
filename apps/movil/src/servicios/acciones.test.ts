import { beforeEach, describe, expect, it } from 'vitest';
import { esquema } from '@cartera/datos';
import { listarAccionesAsistente, vigilar } from './acciones';
import { aprenderAlias, aprenderCategoria } from './aprendizaje';
import { idCategoriaDe } from './catalogo';
import { listarMemoria, olvidar, olvidarTodo } from './memoria';
import { registrarTexto } from './registrar';
import { cargarEscenario, type EscenarioCargado } from './semilla';
import { abrirPrueba, escenario, type Prueba } from './__pruebas__/base';

let p: Prueba;
let e: EscenarioCargado;
beforeEach(() => {
  p = abrirPrueba('2026-10-11');
  e = cargarEscenario(p.ctx, escenario('e4-01'));
});

describe('catálogo de acciones (06 §7.1)', () => {
  it('lo que escribe queda anotado sin la frase ni montos; preguntar no deja rastro', async () => {
    await registrarTexto(p.ctx, 'tacos 80 en efectivo', 'voz');
    p.reloj.fijar('2026-10-12');
    await registrarTexto(p.ctx, 'aparta 100 para ahorrar', 'texto');
    await registrarTexto(p.ctx, '¿cuánto puedo gastar hoy?', 'voz');
    expect(listarAccionesAsistente(p.ctx).map((a) => [a.accion, a.origen])).toEqual([
      ['apartar', 'texto'],
      ['registrar', 'voz'],
    ]);
    const filas = p.ctx.db.select().from(esquema.auditoria).all();
    expect(JSON.stringify(filas)).not.toMatch(/tacos|8000|10000|ahorr/i);
  });

  it('una acción que pide confirmación no se puede aplicar sola', () => {
    expect(() =>
      vigilar(
        p.ctx,
        { intencion: 'configurar', ajuste: { tipo: 'saldo_cuenta', monto: 100 } },
        { resultado: 'plan', texto: '', deshacer: 'x' },
        'voz',
      ),
    ).toThrowError(expect.objectContaining({ codigo: 'accion_sin_confirmar' }));
    expect(listarAccionesAsistente(p.ctx)).toEqual([]);
  });
});

describe('memoria que se ve y se borra (06 §12)', () => {
  it('enseña lo aprendido y olvida uno o todo, sin tocar el nombre de la cuenta', () => {
    const bbva = e.cuentas.bbva as string;
    const antes = listarMemoria(p.ctx).length;
    aprenderAlias(p.ctx, 'la azul', bbva);
    aprenderCategoria(p.ctx, 'Oxxo', null, idCategoriaDe(p.ctx, 'antojos', 'gasto'));
    const memoria = listarMemoria(p.ctx);
    expect(memoria).toHaveLength(antes + 2);
    const alias = memoria.find((m) => m.tipo === 'alias' && m.dicho.includes('azul'));
    expect(alias).toMatchObject({ cuentaId: bbva });
    if (!alias) return;
    olvidar(p.ctx, alias);
    expect(listarMemoria(p.ctx)).toHaveLength(antes + 1);
    expect(() => olvidar(p.ctx, alias)).toThrowError(
      expect.objectContaining({ codigo: 'recuerdo_inexistente' }),
    );
    expect(olvidarTodo(p.ctx)).toBe(antes + 1);
    expect(listarMemoria(p.ctx)).toEqual([]);
  });

  it('después de olvidar, el nombre de la cuenta sigue funcionando por voz', async () => {
    olvidarTodo(p.ctx);
    const r = await registrarTexto(p.ctx, 'tacos 80 con BBVA', 'voz');
    expect(r).toMatchObject({ resultado: 'registrado', movimientos: [{ cuenta: 'BBVA Débito ••5521' }] });
  });
});
