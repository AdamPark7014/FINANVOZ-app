import { fireEvent, screen } from '@testing-library/react-native';
import { aceptarConsentimiento, agregarPartida, listarPartidas } from '../../servicios';
import { formatearCentavos } from '../../ui';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla } from '../principal/__pruebas__/base';
import { BienesYCreditos } from './BienesYCreditos';
import { PantallaBien } from './PantallaBien';
import { PantallaNuevoBien } from './PantallaNuevoBien';
import { condiciones, ERROR_REPETIDO, ERROR_TASA, errorMonto } from './textos';

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const escribir = (id: string, t: string) => fireEvent.changeText(screen.getByTestId(id), t);
const limpio = () => expect(auditar(screen.toJSON() as never, { etiquetaExplicita: true })).toEqual([]);

function preparar() {
  const p = abrirPruebaPantalla();
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  return p;
}

describe('bienes, inversiones y créditos', () => {
  it('agrega un coche con el nombre ya puesto y no deja repetirlo', () => {
    const p = preparar();
    const alGuardar = jest.fn();
    renderConSesion(p.ctx, <PantallaNuevoBien alGuardar={alGuardar} />);
    limpio();
    tocar('bien-nuevo-tipo-vehiculo');
    expect(screen.getByTestId('bien-nuevo-nombre')).toHaveProp('value', 'Coche');
    tocar('bien-nuevo-guardar');
    expect(screen.getByTestId('bien-nuevo-error')).toHaveTextContent(errorMonto('activo'));
    escribir('bien-nuevo-monto', '180000');
    tocar('bien-nuevo-guardar');
    expect(alGuardar).toHaveBeenCalledWith('Listo: agregué Coche.');
    expect(listarPartidas(p.ctx)).toMatchObject([{ tipo: 'vehiculo', nombre: 'Coche', monto: 18_000_000 }]);
    // Ya hay un coche: el nombre queda por escribir.
    expect(screen.getByTestId('bien-nuevo-nombre')).toHaveProp('value', '');
    escribir('bien-nuevo-nombre', 'COCHE');
    tocar('bien-nuevo-guardar');
    expect(screen.getByTestId('bien-nuevo-error')).toHaveTextContent(ERROR_REPETIDO);
    expect(listarPartidas(p.ctx)).toHaveLength(1);
    p.cerrar();
  });

  it('un crédito guarda su tasa y su pago; una tasa que no se entiende no pasa', () => {
    const p = preparar();
    const alGuardar = jest.fn();
    renderConSesion(p.ctx, <PantallaNuevoBien claseInicial="deuda" alGuardar={alGuardar} />);
    limpio();
    escribir('bien-nuevo-monto', '900000');
    escribir('bien-nuevo-tasa', 'once');
    escribir('bien-nuevo-pago', '8000');
    tocar('bien-nuevo-guardar');
    expect(screen.getByTestId('bien-nuevo-error')).toHaveTextContent(ERROR_TASA);
    expect(listarPartidas(p.ctx)).toEqual([]);
    escribir('bien-nuevo-tasa', '11.5');
    tocar('bien-nuevo-guardar');
    expect(listarPartidas(p.ctx)).toMatchObject([
      { clase: 'deuda', tipo: 'hipoteca', monto: 90_000_000, tasaAnualBp: 1_150, pagoMensual: 800_000 },
    ]);
    p.cerrar();
  });

  it('cambia monto, tasa y pago juntos, y «Deshacer» regresa los tres', () => {
    const p = preparar();
    const { partidaId } = agregarPartida(p.ctx, {
      clase: 'deuda',
      tipo: 'prestamo',
      nombre: 'Préstamo',
      monto: 5_000_000,
      tasaAnualBp: 3_000,
    });
    const antes = listarPartidas(p.ctx);
    renderConSesion(
      p.ctx,
      <PantallaBien partidaId={partidaId} alQuitado={jest.fn()} alComparar={jest.fn()} />,
    );
    limpio();
    expect(screen.queryByTestId('bien-guardar')).toBeNull();
    escribir('bien-monto', '42000');
    escribir('bien-tasa', '28');
    escribir('bien-pago', '2500');
    tocar('bien-guardar');
    expect(listarPartidas(p.ctx)).toMatchObject([
      { monto: 4_200_000, tasaAnualBp: 2_800, pagoMensual: 250_000 },
    ]);
    expect(screen.getByTestId('bien-detalle-monto')).toHaveTextContent(formatearCentavos(4_200_000));
    expect(screen.queryByTestId('bien-guardar')).toBeNull();
    tocar('plan-deshacer');
    expect(listarPartidas(p.ctx)).toEqual(antes);
    expect(screen.getByTestId('bien-tasa')).toHaveProp('value', '30');
    p.cerrar();
  });

  it('borrar un dato no lo guarda vacío; quitar pide confirmarlo', () => {
    const p = preparar();
    const { partidaId } = agregarPartida(p.ctx, {
      clase: 'activo',
      tipo: 'inmueble',
      nombre: 'Casa',
      monto: 150_000_000,
    });
    const alQuitado = jest.fn();
    renderConSesion(
      p.ctx,
      <PantallaBien partidaId={partidaId} alQuitado={alQuitado} alComparar={jest.fn()} />,
    );
    expect(screen.queryByTestId('bien-tasa')).toBeNull();
    escribir('bien-monto', '');
    tocar('bien-guardar');
    expect(screen.getByTestId('plan-mensaje')).toHaveTextContent(errorMonto('activo'));
    expect(listarPartidas(p.ctx)[0]?.monto).toBe(150_000_000);
    tocar('bien-quitar');
    expect(alQuitado).not.toHaveBeenCalled();
    limpio();
    tocar('bien-quitar-si');
    expect(alQuitado).toHaveBeenCalledWith('Listo: quité Casa.');
    expect(listarPartidas(p.ctx)).toEqual([]);
    expect(screen.getByTestId('bien-detalle-no-encontrado')).toBeTruthy();
    p.cerrar();
  });

  it('en Cuentas: vacío invita a agregar; con datos, cada uno se abre y lo viejo se avisa', () => {
    const p = preparar();
    const nav = { alAbrir: jest.fn(), alAgregar: jest.fn(), alComparar: jest.fn() };
    const vista = renderConSesion(p.ctx, <BienesYCreditos {...nav} />);
    tocar('boton-agregar-bien');
    expect(nav.alAgregar).toHaveBeenCalled();
    limpio();
    vista.unmount();
    const { partidaId } = agregarPartida(p.ctx, {
      clase: 'activo',
      tipo: 'vehiculo',
      nombre: 'Coche',
      monto: 18_000_000,
    });
    agregarPartida(p.ctx, {
      clase: 'deuda',
      tipo: 'credito_auto',
      nombre: 'Crédito del coche',
      monto: 9_000_000,
    });
    p.reloj.fijar('2027-05-20');
    renderConSesion(p.ctx, <BienesYCreditos {...nav} />);
    expect(screen.getByTestId(`bien-${partidaId}`)).toHaveTextContent(/Conviene actualizarlo/);
    tocar(`bien-${partidaId}`);
    expect(nav.alAbrir).toHaveBeenCalledWith(partidaId);
    tocar('boton-comparar-deudas');
    expect(nav.alComparar).toHaveBeenCalled();
    limpio();
    p.cerrar();
  });

  it('dice las condiciones que se conocen', () => {
    expect(condiciones({ tasaAnualBp: 1_150, pagoMensual: 800_000 })).toBe(
      'Al 11.5\u00a0% anual, pagas $8,000 al mes',
    );
    expect(condiciones({ tasaAnualBp: null, pagoMensual: 800_000 })).toBe('Pagas $8,000 al mes');
    expect(condiciones({ tasaAnualBp: null, pagoMensual: null })).toBeNull();
  });
});
