import { fireEvent, screen } from '@testing-library/react-native';
import { pronosticar, simularCambio } from '../../servicios';
import { formatearCentavos } from '../../ui';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario, abrirPruebaPantalla } from '../principal/__pruebas__/base';
import { PantallaSimulador } from './PantallaSimulador';
import { DIAS, faltaPara, pagosQueVienen, tasaEnBp } from './textos';

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const pesos = (c: number) => formatearCentavos(c, 'pesos');

describe('¿Qué pasa si…?', () => {
  it('con un pago menos enseña el mismo resultado que el simulador y no escribe nada', () => {
    const p = conEscenario('e4-01');
    const antes = pronosticar(p.ctx, DIAS);
    const [concepto] = pagosQueVienen(antes);
    if (!concepto) throw new Error('el escenario debe traer un pago por venir');
    renderConSesion(p.ctx, <PantallaSimulador />);
    tocar('simulador-tipo-pago');
    const r = simularCambio(p.ctx, { tipo: 'pago', concepto, nuevo: { monto: 0 } }, DIAS);
    const b = r.despues.escenarios.base;
    expect(screen.getByTestId('simulador-resultado')).toHaveTextContent(
      new RegExp(pesos(b.primer_negativo === null ? b.saldo_final : -b.minimo).replace(/[$.]/g, '\\$&')),
    );
    expect(screen.queryByTestId('simulador-falta')).toBeNull();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    expect(pronosticar(p.ctx, DIAS)).toEqual(antes);
    p.cerrar();
  });

  it('el crédito pide sus datos y luego dice mensualidad, intereses y total', () => {
    const p = conEscenario('e4-01');
    renderConSesion(p.ctx, <PantallaSimulador />);
    tocar('simulador-tipo-credito');
    expect(screen.getByTestId('simulador-falta')).toHaveTextContent(faltaPara('credito'));
    fireEvent.changeText(screen.getByTestId('simulador-credito'), '50000');
    fireEvent.changeText(screen.getByTestId('simulador-tasa'), '30');
    const r = simularCambio(p.ctx, { tipo: 'credito', monto: 5_000_000, meses: 12, tasaAnualBp: 3000 }, DIAS);
    expect(screen.getByText(pesos(r.credito?.mensualidad ?? 0))).toBeTruthy();
    expect(screen.getByText(pesos(r.credito?.total ?? 0))).toBeTruthy();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    fireEvent.changeText(screen.getByTestId('simulador-meses'), '0');
    expect(screen.getByTestId('simulador-falta')).toHaveTextContent(/1 a 600 meses/);
    p.cerrar();
  });

  it('sin datos dice qué falta en cada caso', () => {
    const p = abrirPruebaPantalla();
    renderConSesion(p.ctx, <PantallaSimulador />);
    for (const tipo of ['gasto', 'ingreso', 'pago'] as const) {
      tocar(`simulador-tipo-${tipo}`);
      expect(screen.getByTestId('simulador-falta')).toHaveTextContent(faltaPara(tipo));
    }
    p.cerrar();
  });

  it('lee la tasa sin decimales flotantes', () => {
    expect(['30', '45.5', '9.05', '30 %', '0', 'x', '', '1000'].map(tasaEnBp)).toEqual([
      3000,
      4550,
      905,
      3000,
      0,
      null,
      null,
      null,
    ]);
  });
});
