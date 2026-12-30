import { describe, expect, it } from 'vitest';
import { CUENTAS_SISTEMA } from '@cartera/datos';
import { aceptarConsentimiento } from '../privacidad/consentimiento';
import { deshacer, type EntradaMovimiento } from './formulario';
import { agregarCuenta } from './onboarding';
import { crearPersona, listarPersonas, registrarPrestamo } from './personas';
import { confirmarRegistro, contarPorInterpretar, registrarTexto, type ResultadoTexto } from './registrar';
import { abrirPrueba } from './__pruebas__/base';
import { nubeFalsa } from './__pruebas__/nube';

type Confirmar = Extract<ResultadoTexto, { resultado: 'confirmar' }>;

function preparar() {
  const p = abrirPrueba();
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  const efectivo = agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: 1_000_000 });
  const decir = (texto: string) => registrarTexto(p.ctx, texto, 'voz');
  const confirmar = async (texto: string): Promise<Confirmar> => {
    const r = await decir(texto);
    if (r.resultado !== 'confirmar') throw new Error(`se esperaba confirmar, llegó ${r.resultado}`);
    return r;
  };
  const guardar = (r: Confirmar) =>
    confirmarRegistro(
      p.ctx,
      r.propuestas.map((x) => x.entrada as EntradaMovimiento),
      'voz',
      { personas: r.propuestas.map((x) => x.persona) },
    );
  return { ...p, efectivo, decir, confirmar, guardar };
}

describe('préstamos y personas por voz', () => {
  it('«Le presté a mi hermana 500 pesos»: confirma, agrega a la persona y queda debiéndote', async () => {
    const p = preparar();
    const r = await p.confirmar('Le presté a mi hermana 500 pesos');
    expect(r.motivo).toBe('persona');
    expect(r.propuestas[0]?.persona).toEqual({ nombre: 'Hermana', nueva: true });
    // Hasta confirmar no se escribe nada, ni la persona.
    expect(listarPersonas(p.ctx)).toEqual([]);

    const g = p.guardar(r);
    expect(g.movimientos[0]).toMatchObject({ tipo: 'prestamo_otorgado', descripcion: 'Préstamo a Hermana' });
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Hermana', saldo: 50_000 }]);
    expect(p.ctx.libro.saldo(CUENTAS_SISTEMA.porAsignar)).toBe(-50_000);
    deshacer(p.ctx, g.deshacer);
    expect(listarPersonas(p.ctx)[0]?.saldo).toBe(0);
    expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
  });

  it('con la persona ya en la lista se registra directo, y no se duplica', async () => {
    const p = preparar();
    p.guardar(await p.confirmar('Le presté a mi hermana 500 pesos'));
    const r = await p.decir('le presté 200 a mi hermana en efectivo');
    expect(r.resultado).toBe('registrado');
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Hermana', saldo: 70_000 }]);
    expect((await p.decir('mi hermana me pagó 300 de lo que me debía')).resultado).toBe('registrado');
    expect(listarPersonas(p.ctx)[0]?.saldo).toBe(40_000);
  });

  it('un doble «Sí» con la misma persona nueva no la agrega dos veces', async () => {
    const p = preparar();
    const r = await p.confirmar('le presté 500 a Beto');
    p.guardar(r);
    p.guardar(r);
    expect(listarPersonas(p.ctx)).toHaveLength(1);
  });

  it('te pagan una deuda que no estaba anotada: queda en cero, nunca debiéndole tú', async () => {
    const p = preparar();
    const beto = crearPersona(p.ctx, { nombre: 'Beto' });
    registrarPrestamo(p.ctx, {
      tipo: 'prestamo_otorgado',
      personaId: beto,
      cuentaId: p.efectivo,
      monto: 20_000,
    });
    const r = await p.confirmar('Beto me pagó 500 que me debía');
    expect(r.motivo).toBe('persona');
    const g = p.guardar(r);
    expect(p.ctx.libro.saldo(beto)).toBe(0);
    deshacer(p.ctx, g.deshacer);
    expect(p.ctx.libro.saldo(beto)).toBe(20_000);
    expect(p.ctx.libro.comprobarIntegridad()).toEqual([]);
  });

  it('pagas algo que debías y no estaba anotado: queda en cero', async () => {
    const p = preparar();
    p.guardar(await p.confirmar('le pagué a Juan los 500 que le debía'));
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Juan', saldo: 0 }]);
  });

  it('con dos personas que se llaman igual pregunta cuál', async () => {
    const p = preparar();
    const uno = crearPersona(p.ctx, { nombre: 'Juan Pérez', alias: ['juan'] });
    crearPersona(p.ctx, { nombre: 'Juan López', alias: ['juan'] });
    const r = await p.confirmar('le presté 500 a Juan');
    const [propuesta] = r.propuestas;
    expect(propuesta?.faltan).toMatchObject([{ campo: 'personaId', motivo: 'ambigua' }]);
    expect(propuesta?.faltan[0]?.candidatas).toHaveLength(2);
    confirmarRegistro(p.ctx, [{ ...propuesta?.entrada, personaId: uno } as EntradaMovimiento], 'voz', {
      personas: [propuesta?.persona],
    });
    expect(p.ctx.libro.saldo(uno)).toBe(50_000);
    expect(listarPersonas(p.ctx)).toHaveLength(2);
  });

  it('si la nube falla, una frase larga se entiende en el teléfono y siempre se confirma', async () => {
    const p = preparar();
    const texto = 'oiga, le presté veinticinco mil a mi tío Rafa para su negocio, a ver cuándo me paga';
    const caida = nubeFalsa({ [texto]: { tipo: 'error', codigo: 'error_proveedor', status: 502 } });
    const r = await registrarTexto(p.ctx, texto, 'voz', { nube: caida.nube });
    expect(r).toMatchObject({ resultado: 'confirmar', motivo: 'platicado' });
    expect((r as Confirmar).propuestas[0]?.entrada).toMatchObject({
      tipo: 'prestamo_otorgado',
      monto: 2_500_000,
    });
    expect(contarPorInterpretar(p.ctx)).toBe(0);
  });
});
