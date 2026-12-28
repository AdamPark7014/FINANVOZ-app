import { act, fireEvent, screen } from '@testing-library/react-native';
import { compartirReporte } from '../../reportes/compartir';
import { obtenerReporte } from '../../reportes/datos';
import { registrarTexto } from '../../servicios';
import { formatearCentavos } from '../../ui';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla, conEscenario } from '../principal/__pruebas__/base';
import { PantallaReporte } from './PantallaReporte';
import { ERROR_COMPARTIR, fechasDe, textoCambio, VACIO } from './textos';

jest.mock('../../reportes/compartir', () => ({ compartirReporte: jest.fn(() => Promise.resolve()) }));
const compartir = jest.mocked(compartirReporte);

describe('Reporte de un periodo', () => {
  beforeEach(() => compartir.mockReset().mockResolvedValue(undefined));

  it('enseña las cifras del reporte, lo comparte y abre sus movimientos', async () => {
    const p = conEscenario('e4-01');
    await registrarTexto(p.ctx, 'tacos 80 en efectivo', 'texto');
    const periodo = fechasDe('mes', p.ctx.reloj.hoy());
    const r = obtenerReporte(p.ctx, periodo);
    expect(r.movimientos.length).toBeGreaterThan(0);
    const alVer = jest.fn();
    renderConSesion(p.ctx, <PantallaReporte alVerMovimientos={alVer} />);
    expect(screen.getByTestId('reporte-resumen')).toHaveTextContent(
      new RegExp(`astaste \\${formatearCentavos(r.gastos, 'pesos')}`),
    );
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    await act(async () => fireEvent.press(screen.getByTestId('reporte-pdf')));
    await act(async () => fireEvent.press(screen.getByTestId('reporte-excel')));
    expect(compartir.mock.calls.map((c) => c[1])).toEqual(['pdf', 'xlsx']);
    fireEvent.press(screen.getByTestId('reporte-movimientos'));
    expect(alVer).toHaveBeenCalledWith(periodo);
    p.cerrar();
  });

  it('si el archivo falla lo dice y deja intentar otra vez', async () => {
    const p = conEscenario('e4-01');
    await registrarTexto(p.ctx, 'tacos 80 en efectivo', 'texto');
    compartir.mockRejectedValueOnce(new Error('x'));
    renderConSesion(p.ctx, <PantallaReporte alVerMovimientos={jest.fn()} />);
    await act(async () => fireEvent.press(screen.getByTestId('reporte-pdf')));
    expect(screen.getByTestId('reporte-error')).toHaveTextContent(ERROR_COMPARTIR);
    expect(screen.getByTestId('reporte-pdf')).toBeEnabled();
    p.cerrar();
  });

  it('sin movimientos no ofrece compartir', () => {
    const p = abrirPruebaPantalla();
    renderConSesion(p.ctx, <PantallaReporte alVerMovimientos={jest.fn()} />);
    expect(screen.getByTestId('reporte-resumen')).toHaveTextContent(VACIO);
    expect(screen.queryByTestId('reporte-pdf')).toBeNull();
    p.cerrar();
  });

  it('calcula bien los periodos, también en enero', () => {
    expect(fechasDe('mes', '2027-01-15')).toEqual({ desde: '2027-01-01', hasta: '2027-01-15' });
    expect(fechasDe('pasado', '2027-01-15')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
    expect(fechasDe('pasado', '2027-03-31')).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' });
    expect(fechasDe('tres', '2027-01-31')).toEqual({ desde: '2026-11-01', hasta: '2027-01-31' });
    expect(fechasDe('anio', '2027-05-02')).toEqual({ desde: '2027-01-01', hasta: '2027-05-02' });
    expect(textoCambio({ nombre: 'x', monto: 5000, cambio: 5000 })).toBe('Antes no gastaste en esto');
    expect(textoCambio({ nombre: 'x', monto: 5000, cambio: -2000 })).toBe('$20 menos que antes');
  });
});
