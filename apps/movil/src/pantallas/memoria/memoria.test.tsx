import { fireEvent, screen } from '@testing-library/react-native';
import { listarMemoria, olvidarTodo } from '../../servicios';
import { aprenderAlias } from '../../servicios/aprendizaje';
import { vigilar } from '../../servicios/acciones';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla, conEscenario } from '../principal/__pruebas__/base';
import { PantallaMemoria } from './PantallaMemoria';
import { MENSAJE_OLVIDADO, MENSAJE_OLVIDE_TODO, VACIO_HICE, VACIO_MEMORIA } from './textos';

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));

function conMemoria() {
  const p = conEscenario('e4-01');
  olvidarTodo(p.ctx);
  const cuentaId = p.e.cuentas['bbva'] as string;
  aprenderAlias(p.ctx, 'la morada', cuentaId);
  aprenderAlias(p.ctx, 'la guardada', cuentaId);
  return { p, cuentaId };
}

describe('Lo que recuerdo de ti', () => {
  it('olvida una cosa y conserva las demás', () => {
    const { p, cuentaId } = conMemoria();
    renderConSesion(p.ctx, <PantallaMemoria />);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar(`olvidar-${cuentaId}-morada`);
    expect(screen.getByTestId('memoria-mensaje')).toHaveTextContent(MENSAJE_OLVIDADO);
    expect(listarMemoria(p.ctx).map((r) => r.dicho)).toEqual(['guardada']);
    p.cerrar();
  });

  it('olvidar todo pregunta antes; con «No» no borra nada', () => {
    const { p } = conMemoria();
    renderConSesion(p.ctx, <PantallaMemoria />);
    tocar('memoria-olvidar-todo');
    expect(listarMemoria(p.ctx)).toHaveLength(2);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('memoria-no-olvidar');
    expect(listarMemoria(p.ctx)).toHaveLength(2);
    tocar('memoria-olvidar-todo');
    tocar('memoria-si-olvidar');
    expect(listarMemoria(p.ctx)).toEqual([]);
    expect(screen.getByTestId('memoria-mensaje')).toHaveTextContent(MENSAJE_OLVIDE_TODO);
    expect(screen.getByTestId('memoria-vacia')).toHaveTextContent(VACIO_MEMORIA);
    p.cerrar();
  });

  it('dice lo último que hizo, sin montos ni la frase', () => {
    const p = abrirPruebaPantalla();
    const { rerender } = renderConSesion(p.ctx, <PantallaMemoria />);
    expect(screen.getByText(VACIO_HICE)).toBeTruthy();
    rerender(<></>);
    vigilar(p.ctx, 'registrar', { resultado: 'plan', texto: 'x', deshacer: 'y' } as never, 'voz');
    renderConSesion(p.ctx, <PantallaMemoria />);
    expect(screen.getByText('Registré un movimiento')).toBeTruthy();
    expect(screen.getByText(/me lo dijiste$/)).toBeTruthy();
    p.cerrar();
  });
});
