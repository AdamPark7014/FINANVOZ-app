import { fireEvent, screen } from '@testing-library/react-native';
import {
  aceptarConsentimiento,
  agregarCuenta,
  crearApartado,
  fijarPresupuesto,
  listarApartados,
  listarPresupuestos,
} from '../../servicios';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { abrirPruebaPantalla } from '../principal/__pruebas__/base';
import { PantallaMeta } from './PantallaMeta';
import { PantallaNuevaMeta } from './PantallaNuevaMeta';
import { PantallaNuevoPresupuesto, PantallaPresupuesto } from './PantallaPresupuesto';
import {
  ERROR_FECHA_META,
  ERROR_LIMITE,
  ERROR_NOMBRE_META,
  ERROR_NOMBRE_REPETIDO,
  ERROR_PARA_QUE,
  LISTO_DESHECHO,
  TEXTO_META_NO_ENCONTRADA,
  TEXTO_PRESUPUESTO_NO_ENCONTRADO,
} from './textos';

function preparar() {
  const p = abrirPruebaPantalla('2026-10-11');
  aceptarConsentimiento(p.ctx, { datosFinancieros: true });
  agregarCuenta(p.ctx, { subtipo: 'debito', nombre: 'BBVA', saldo: 1_000_000, ultimos4: '5521' });
  return p;
}
const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const escribir = (id: string, texto: string) => fireEvent.changeText(screen.getByTestId(id), texto);

describe('Metas con el dedo', () => {
  it('crea una meta con cantidad y plazo', () => {
    const p = preparar();
    const alGuardar = jest.fn();
    renderConSesion(p.ctx, <PantallaNuevaMeta alGuardar={alGuardar} />);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('meta-nueva-guardar');
    expect(screen.getByTestId('meta-nueva-error')).toHaveTextContent(ERROR_NOMBRE_META);
    escribir('meta-nueva-nombre', ' Viaje ');
    escribir('meta-nueva-cantidad', '15,000');
    tocar('meta-nueva-plazo-seis');
    tocar('meta-nueva-guardar');
    expect(alGuardar).toHaveBeenCalledTimes(1);
    expect(listarApartados(p.ctx).apartados).toMatchObject([
      { tipo: 'meta', nombre: 'Viaje', meta: 1_500_000, fechaMeta: '2027-04-11' },
    ]);
    p.cerrar();
  });

  it('una fecha que no se entiende o un nombre repetido no guardan y dicen por qué', () => {
    const p = preparar();
    crearApartado(p.ctx, { tipo: 'sobre', nombre: 'Viaje' });
    const alGuardar = jest.fn();
    renderConSesion(p.ctx, <PantallaNuevaMeta alGuardar={alGuardar} />);
    escribir('meta-nueva-nombre', 'Viaje');
    escribir('meta-nueva-cantidad', '100');
    tocar('meta-nueva-plazo-otra');
    escribir('meta-nueva-fecha', 'mañana');
    tocar('meta-nueva-guardar');
    expect(screen.getByTestId('meta-nueva-error')).toHaveTextContent(ERROR_FECHA_META);
    escribir('meta-nueva-fecha', '15/08/2027');
    tocar('meta-nueva-guardar');
    expect(screen.getByTestId('meta-nueva-error')).toHaveTextContent(ERROR_NOMBRE_REPETIDO);
    expect(alGuardar).not.toHaveBeenCalled();
    p.cerrar();
  });

  it('aparta, deshace, saca y cierra; nunca aparta más de lo libre', () => {
    const p = preparar();
    const { apartadoId } = crearApartado(p.ctx, { tipo: 'meta', nombre: 'Viaje', meta: 1_500_000 });
    const saldo = () => listarApartados(p.ctx).apartados[0]?.saldo;
    const alCerrada = jest.fn();
    renderConSesion(p.ctx, <PantallaMeta apartadoId={apartadoId} alCerrada={alCerrada} />);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('meta-apartar');
    escribir('meta-monto', '99,999,999');
    tocar('meta-mover');
    expect(screen.getByTestId('plan-mensaje')).toHaveTextContent(/Hoy puedes apartar hasta/);
    expect(saldo()).toBe(0);
    escribir('meta-monto', '500');
    tocar('meta-mover');
    expect(saldo()).toBe(50_000);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('plan-deshacer');
    expect(saldo()).toBe(0);
    expect(screen.getByTestId('plan-mensaje')).toHaveTextContent(LISTO_DESHECHO);
    tocar('meta-apartar');
    escribir('meta-monto', '800');
    tocar('meta-mover');
    tocar('meta-sacar');
    escribir('meta-monto', '300');
    tocar('meta-mover');
    expect(saldo()).toBe(50_000);
    tocar('meta-cerrar');
    expect(alCerrada).not.toHaveBeenCalled();
    tocar('meta-cerrar-si');
    expect(alCerrada).toHaveBeenCalledWith('Listo: cerré «Viaje» y liberé $500.');
    expect(listarApartados(p.ctx).apartados).toEqual([]);
    p.cerrar();
  });

  it('cambia el nombre y conserva la cantidad', () => {
    const p = preparar();
    const { apartadoId } = crearApartado(p.ctx, { tipo: 'meta', nombre: 'Viaje', meta: 1_500_000 });
    renderConSesion(p.ctx, <PantallaMeta apartadoId={apartadoId} alCerrada={jest.fn()} />);
    tocar('meta-cambiar');
    escribir('meta-cambio-nombre', 'Oaxaca');
    tocar('meta-guardar-cambios');
    expect(listarApartados(p.ctx).apartados[0]).toMatchObject({ nombre: 'Oaxaca', meta: 1_500_000 });
    p.cerrar();
  });

  it('una meta que ya no existe lo dice', () => {
    const p = preparar();
    renderConSesion(p.ctx, <PantallaMeta apartadoId="no" alCerrada={jest.fn()} />);
    expect(screen.getByText(TEXTO_META_NO_ENCONTRADA)).toBeTruthy();
    p.cerrar();
  });
});

describe('Presupuestos con el dedo', () => {
  it('crea uno y avisa si va a reemplazar otro', () => {
    const p = preparar();
    fijarPresupuesto(p.ctx, { categoria: 'comida', periodo: 'mensual', limite: 300_000 });
    const alGuardar = jest.fn();
    renderConSesion(p.ctx, <PantallaNuevoPresupuesto alGuardar={alGuardar} />);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('presupuesto-nuevo-guardar');
    expect(screen.getByTestId('presupuesto-nuevo-error')).toHaveTextContent(ERROR_PARA_QUE);
    tocar('presupuesto-nuevo-categoria-comida');
    expect(screen.getByTestId('presupuesto-nuevo-reemplazo')).toHaveTextContent(/\$3,000 al mes/);
    tocar('presupuesto-nuevo-guardar');
    expect(screen.getByTestId('presupuesto-nuevo-error')).toHaveTextContent(ERROR_LIMITE);
    escribir('presupuesto-nuevo-limite', '1,200');
    tocar('presupuesto-nuevo-periodo-semanal');
    tocar('presupuesto-nuevo-guardar');
    expect(alGuardar).toHaveBeenCalledWith('Listo: comida, hasta $1,200 a la semana.');
    expect(listarPresupuestos(p.ctx)).toMatchObject([{ limite: 120_000, periodo: 'semanal' }]);
    p.cerrar();
  });

  it('cambia el tope, lo deshace y lo quita', () => {
    const p = preparar();
    const { presupuesto } = fijarPresupuesto(p.ctx, {
      categoria: 'comida',
      periodo: 'mensual',
      limite: 300_000,
    });
    const alQuitado = jest.fn();
    renderConSesion(p.ctx, <PantallaPresupuesto presupuestoId={presupuesto.id} alQuitado={alQuitado} />);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    expect(screen.queryByTestId('presupuesto-guardar')).toBeNull();
    escribir('presupuesto-limite', '4,000');
    tocar('presupuesto-guardar');
    expect(listarPresupuestos(p.ctx)[0]?.limite).toBe(400_000);
    tocar('plan-deshacer');
    expect(listarPresupuestos(p.ctx)[0]?.limite).toBe(300_000);
    tocar('presupuesto-quitar');
    tocar('presupuesto-quitar-si');
    expect(alQuitado).toHaveBeenCalledWith('Listo: quité el presupuesto de comida.');
    expect(listarPresupuestos(p.ctx)).toEqual([]);
    p.cerrar();
  });

  it('uno que ya no existe lo dice', () => {
    const p = preparar();
    renderConSesion(p.ctx, <PantallaPresupuesto presupuestoId="no" alQuitado={jest.fn()} />);
    expect(screen.getByText(TEXTO_PRESUPUESTO_NO_ENCONTRADO)).toBeTruthy();
    p.cerrar();
  });
});
