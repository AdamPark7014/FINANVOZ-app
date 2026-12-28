import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { crearApartado, crearPersona, listarMovimientos } from '../../servicios';
import { registrarMovimiento } from '../../servicios/formulario';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario } from '../principal/__pruebas__/base';
import { buscarTodo, LIMITE_MOVIMIENTOS, pantallasComunes, type Disponibles } from './indice';
import { PantallaBuscar } from './PantallaBuscar';

const TODO: Disponibles = { compartidos: true, deducciones: true, meAlcanza: true, android: true };

function preparar() {
  const p = conEscenario('e4-01');
  const efectivo = p.e.cuentas.efectivo as string;
  for (const [descripcion, monto] of [
    ['Tacos El Güero', 8_000],
    ['café', 4_500],
  ] as const)
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto,
      fecha: p.ctx.reloj.hoy(),
      descripcion,
      categoria: 'comida_fuera',
      origenId: efectivo,
    });
  crearPersona(p.ctx, { nombre: 'Ana López' });
  crearApartado(p.ctx, { tipo: 'meta', nombre: 'Viaje a Oaxaca', meta: 500_000 });
  return p;
}

function montar(p: ReturnType<typeof preparar>, disponibles = TODO) {
  const alAbrir = jest.fn();
  const alVerMovimiento = jest.fn();
  renderConSesion(
    p.ctx,
    <PantallaBuscar disponibles={disponibles} alAbrir={alAbrir} alVerMovimiento={alVerMovimiento} />,
  );
  return { alAbrir, alVerMovimiento };
}
const escribir = (t: string) => act(async () => fireEvent.changeText(screen.getByTestId('campo-buscar'), t));

describe('buscador de toda la app', () => {
  it('antes de escribir ofrece lo más usado y pasa la auditoría de accesibilidad', () => {
    const p = preparar();
    const { alAbrir } = montar(p);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    fireEvent.press(screen.getByTestId('buscar-fila-/respaldo'));
    expect(alAbrir).toHaveBeenCalledWith('/respaldo');
    p.cerrar();
  });

  it('encuentra un movimiento sin acentos ni mayúsculas y lo abre', async () => {
    const p = preparar();
    const { alVerMovimiento } = montar(p);
    await escribir('GUERO');
    const m = listarMovimientos(p.ctx, { texto: 'tacos el' })[0]?.movimientos[0];
    expect(m).toBeDefined();
    fireEvent.press(within(screen.getByTestId('buscar-movimientos')).getByTestId(`ultimo-${m?.id}`));
    expect(alVerMovimiento).toHaveBeenCalledWith(m?.id);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });

  it('cuentas, personas y metas llevan a su pantalla solo con el id', async () => {
    const p = preparar();
    const { alAbrir } = montar(p);
    const nu = p.e.cuentas.nu as string;
    await escribir('nu');
    fireEvent.press(screen.getByTestId(`buscar-fila-${nu}`));
    expect(alAbrir).toHaveBeenLastCalledWith({ pathname: '/tarjetas/[id]', params: { id: nu } });
    await escribir('lopez');
    expect(screen.getByTestId('buscar-personas')).toHaveTextContent(/Ana López.*Están a mano/);
    await escribir('oaxaca');
    expect(screen.getByTestId('buscar-plan')).toHaveTextContent(/Viaje a Oaxaca.*Meta/);
    p.cerrar();
  });

  it('una pantalla sale por como se le dice, no solo por su nombre', async () => {
    const p = preparar();
    const { alAbrir } = montar(p);
    await escribir('huella');
    fireEvent.press(screen.getByTestId('buscar-fila-/ajustes/bloqueo'));
    expect(alAbrir).toHaveBeenCalledWith('/ajustes/bloqueo');
    p.cerrar();
  });

  it('sin resultados lo dice y sugiere qué hacer; la X borra lo escrito', async () => {
    const p = preparar();
    montar(p);
    await escribir('zzzz');
    expect(screen.getByTestId('buscar-vacio')).toHaveTextContent(/No encontré «zzzz»\./);
    await act(async () => fireEvent.press(screen.getByTestId('buscar-borrar')));
    expect(screen.getByTestId('campo-buscar')).toHaveProp('value', '');
    expect(screen.getByTestId('buscar-comunes')).toBeTruthy();
    p.cerrar();
  });

  it('no ofrece lo que esta build no puede abrir', () => {
    const p = preparar();
    const nada: Disponibles = { compartidos: false, deducciones: false, meAlcanza: false, android: false };
    const claves = (texto: string) =>
      (buscarTodo(p.ctx, texto, nada)?.pantallas ?? []).map((x) => x.clave as string);
    expect(claves('widget')).toEqual([]);
    expect(claves('compartidos')).toEqual([]);
    expect(claves('deducciones')).toEqual([]);
    expect(pantallasComunes(nada).map((x) => x.clave)).not.toContain('/me-alcanza');
    expect(buscarTodo(p.ctx, '   ', TODO)).toBeNull();
    p.cerrar();
  });

  it('enseña hasta 20 movimientos y avisa que hay más', async () => {
    const p = preparar();
    for (let i = 0; i < LIMITE_MOVIMIENTOS + 3; i++)
      registrarMovimiento(p.ctx, {
        tipo: 'gasto',
        monto: 1_000 + i,
        fecha: p.ctx.reloj.hoy(),
        descripcion: `pan ${i}`,
        categoria: 'antojos',
        origenId: p.e.cuentas.efectivo as string,
      });
    montar(p);
    await escribir('pan');
    expect(within(screen.getByTestId('buscar-movimientos')).getAllByTestId(/^ultimo-/)).toHaveLength(
      LIMITE_MOVIMIENTOS,
    );
    expect(screen.getByTestId('buscar-hay-mas')).toBeTruthy();
    p.cerrar();
  });
});
