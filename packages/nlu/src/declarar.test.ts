import { describe, expect, it } from 'vitest';
import { leerDeclarar } from './declarar';
import { leerFijo } from './fijos';
import { separarAnotaciones } from './anotar';
import { lecturaTolerante } from './reglas/tolerante';
import { interpretarReglas } from './reglas';
import { sinTropiezos } from './tropiezos';
import type { ContextoInterprete } from './contexto';

const ctx: ContextoInterprete = {
  fecha_referencia: '2026-10-11',
  espacios: ['personal'],
  contactos: [['juan']],
  cuentas: [
    { tipo: 'efectivo', alias: ['efectivo'], espacio: 'personal' },
    { tipo: 'debito', alias: ['bbva'], espacio: 'personal' },
    { tipo: 'debito', alias: ['ahorro', 'ahorros'], espacio: 'personal' },
    { tipo: 'credito', alias: ['nu'], espacio: 'personal' },
  ],
};
const movimiento = (i: ReturnType<typeof interpretarReglas>) =>
  i?.intencion === 'registrar' ? i.movimientos[0] : null;

describe('lo que se declara (06 §9.18)', () => {
  it.each([
    ['Juan me debe 500', { accion: 'deuda', sentido: 'me_debe', monto: 50_000, suma: false }],
    ['Juan me debe otros 200', { accion: 'deuda', sentido: 'me_debe', monto: 20_000, suma: true }],
    ['le debo 300 a Juan', { accion: 'deuda', sentido: 'le_debo', monto: 30_000 }],
    ['me deben 500', { accion: 'deuda', contraparte: null, monto: 50_000 }],
    ['agrega una cuenta de Banorte con 5000', { accion: 'cuenta_nueva', nombre: 'Banorte', saldo: 500_000 }],
    ['me dieron una tarjeta nueva de Banamex', { accion: 'tarjeta_nueva', alias: 'Banamex' }],
    ['no, fue ingreso', { accion: 'cambiar_tipo', tipo: 'ingreso' }],
  ])('«%s»', (frase, esperado) => {
    expect(leerDeclarar(frase, ctx)).toMatchObject(esperado);
  });

  it.each([
    'debo 500',
    'la renta que me deben son 500',
    'no fue ingreso',
    'gasté 80 en tacos',
    // Una pregunta dictada llega sin signos: no es una deuda con «Quién».
    'a quién le debo',
    'y a quién le debo',
    'con quién tengo deudas',
  ])('«%s» no declara nada claro', (frase) => {
    expect(leerDeclarar(frase, ctx)).toBeNull();
  });
});

describe('lo que se repite (06 §9.18)', () => {
  it('sin día queda por preguntar, y el día contestado al final se entiende', () => {
    expect(leerFijo('pago netflix 299 al mes', ctx)).toMatchObject({
      clase: 'pagos',
      pagos: [{ monto: 29_900, regla: null, frecuencia: 'mensual' }],
    });
    expect(leerFijo('pago netflix 299 al mes, el 5', ctx)).toMatchObject({
      pagos: [{ regla: { tipo: 'mensual', dia: 5 } }],
    });
  });

  it('un gasto de hoy no es un pago fijo', () => {
    expect(leerFijo('pagué 299 de netflix', ctx)).toBeNull();
  });
});

describe('nota y etiqueta al final (06 §9.18)', () => {
  it('se separan del movimiento; sin ellas no hay nada que separar', () => {
    expect(
      separarAnotaciones('gasté 500 en el súper con la etiqueta viaje, nota: era para la fiesta'),
    ).toEqual(
      expect.objectContaining({
        texto: 'gasté 500 en el súper',
        etiquetas: ['viaje'],
        nota: 'era para la fiesta',
      }),
    );
    expect(separarAnotaciones('gasté 500 en el súper')).toBeNull();
  });
});

describe('tropiezos del dictado (06 §9.17)', () => {
  it.each([
    ['gasté 200, no, perdón, 300 en tacos', 30_000],
    ['gasté doscientos digo trescientos en tacos', 30_000],
  ])('«%s»: vale lo último', (frase, monto) => {
    expect(movimiento(interpretarReglas(sinTropiezos(frase) ?? '', ctx))).toMatchObject({ monto });
  });

  it('una frase limpia no se toca', () => {
    expect(sinTropiezos('gasté 200 en tacos')).toBeNull();
  });

  it('«le he puesto 500 a mi hermana le presté» es un préstamo; sin «le presté», dinero que se dio', () => {
    expect(movimiento(lecturaTolerante('Le he puesto 500 pesos a mi hermana le presté', ctx))?.tipo).toBe(
      'prestamo_otorgado',
    );
    expect(movimiento(lecturaTolerante('le puse 500 a mi hermana', ctx))?.tipo).toBe('gasto');
  });

  it('con qué se pagó no es en qué', () => {
    expect(movimiento(lecturaTolerante('gasté 500 en efectivo', ctx))).not.toHaveProperty('descripcion');
  });
});

describe('ahorro (06 §9.18)', () => {
  it('«pasé 500 a mi ahorro» sabe a dónde y deja abierto de dónde', () => {
    expect(movimiento(interpretarReglas('pasé 500 a mi ahorro', ctx))).toMatchObject({
      tipo: 'transferencia',
      origen: { tipo: 'desconocido' },
      destino: { alias: 'ahorro' },
    });
  });
});
