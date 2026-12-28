import { describe, expect, it } from 'vitest';
import { leerAnotar } from './anotar';

describe('notas y etiquetas dichas', () => {
  it.each([
    ['Ponle la etiqueta viaje', { accion: 'poner', etiqueta: 'viaje' }],
    ['agrégale la etiqueta «Viaje a Oaxaca».', { accion: 'poner', etiqueta: 'Viaje a Oaxaca' }],
    ['ponle a ese gasto la etiqueta trabajo', { accion: 'poner', etiqueta: 'trabajo' }],
    ['Etiquétalo como #viaje', { accion: 'poner', etiqueta: 'viaje' }],
    ['quítale la etiqueta viaje', { accion: 'quitar', etiqueta: 'viaje' }],
    ['¿Cuánto llevo en la etiqueta viaje?', { accion: 'sumar', etiqueta: 'viaje' }],
    ['¿cuánto he gastado con la etiqueta niños?', { accion: 'sumar', etiqueta: 'niños' }],
    ['Agrégale una nota: era para la oficina', { accion: 'nota', nota: 'era para la oficina' }],
    ['ponle una nota que diga lo pagó Ana', { accion: 'nota', nota: 'lo pagó Ana' }],
    ['quítale la nota', { accion: 'quitar_nota' }],
  ])('%s', (t, esperado) => expect(leerAnotar(t)).toEqual(esperado));

  it.each([
    'ponle 50 más',
    'gasté 80 en etiquetas',
    '¿cuánto llevo en comida?',
    'anota 80 de tacos',
    'ponle una nota',
  ])('no es una nota ni una etiqueta: %s', (t) => expect(leerAnotar(t)).toBeNull());
});
