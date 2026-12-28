import { describe, expect, it, vi } from 'vitest';
import { crearConexionCompartida } from './conexion';

function preparar() {
  const abiertas: { closeSync: ReturnType<typeof vi.fn> }[] = [];
  const compartida = crearConexionCompartida(() => {
    const c = { closeSync: vi.fn() };
    abiertas.push(c);
    return c;
  });
  return { abiertas, compartida };
}

describe('conexión compartida a la base', () => {
  it('dos aperturas usan el mismo objeto y la app sigue conectada cuando la tarea de fondo termina', () => {
    const { abiertas, compartida } = preparar();
    const app = compartida.tomar();
    const tarea = compartida.tomar();
    expect(tarea.cliente).toBe(app.cliente);
    expect(abiertas).toHaveLength(1);
    tarea.soltar();
    tarea.soltar();
    expect(app.cliente.closeSync).not.toHaveBeenCalled();
    app.soltar();
    expect(app.cliente.closeSync).toHaveBeenCalledTimes(1);
  });

  it('después de cerrarse, la siguiente apertura es otra conexión', () => {
    const { abiertas, compartida } = preparar();
    compartida.tomar().soltar();
    compartida.tomar();
    expect(abiertas).toHaveLength(2);
  });

  it('borrar la base cierra aunque haya tomas viejas, y soltarlas después no toca la conexión nueva', () => {
    const { abiertas, compartida } = preparar();
    const vieja = compartida.tomar();
    compartida.cerrarDelTodo();
    expect(abiertas[0]?.closeSync).toHaveBeenCalledTimes(1);
    const nueva = compartida.tomar();
    vieja.soltar();
    expect(abiertas[0]?.closeSync).toHaveBeenCalledTimes(1);
    expect(nueva.cliente.closeSync).not.toHaveBeenCalled();
  });
});
