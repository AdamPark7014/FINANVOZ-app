import { fraseHecho } from './textos';

describe('lo que dice Importar al terminar', () => {
  it('cuenta lo agregado', () => {
    expect(fraseHecho(1).join('')).toBe('Agregué 1 movimiento.');
    expect(fraseHecho(3, true).join('')).toBe('Agregué 3 movimientos.');
  });

  it('sin nada nuevo, dice si acomodó lo que ya había', () => {
    expect(fraseHecho(0)).toEqual(['Listo, no agregué ninguno.']);
    expect(fraseHecho(0, true)).toEqual(['Listo. No agregué ninguno nuevo; acomodé los que ya tenías.']);
  });
});
