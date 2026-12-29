import { fireEvent, screen } from '@testing-library/react-native';
import { calendario, pronosticar } from '../../servicios';
import { formatearCentavos } from '../../ui';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla, conEscenario } from '../principal/__pruebas__/base';
import { PantallaCalendario } from './PantallaCalendario';
import { DIAS, mesesDe, montoEvento, rangoDelDia, semanasDe, tituloEvento, tituloMes } from './textos';

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const limpio = () => expect(auditar(screen.toJSON() as never, { etiquetaExplicita: true })).toEqual([]);

describe('calendario con saldo', () => {
  it('al tocar un día enseña el saldo y los pagos del pronóstico', () => {
    const p = conEscenario('e4-01');
    const dias = calendario(pronosticar(p.ctx, DIAS));
    const conPago = dias.find((d, i) => i > 0 && d.eventos.length > 0);
    if (!conPago) throw new Error('el escenario debe traer un pago por venir');
    renderConSesion(p.ctx, <PantallaCalendario />);
    limpio();
    const meses = mesesDe(dias);
    for (let i = 0; !screen.queryByTestId(`dia-${conPago.fecha}`) && i < meses.length; i++) {
      tocar('calendario-siguiente');
    }
    tocar(`dia-${conPago.fecha}`);
    expect(screen.getByTestId('calendario-dia-saldo')).toHaveTextContent(
      new RegExp(formatearCentavos(Math.abs(conPago.saldos.base), 'pesos').replace('$', '\\$')),
    );
    const e = conPago.eventos[0];
    if (!e) throw new Error('sin evento');
    expect(screen.getByTestId('calendario-dia')).toHaveTextContent(
      new RegExp(`${tituloEvento(e)}.*${montoEvento(e).replace(/[+$]/g, '\\$&')}`),
    );
    limpio();
    p.cerrar();
  });

  it('se mueve entre los meses del pronóstico y no más allá', () => {
    const p = conEscenario('e4-01');
    const meses = mesesDe(calendario(pronosticar(p.ctx, DIAS)));
    renderConSesion(p.ctx, <PantallaCalendario />);
    expect(screen.getByTestId('calendario-anterior')).toBeDisabled();
    for (const m of meses.slice(1)) {
      tocar('calendario-siguiente');
      expect(screen.getByTestId('calendario-mes')).toHaveTextContent(tituloMes(m));
    }
    expect(screen.getByTestId('calendario-siguiente')).toBeDisabled();
    limpio();
    p.cerrar();
  });

  it('sin datos no se rompe y dice que es aproximado', () => {
    const p = abrirPruebaPantalla();
    renderConSesion(p.ctx, <PantallaCalendario />);
    expect(screen.getByTestId('calendario-dia-libre')).toBeTruthy();
    expect(screen.queryByTestId('calendario-agenda')).toBeNull();
    limpio();
    p.cerrar();
  });

  it('arma las semanas de lunes a domingo', () => {
    const s = semanasDe('2027-02-01');
    expect(s).toHaveLength(4);
    expect(s[0]?.[0]).toBe('2027-02-01');
    const e = semanasDe('2027-01-01');
    expect(e[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(e.flat().filter(Boolean)).toHaveLength(31);
  });

  it('el rango dice qué pasa si gastas de más o de menos', () => {
    const d = (conservador: number, optimista: number) =>
      rangoDelDia({ fecha: '2027-01-01', eventos: [], saldos: { conservador, base: 0, optimista } });
    expect(d(100_00, 100_00)).toBeNull();
    expect(d(100_00, 200_00)).toBe('Entre $100 si gastas de más y $200 si gastas menos.');
    expect(d(-100_00, 200_00)).toBe(
      'Si gastas de más podrían faltarte $100; si gastas menos, quedarte $200.',
    );
  });
});
