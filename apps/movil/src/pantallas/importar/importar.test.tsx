import { act, fireEvent, screen } from '@testing-library/react-native';
import { listarMovimientos } from '../../servicios';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla, conEscenario } from '../principal/__pruebas__/base';
import { columnasDe } from './columnas';
import { PantallaImportar } from './PantallaImportar';
import { ARCHIVO_VACIO, ERROR_LEER, SIN_CUENTAS } from './textos';

const bytes = (t: string) => new Uint8Array(Buffer.from(t, 'utf8'));
const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));

const CSV = [
  'Fecha,Concepto,Retiros,Depósitos',
  '20/10/2026,FARMACIA CENTRO,80.00,',
  '21/10/2026,DEPOSITO,,"1,000.00"',
  'Totales,,,',
].join('\n');

function abrir(archivo: () => Promise<Uint8Array | null>) {
  const p = conEscenario('e4-01');
  p.reloj.fijar('2026-10-25');
  const ver = jest.fn();
  const bbva = p.e.cuentas['bbva'] as string;
  renderConSesion(
    p.ctx,
    <PantallaImportar
      cuentaInicial={bbva}
      elegirArchivo={archivo}
      alAgregarCuenta={jest.fn()}
      alVerMovimientos={ver}
    />,
  );
  const cuantos = () => listarMovimientos(p.ctx).flatMap((d) => d.movimientos).length;
  return { p, ver, bbva, cuantos };
}
const elegir = () => act(async () => tocar('importar-elegir'));

describe('importar del banco', () => {
  it('enseña la lista antes de guardar, respeta lo que quitas y se deshace', async () => {
    const { p, ver, bbva, cuantos } = abrir(() => Promise.resolve(bytes(CSV)));
    const antes = cuantos();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    await elegir();
    expect(cuantos()).toBe(antes);
    expect(screen.getByTestId('importar-titulo')).toHaveTextContent('Encontré 2 movimientos nuevos.');
    expect(screen.getByTestId('importar-notas')).toHaveTextContent('1 renglón no lo entendí.');
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('importar-fila-1');
    expect(screen.getByTestId('importar-fila-1')).toHaveProp('accessibilityState', { checked: false });
    expect(screen.getByText('Agregar 1 movimiento')).toBeTruthy();
    tocar('importar-guardar');
    expect(cuantos()).toBe(antes + 1);
    expect(screen.getByTestId('importar-titulo')).toHaveTextContent('Agregué 1 movimiento.');
    tocar('importar-ver');
    expect(ver).toHaveBeenCalledWith(bbva);
    tocar('importar-deshacer');
    expect(cuantos()).toBe(antes);
    p.cerrar();
  });

  it('sin encabezado conocido pregunta qué trae cada columna', async () => {
    const { p } = abrir(() => Promise.resolve(bytes('A,B,C\n20/10/2026,CAFE,-45.00\n21/10/2026,PAGO,90.00')));
    await elegir();
    expect(screen.getByTestId('importar-columnas-listo')).toBeDisabled();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('columna-0-fecha');
    tocar('columna-1-descripcion');
    tocar('columna-2-monto');
    tocar('importar-columnas-listo');
    expect(screen.getByTestId('importar-titulo')).toHaveTextContent('Encontré 2 movimientos nuevos.');
    p.cerrar();
  });

  it('dice qué pasó si está vacío, no se puede abrir o no es un archivo del banco; cancelar no dice nada', async () => {
    const archivo = jest.fn<Promise<Uint8Array | null>, []>();
    const { p } = abrir(archivo);
    archivo.mockResolvedValueOnce(bytes('Fecha,Concepto,Monto'));
    await elegir();
    expect(screen.getByTestId('importar-error')).toHaveTextContent(ARCHIVO_VACIO);
    archivo.mockRejectedValueOnce(new Error('x'));
    await elegir();
    expect(screen.getByTestId('importar-error')).toHaveTextContent(ERROR_LEER);
    archivo.mockResolvedValueOnce(bytes('%PDF-1.7'));
    await elegir();
    expect(screen.getByTestId('importar-error')).toHaveTextContent(/CSV o Excel/);
    archivo.mockResolvedValueOnce(null);
    await elegir();
    expect(screen.queryByTestId('importar-error')).toBeNull();
    expect(screen.getByTestId('importar-elegir')).toBeEnabled();
    p.cerrar();
  });

  it('sin cuentas de banco lleva a agregar una', () => {
    const p = abrirPruebaPantalla();
    const agregar = jest.fn();
    renderConSesion(
      p.ctx,
      <PantallaImportar elegirArchivo={jest.fn()} alAgregarCuenta={agregar} alVerMovimientos={jest.fn()} />,
    );
    expect(screen.getByTestId('importar-sin-cuentas')).toHaveTextContent(SIN_CUENTAS);
    tocar('importar-agregar-cuenta');
    expect(agregar).toHaveBeenCalled();
    p.cerrar();
  });

  it('las columnas de lo que salió y lo que entró mandan sobre el monto', () => {
    const muestra = [
      ['Día', 'Qué', 'S', 'E'],
      ['20/10/2026', 'CAFE', '45', ''],
    ];
    expect(columnasDe({ 0: 'fecha', 1: 'descripcion', 2: 'cargo' }, muestra)).toBeNull();
    expect(columnasDe({ 0: 'fecha', 1: 'descripcion', 2: 'cargo', 3: 'abono' }, muestra)).toEqual({
      desdeFila: 1,
      fecha: 0,
      descripcion: 1,
      monto: null,
      cargo: 2,
      abono: 3,
    });
  });
});
