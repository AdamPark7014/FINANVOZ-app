import { fireEvent, screen } from '@testing-library/react-native';
import { aceptarConsentimiento, agregarPartida, pagoDeReferencia, planDeDeudas } from '../../servicios';
import { formatearCentavos } from '../../ui';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla } from '../principal/__pruebas__/base';
import { PantallaDeudas } from './PantallaDeudas';
import { duracion, partesPlan, textoDiferencia } from './textos';

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const pesos = (c: number | null) => formatearCentavos(c ?? -1, 'pesos');
const limpio = () => expect(auditar(screen.toJSON() as never, { etiquetaExplicita: true })).toEqual([]);

function preparar(conTasa = true) {
  const p = abrirPruebaPantalla();
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  const chica = agregarPartida(p.ctx, {
    clase: 'deuda',
    tipo: 'prestamo',
    nombre: 'Préstamo',
    monto: 1_000_000,
    tasaAnualBp: 1_000,
  });
  const cara = agregarPartida(p.ctx, {
    clase: 'deuda',
    tipo: 'otra_deuda',
    nombre: 'Mueblería',
    monto: 4_000_000,
    ...(conTasa ? { tasaAnualBp: 7_000 } : {}),
    pagoMensual: 200_000,
  });
  return { ...p, chica: chica.partidaId, cara: cara.partidaId };
}
const nav = () => ({ alAbrirDeuda: jest.fn(), alAgregarCredito: jest.fn() });

describe('salir de deudas', () => {
  it('enseña lo que calcula el plan y cambia de una forma a otra', () => {
    const p = preparar();
    renderConSesion(p.ctx, <PantallaDeudas {...nav()} />);
    limpio();
    fireEvent.changeText(screen.getByTestId('deudas-pago'), '5000');
    const v = planDeDeudas(p.ctx, 500_000);
    const { avalancha: a, bola_de_nieve: b } = v.estrategias;
    expect(a.intereses).toBeLessThan(b.intereses ?? 0);
    expect(screen.getByTestId('deudas-resultado')).toHaveTextContent(
      partesPlan(v, v.total, 'avalancha').join(''),
    );
    expect(screen.getByTestId('deudas-forma-avalancha')).toHaveTextContent(
      new RegExp(`${pesos(a.intereses).replace('$', '\\$')} de intereses`),
    );
    expect(screen.getByTestId('deudas-diferencia')).toHaveTextContent(textoDiferencia(v) ?? 'x');
    expect(screen.getByTestId('deudas-pagar-mas')).toBeTruthy();
    const orden = () => screen.getAllByTestId(/^deuda-/).map((n) => n.props.testID);
    expect(orden()[0]).toBe(`deuda-${a.liquidadas[0]?.id}`);
    tocar('deudas-forma-bola_de_nieve');
    expect(orden()[0]).toBe(`deuda-${p.chica}`);
    expect(screen.getByTestId('deudas-resultado')).toHaveTextContent(
      partesPlan(v, v.total, 'bola_de_nieve').join(''),
    );
    limpio();
    p.cerrar();
  });

  it('con menos de lo que ya pagas lo dice, y sin monto solo dice cuánto debes', () => {
    const p = preparar();
    renderConSesion(p.ctx, <PantallaDeudas {...nav()} />);
    fireEvent.changeText(screen.getByTestId('deudas-pago'), '1500');
    expect(screen.getByTestId('deudas-resultado')).toHaveTextContent(/no cubres lo que ya pagas.*\$2,000/);
    expect(screen.queryByTestId('deudas-caminos')).toBeNull();
    fireEvent.changeText(screen.getByTestId('deudas-pago'), '');
    expect(screen.getByTestId('deudas-resultado')).toHaveTextContent('Debes $50,000 en total.');
    expect(screen.queryByTestId('deudas-formas')).toBeNull();
    p.cerrar();
  });

  it('sin la tasa dice «al menos», la pide y lleva a la deuda', () => {
    const p = preparar(false);
    const n = nav();
    renderConSesion(p.ctx, <PantallaDeudas {...n} />);
    expect(screen.getByTestId('deudas-forma-avalancha')).toHaveTextContent(/Al menos/);
    tocar(`deuda-sin-tasa-${p.cara}`);
    expect(n.alAbrirDeuda).toHaveBeenCalledWith(expect.objectContaining({ id: p.cara, tipo: 'credito' }));
    p.cerrar();
  });

  it('sin deudas invita a agregar un crédito', () => {
    const p = abrirPruebaPantalla();
    const n = nav();
    renderConSesion(p.ctx, <PantallaDeudas {...n} />);
    limpio();
    tocar('deudas-agregar');
    expect(n.alAgregarCredito).toHaveBeenCalled();
    p.cerrar();
  });

  it('el pago de referencia cubre los mínimos y va en cientos cerrados', () => {
    const p = preparar();
    expect(pagoDeReferencia(p.ctx)).toBe(290_000);
    expect([1, 12, 13, 24, 30].map(duracion)).toEqual([
      '1 mes',
      '12 meses',
      '1 año y 1 mes',
      '2 años',
      '2 años y 6 meses',
    ]);
    p.cerrar();
  });
});
