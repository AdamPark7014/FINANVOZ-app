import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerEnTelefono } from '../eval/evaluar-natural';
import { cargarContexto } from '../eval/fixtures';
import { lecturaTolerante } from './tolerante';

interface Platicada {
  id: string;
  texto: string;
  tipo: string;
  monto: number;
  /** Error conocido: la tarjeta lo enseña mal y la persona lo corrige. No crece sin decirlo aquí. */
  falla?: true;
}

const contexto = { ...cargarContexto().contexto, espacios: ['personal' as const] };
const casos = readFileSync(
  new URL('../../../../fixtures/nlu/golden-platicadas.jsonl', import.meta.url),
  'utf8',
)
  .split('\n')
  .filter((l) => l !== '')
  .map((l) => JSON.parse(l) as Platicada);

const leer = (texto: string) => {
  const i = lecturaTolerante(texto, contexto);
  return i?.intencion === 'registrar' ? i.movimientos[0] : null;
};

describe('lectura tolerante (06 §9.16)', () => {
  it('frases platicadas: lee más de 9 de cada 10 y no se equivoca fuera de lo conocido', () => {
    const malas: string[] = [];
    let leidas = 0;
    for (const c of casos) {
      const s = leerEnTelefono(c.texto, contexto) ?? lecturaTolerante(c.texto, contexto);
      const m = (s as { movimientos?: { tipo: string; monto: number }[] } | null)?.movimientos;
      if (!m) continue;
      if (m.length === 1 && m[0]?.tipo === c.tipo && m[0].monto === c.monto) leidas++;
      else if (!c.falla) malas.push(c.id);
    }
    expect(malas).toEqual([]);
    expect(casos.filter((c) => c.falla).length).toBeLessThanOrEqual(7);
    expect(leidas / casos.length).toBeGreaterThan(0.9);
  });

  it.each([
    ['cosas por hacer', 'mañana le voy a prestar 500 a mi hermana para la renta'],
    ['una condición', 'si me paga Juan los 500 que me debe le compro algo'],
    ['algo negado', 'al final no le presté los 500 a mi hermana'],
    ['una pregunta', '¿le presté 500 a mi hermana el lunes?'],
    ['dos cifras', 'unas micheladas de 80 con la Nu y una coca de 25 en efectivo'],
    ['lo que hizo otra persona', 'Jorge pagó el agua de la casa, unos 430, y yo no puse nada'],
    ['algo que se repite', 'la renta son 4,500 el día primero'],
    ['una cuenta dividida', 'pagué la cena, 1,800, y los demás me deben su parte'],
    ['un préstamo ya devuelto', 'le presté a doña Lupita 800 pesos y ya me los devolvió'],
    ['un saldo', 'Juan me debe 500 pesos desde enero'],
  ])('calla con %s', (_, texto) => {
    expect(lecturaTolerante(texto, contexto)).toBeNull();
  });

  it('las cifras en palabras, la jerga y la fecha salen como se dijeron', () => {
    expect(leer("le presté diez lucas a mi carnal Rubén pa' la fiesta de su hija")).toMatchObject({
      tipo: 'prestamo_otorgado',
      monto: 1_000_000,
    });
    expect(leer('nos cayó el aguinaldo, doce mil trescientos, el 19 de diciembre')).toMatchObject({
      tipo: 'ingreso',
      monto: 1_230_000,
      fecha: '2025-12-19',
    });
  });
});
