import { describe, expect, it } from 'vitest';
import type { ContextoInterprete } from './contexto';
import { leerOtraPersona, leerRespuesta, preguntarPorFragmento, unirRespuesta } from './continuar';
import { interpretarReglas } from './reglas';

const contexto: ContextoInterprete = {
  fecha_referencia: '2026-10-11',
  espacios: ['personal'],
  cuentas: [
    { alias: ['Nu'], tipo: 'credito' },
    { alias: ['BBVA'], tipo: 'credito' },
    { alias: ['Cartera'], tipo: 'efectivo' },
  ],
};

const TACOS = 'Compré unos tacos';
const conAnterior = (frase: string): ContextoInterprete => {
  const interpretacion = interpretarReglas(frase, contexto);
  return interpretacion ? { ...contexto, anterior: { frase, interpretacion } } : contexto;
};
const leer = (dicho: string, frase = TACOS, deMonto = true) =>
  leerRespuesta(dicho, { frase, deMonto }, conAnterior(frase));

describe('continuar · qué se contestó a una pregunta (06 §15.5)', () => {
  it.each([
    ['50', '50'],
    ['gasté 50', '50'],
    ['pues fueron 50 nada más', '50'],
    ['me costaron 50 con la Nu', '50 con la Nu'],
    ['creo que 50', 'como 50'],
    ['50, creo', 'como 50'],
    ['no sé, como 50', 'como 50'],
    ['en total cincuenta', 'cincuenta'],
  ])('«%s» es la respuesta «%s»', (dicho, texto) => {
    expect(leer(dicho)).toEqual({ tipo: 'respuesta', texto });
  });

  it.each([
    ['olvídalo', 'abandona'],
    ['ya no, gracias', 'abandona'],
    ['bórralo', 'abandona'],
    ['no me acuerdo', 'no_sabe'],
    ['luego te digo', 'no_sabe'],
    ['hola', 'charla'],
    ['¿mande?', 'charla'],
    ['gasté 200 en gasolina', 'otra'],
    ['¿cuánto puedo gastar hoy?', 'otra'],
    ['le presté 500 a mi hermana', 'otra'],
    ['compré unos tacos de 50', 'completa'],
    ['tacos 50', 'completa'],
  ])('«%s» → %s', (dicho, tipo) => {
    expect(leer(dicho).tipo).toBe(tipo);
  });

  it('«este mes» no pierde «este» por parecer muletilla', () => {
    expect(leer('este mes', '¿Cuánto gasté?', false)).toEqual({ tipo: 'respuesta', texto: 'este mes' });
  });

  it.each([
    ['Le presté 500', 'a mi hermana', 'Le presté 500, a mi hermana'],
    ['50', 'en tacos', 'tacos 50'],
    ['50', 'fue de unos tacos', 'unos tacos 50'],
    ['Gasté 300 en el súper con la tarjeta', 'la Nu', 'Gasté 300 en el súper con la Nu'],
    ['Pagué la tarjeta 1500', 'con la Nu', 'Pagué la Nu 1500'],
    ['Compré una tele a meses de 6000', '12', 'Compré una tele a 12 meses de 6000'],
    ['Compré una tele a meses, 6000', 'a doce meses', 'Compré una tele a 12 meses, 6000'],
    ['¿Cuánto gasté?', 'en comida', '¿Cuánto gasté en comida?'],
  ])('«%s» + «%s» → «%s»', (frase, respuesta, unida) => {
    expect(unirRespuesta(frase, respuesta, contexto)).toBe(unida);
  });

  it.each([
    ['tacos', '¿Cuánto fue?'],
    ['un uber', '¿Cuánto fue?'],
    ['50', '¿De qué fue esa cantidad?'],
    ['200 pesos', '¿De qué fue esa cantidad?'],
    ['me pagaron', '¿Cuánto te pagaron?'],
    ['compré una tele a meses de 6000', '¿A cuántos meses?'],
    ['gasté 300 con la tarjeta', '¿Con cuál tarjeta?'],
  ])('«%s» a secas pregunta «%s»', (dicho, pregunta) => {
    expect(preguntarPorFragmento(dicho, contexto)?.pregunta).toBe(pregunta);
  });

  it.each([['cuenta'], ['¿tacos?'], ['asdf'], ['mi perro se llama tacos']])(
    '«%s» no es un pedazo',
    (dicho) => {
      expect(preguntarPorFragmento(dicho, contexto)).toBeNull();
    },
  );

  it('otra persona para la tarjeta de un préstamo', () => {
    expect(leerOtraPersona('no, fue a mi hermano', contexto)).toBe('hermano');
    expect(leerOtraPersona('perdón, a Luis', contexto)).toBe('luis');
    expect(leerOtraPersona('fue de mi quincena', contexto)).toBeNull();
    expect(leerOtraPersona('fue ayer', contexto)).toBeNull();
  });
});
