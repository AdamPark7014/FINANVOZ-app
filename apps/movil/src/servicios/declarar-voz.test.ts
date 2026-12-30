import { describe, expect, it } from 'vitest';
import { CUENTAS_SISTEMA } from '@cartera/datos';
import { TIPOS_MOVIMIENTO, type Interpretacion, type Movimiento } from '@cartera/nlu';
import { aceptarConsentimiento } from '../privacidad/consentimiento';
import { cuentasPropias } from './catalogo';
import { confirmarDicho, declararPorVoz, type PropuestaDicha } from './declarar-voz';
import { deshacer } from './deshacer';
import type { EntradaMovimiento } from './formulario';
import { anotacionesDe } from './notas';
import { agregarCuenta, agregarTarjetaCredito } from './onboarding';
import { listarPersonas } from './personas';
import {
  aplicarEleccion,
  confirmarRegistro,
  registrarTexto,
  registrarTextoLocal,
  type ResultadoTexto,
} from './registrar';
import { abrirPrueba } from './__pruebas__/base';
import { nubeFalsa } from './__pruebas__/nube';

type De<R extends ResultadoTexto['resultado']> = Extract<ResultadoTexto, { resultado: R }>;

function preparar() {
  const p = abrirPrueba();
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  const efectivo = agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: 1_000_000 });
  const bbva = agregarCuenta(p.ctx, { subtipo: 'debito', nombre: 'BBVA', saldo: 2_000_000 });
  const ahorro = agregarCuenta(p.ctx, { subtipo: 'ahorro', nombre: 'Ahorro Nu', saldo: 100_000 });
  const nu = agregarTarjetaCredito(p.ctx, {
    nombre: 'Nu',
    diaCorte: 28,
    diaLimitePago: 18,
    limiteCredito: 5_000_000,
    saldo: 0,
    modo: 'totalero',
  });
  /** Lo que hace el asistente antes de preguntarle a la nube. */
  const oir = (texto: string): ResultadoTexto => {
    const r = registrarTextoLocal(p.ctx, texto, 'voz') ?? declararPorVoz(p.ctx, texto, 'voz');
    if (!r) throw new Error(`no se entendió: ${texto}`);
    return r;
  };
  const como = <R extends ResultadoTexto['resultado']>(resultado: R, texto: string): De<R> => {
    const r = oir(texto);
    if (r.resultado !== resultado)
      throw new Error(`«${texto}»: se esperaba ${resultado}, llegó ${JSON.stringify(r)}`);
    return r as De<R>;
  };
  const dicho = <T extends PropuestaDicha['tipo']>(tipo: T, texto: string) => {
    const { propuesta } = como('confirmar_dicho', texto);
    if (propuesta.tipo !== tipo) throw new Error(`se esperaba ${tipo}, llegó ${propuesta.tipo}`);
    return propuesta as Extract<PropuestaDicha, { tipo: T }>;
  };
  const guardar = (r: De<'confirmar'>, elegidas: Record<string, string> = {}) =>
    confirmarRegistro(
      p.ctx,
      r.propuestas.map((x) => ({ ...x.entrada, ...elegidas }) as EntradaMovimiento),
      'voz',
      { personas: r.propuestas.map((x) => x.persona), ...(r.anotar ? { anotar: r.anotar } : {}) },
    );
  return { ...p, efectivo, bbva, ahorro, nu, oir, como, dicho, guardar };
}

describe('ningún tipo de movimiento se queda sin registrar (06 §9.18)', () => {
  const extras: readonly [string, Partial<Movimiento>][] = [
    ['sin nada más', {}],
    ['con persona', { contraparte: 'mi hermana' }],
    ['a meses', { msi: { meses: 6 } }],
    ['dividido', { division: { partes: 3 } }],
    ['dividido y a meses', { division: { partes: 3 }, msi: { meses: 6 } }],
    ['del negocio', { espacio: 'negocio' }],
    ['aproximado', { aproximado: true }],
    ['a una cuenta que no existe', { origen: { tipo: 'debito', alias: 'azul' } }],
    ['desde el ahorro', { origen: { tipo: 'debito', alias: 'ahorro' } }],
  ];
  it.each(TIPOS_MOVIMIENTO.flatMap((tipo) => extras.map(([como, extra]) => [tipo, como, extra] as const)))(
    '%s %s: se guarda, se confirma o se pregunta lo que falta',
    async (tipo, _como, extra) => {
      const p = preparar();
      const interpretacion = {
        intencion: 'registrar',
        movimientos: [{ tipo, monto: 50_000, fecha: p.ctx.reloj.hoy(), descripcion: 'algo', ...extra }],
      } as Interpretacion;
      const f = nubeFalsa({ 'zzz qqq': interpretacion });
      const r = await registrarTexto(p.ctx, 'zzz qqq', 'voz', { nube: f.nube });
      const tanda = tipo === 'aportacion_tanda' || tipo === 'cobro_tanda';
      if (tanda && !extra.division) expect(r).toEqual({ resultado: 'no_soportado', motivo: 'sin_tanda' });
      else expect(r.resultado).toMatch(/^(?:registrado|confirmar|aclarar)/);
      expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
    },
  );
});

describe('varias cosas en una frase', () => {
  it('una compra a meses y un gasto: cada una con su tarjeta y nada se guarda solo', async () => {
    const p = preparar();
    const hoy = p.ctx.reloj.hoy();
    const f = nubeFalsa({
      'zzz qqq': {
        intencion: 'registrar',
        movimientos: [
          { tipo: 'compra_msi', monto: 300_000, fecha: hoy, descripcion: 'tenis', msi: { meses: 6 } },
          { tipo: 'gasto', monto: 8_000, fecha: hoy, descripcion: 'tacos', categoria: 'comida_fuera' },
        ],
      },
    });
    const antes = p.ctx.libro.saldo(p.nu.cuentaId);
    const r = await registrarTexto(p.ctx, 'zzz qqq', 'voz', { nube: f.nube });
    if (r.resultado !== 'varios') throw new Error(r.resultado);
    expect(r.resultados.map((x) => x.resultado)).toEqual(['confirmar', 'confirmar_msi']);
    expect(p.ctx.libro.saldo(p.nu.cuentaId)).toBe(antes);
    expect(p.ctx.libro.saldo(CUENTAS_SISTEMA.porAsignar)).toBe(0);
  });
});

describe('deudas que ya existían', () => {
  it('«Juan me debe 500»: agrega a Juan, no es gasto y se deshace', () => {
    const p = preparar();
    const d = p.dicho('deuda', 'Juan me debe 500');
    expect(d).toMatchObject({ persona: 'Juan', personaId: null, antes: 0, despues: 50_000 });
    expect(listarPersonas(p.ctx)).toEqual([]);
    const g = confirmarDicho(p.ctx, d, 'voz');
    expect(g.texto).toBe('Anotado, Juan: te debe $500.');
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Juan', saldo: 50_000 }]);
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(1_000_000);
    deshacer(p.ctx, g.deshacer);
    expect(listarPersonas(p.ctx)).toEqual([]);
    expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
  });

  it('decirlo otra vez no lo duplica; «otros 200» sí se suman; «le debo» cambia de lado', () => {
    const p = preparar();
    confirmarDicho(p.ctx, p.dicho('deuda', 'Juan me debe 500'), 'voz');
    expect(p.como('plan', 'Juan me debe 500').texto).toContain('Ya lo tenía anotado');
    expect(p.dicho('deuda', 'Juan me debe otros 200').despues).toBe(70_000);
    const alReves = p.dicho('deuda', 'le debo 300 a Juan');
    expect(alReves).toMatchObject({ antes: 50_000, despues: -30_000 });
    confirmarDicho(p.ctx, alReves, 'voz');
    expect(p.como('plan', '¿cuánto le debo a Juan?').texto).toBe('Juan: le debes $300.');
  });

  it('un doble «Sí» no la anota dos veces', () => {
    const p = preparar();
    const d = p.dicho('deuda', 'mi hermana me debe 500');
    confirmarDicho(p.ctx, d, 'voz');
    confirmarDicho(p.ctx, d, 'voz');
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Hermana', saldo: 50_000 }]);
  });

  it('si falta quién o cuánto, lo pregunta', () => {
    const p = preparar();
    expect(p.como('aclarar', 'me deben 500').pregunta).toBe('¿Quién te debe?');
    expect(p.dicho('deuda', 'me deben 500, Juan').persona).toBe('Juan');
    expect(p.como('aclarar', 'Lupita me debe').pregunta).toBe('¿Cuánto te debe Lupita?');
    expect(p.dicho('deuda', 'Lupita me debe, 300').despues).toBe(30_000);
  });
});

describe('cuentas, tarjetas y personas nuevas', () => {
  it('«agrega una cuenta de Banorte con 5000»: se confirma, se agrega y se deshace', () => {
    const p = preparar();
    const d = p.dicho('cuentas', 'agrega una cuenta de Banorte con 5000');
    const g = confirmarDicho(p.ctx, d, 'voz');
    const nueva = cuentasPropias(p.ctx).find((c) => c.nombre === 'Banorte');
    expect(nueva && p.ctx.libro.saldo(nueva.id)).toBe(500_000);
    deshacer(p.ctx, g.deshacer);
    expect(cuentasPropias(p.ctx).some((c) => c.nombre === 'Banorte')).toBe(false);
    expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
  });

  it('una cuenta que ya se usó no se quita al deshacer', () => {
    const p = preparar();
    const g = confirmarDicho(p.ctx, p.dicho('cuentas', 'agrega una cuenta de Banorte con 5000'), 'voz');
    p.como('registrado', 'gasté 100 en tacos con Banorte');
    expect(() => deshacer(p.ctx, g.deshacer)).toThrow(/otros movimientos/);
    expect(cuentasPropias(p.ctx).some((c) => c.nombre === 'Banorte')).toBe(true);
  });

  it('sin saldo lo pregunta; con un banco que no tienes ofrece agregarlo; si ya existe lo dice', () => {
    const p = preparar();
    const falta = p.como('aclarar', 'agrega una cuenta de Banorte');
    expect(falta.pregunta).toBe('¿Cuánto tienes en Banorte?');
    expect(p.dicho('cuentas', `${falta.texto}, 5000`).cuentas[0]?.saldo).toBe(500_000);
    expect(p.dicho('cuentas', 'tengo 5000 en Banorte').cuentas[0]?.nombre).toBe('Banorte');
    expect(p.como('plan', 'agrega una cuenta de BBVA con 10').texto).toContain('Ya tienes BBVA');
    expect(p.como('confirmar_ajuste', 'tengo 4200 en BBVA').propuesta).toMatchObject({ cuentaId: p.bbva });
  });

  it('una tarjeta nueva abre sus preguntas; una persona nueva se confirma', () => {
    const p = preparar();
    expect(p.como('tarjeta_por_agregar', 'me dieron una tarjeta nueva de Banamex').prellenado.alias).toBe(
      'Banamex',
    );
    const ciclo = p.como('tarjeta_por_agregar', 'mi tarjeta Banorte corta el 28 y pago el 18');
    expect(ciclo.prellenado).toMatchObject({ alias: 'Banorte', diaCorte: 28, diaLimitePago: 18 });
    confirmarDicho(p.ctx, p.dicho('persona', 'agrega a Juan a mis personas'), 'voz');
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Juan', saldo: 0 }]);
  });
});

describe('ahorro', () => {
  it('«pasé 500 a mi ahorro»: pregunta de cuál salió, sin ofrecer el mismo ahorro', () => {
    const p = preparar();
    const r = p.como('confirmar', 'pasé 500 a mi ahorro');
    expect(r.propuestas[0]?.entrada).toMatchObject({ tipo: 'transferencia', destinoId: p.ahorro });
    expect(r.propuestas[0]?.faltan[0]?.campo).toBe('origenId');
    expect(r.propuestas[0]?.faltan[0]?.candidatas.map((c) => c.id)).not.toContain(p.ahorro);
    p.guardar(r, { origenId: p.bbva });
    expect(p.ctx.libro.saldo(p.ahorro)).toBe(150_000);
  });

  it('con las dos cuentas dichas se registra directo; sacar del ahorro también', () => {
    const p = preparar();
    p.como('registrado', 'metí 1000 a mi cuenta de ahorro desde BBVA');
    expect(p.ctx.libro.saldo(p.ahorro)).toBe(200_000);
    p.como('registrado', 'saqué 500 de mi ahorro');
    expect(p.ctx.libro.saldo(p.ahorro)).toBe(150_000);
  });

  it('sin nombrarla, la cuenta de ahorro nunca paga', () => {
    const p = preparar();
    p.como('registrado', 'gasté 100 en tacos con tarjeta de débito');
    expect(p.ctx.libro.saldo(p.ahorro)).toBe(100_000);
  });
});

describe('lo que se repite', () => {
  it('«pago Netflix 299 al mes»: pregunta el día y lo programa, no lo registra como gasto', () => {
    const p = preparar();
    const r = p.como('aclarar', 'pago netflix 299 al mes');
    expect(r.pregunta).toBe('¿Qué día del mes pagas Netflix?');
    const c = p.como('configurado', `${r.texto}, 5`);
    expect(c.compromiso).toMatchObject({ concepto: 'Netflix', monto: 29_900 });
    expect(p.ctx.libro.saldo(CUENTAS_SISTEMA.porAsignar)).toBe(0);
  });

  it('la renta con su día, el sueldo del mes y una tanda dicha de corrido', () => {
    const p = preparar();
    expect(p.oir('la renta son 4500 el día primero de cada mes').resultado).toBe('configurado');
    const sueldo = p.como('aclarar', 'gano 20 mil al mes');
    expect(p.como('confirmar_ajuste', `${sueldo.texto}, 30`).propuesta).toMatchObject({
      tipo: 'ingreso',
      monto: 2_000_000,
      regla: { tipo: 'mensual', dia: 30 },
    });
    const t = p.como('tanda_dicha', 'estoy en una tanda de 500 a la quincena somos 12 y soy el 5');
    expect(t.lectura).toMatchObject({ participantes: 12, turno: 5, frecuencia: 'quincenal' });
  });
});

describe('nota y etiquetas en la misma frase', () => {
  it('se guardan aparte de la descripción y se deshacen con el movimiento', () => {
    const p = preparar();
    const r = p.como(
      'registrado',
      'gasté 500 en el súper en efectivo con la etiqueta viaje, nota: era para la fiesta',
    );
    const id = r.movimientos[0]?.transaccionId ?? '';
    expect(anotacionesDe(p.ctx, id)).toMatchObject({ nota: 'era para la fiesta', etiquetas: ['viaje'] });
    expect(r.movimientos[0]?.descripcion).not.toContain('fiesta');
    deshacer(p.ctx, r.deshacer);
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(1_000_000);
  });

  it('si hay que confirmar, van en la tarjeta y se guardan con el «Sí»', () => {
    const p = preparar();
    const r = p.como('confirmar', 'le presté 500 a mi hermana con la etiqueta familia');
    expect(r.anotar).toEqual(expect.objectContaining({ etiquetas: ['familia'], nota: null }));
    const g = p.guardar(r);
    expect(anotacionesDe(p.ctx, g.movimientos[0]?.transaccionId ?? '').etiquetas).toEqual(['familia']);
  });

  it('en una compra a meses o dividida por confirmar, la nota queda en la descripción', async () => {
    const p = preparar();
    const hoy = p.ctx.reloj.hoy();
    const f = nubeFalsa({
      'zzz 3000 qqq': {
        intencion: 'registrar',
        movimientos: [
          {
            tipo: 'compra_msi',
            monto: 300_000,
            fecha: hoy,
            descripcion: 'tenis',
            msi: { meses: 6 },
            aproximado: true,
          },
        ],
      },
    });
    const r = await registrarTexto(p.ctx, 'zzz 3000 qqq, nota: son para mi hijo', 'voz', { nube: f.nube });
    if (r.resultado !== 'confirmar_msi') throw new Error(JSON.stringify(r));
    expect(r.propuesta.entrada.descripcion).toMatch(/son para mi hijo/);
  });
});

describe('tropiezos del dictado', () => {
  it.each([
    ['gasté 200, no, perdón, 300 en tacos', 30_000],
    ['gasté doscientos digo trescientos en tacos', 30_000],
    ['eh gasté este 80 en en tacos', 8_000],
  ])('«%s»: la última cifra, y se confirma', (frase, monto) => {
    const p = preparar();
    const r = p.como('confirmar', frase);
    expect(r.propuestas[0]?.entrada).toMatchObject({ tipo: 'gasto', monto });
  });

  it('«Le he puesto 500 pesos a mi hermana le presté»: un préstamo por confirmar, aunque no haya nube', async () => {
    const p = preparar();
    const r = await registrarTexto(p.ctx, 'Le he puesto 500 pesos a mi hermana le presté', 'voz');
    if (r.resultado !== 'confirmar') throw new Error(r.resultado);
    expect(r.propuestas[0]?.entrada).toMatchObject({ tipo: 'prestamo_otorgado', monto: 50_000 });
    expect(r.propuestas[0]?.persona).toEqual({ nombre: 'Hermana', nueva: true });
  });
});

describe('corregir qué fue y de dónde', () => {
  it('«no, fue un préstamo a mi hermana»: cambia el gasto por el préstamo y se deshace', () => {
    const p = preparar();
    p.como('registrado', 'gasté 500 en tacos en efectivo');
    const d = p.dicho('cambiar_tipo', 'no, fue un préstamo a mi hermana');
    const g = confirmarDicho(p.ctx, d, 'voz');
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Hermana', saldo: 50_000 }]);
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(950_000);
    deshacer(p.ctx, g.deshacer);
    expect(listarPersonas(p.ctx)[0]?.saldo).toBe(0);
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(950_000);
    expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
  });

  it('«no, fue ingreso» voltea el movimiento; un préstamo sin persona pregunta a quién', () => {
    const p = preparar();
    p.como('registrado', 'gasté 500 en tacos en efectivo');
    expect(p.como('aclarar', 'no, era un préstamo').pregunta).toBe('¿A quién le prestaste?');
    confirmarDicho(p.ctx, p.dicho('cambiar_tipo', 'no, fue ingreso'), 'voz');
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(1_050_000);
  });

  it('cambiar la cuenta de un cobro no cambia a la persona', () => {
    const p = preparar();
    confirmarDicho(p.ctx, p.dicho('deuda', 'Juan me debe 500'), 'voz');
    const r = p.como('registrado', 'Juan me pagó los 500 que me debía en efectivo');
    const id = r.movimientos[0]?.transaccionId ?? '';
    aplicarEleccion(p.ctx, { accion: 'corregir', transaccionId: id, cambios: { origenId: p.bbva } }, 'voz');
    expect(p.ctx.libro.saldo(p.bbva)).toBe(2_050_000);
    expect(p.ctx.libro.saldo(p.efectivo)).toBe(1_000_000);
    expect(listarPersonas(p.ctx)[0]?.saldo).toBe(0);
  });
});
