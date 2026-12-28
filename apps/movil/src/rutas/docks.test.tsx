import { fireEvent, screen, within } from '@testing-library/react-native';
import { aceptarConsentimiento, agregarCuenta } from '../servicios';
import { renderConSesion } from '../pantallas/principal/__pruebas__/arnes';
import { abrirPruebaPantalla, conEscenario } from '../pantallas/principal/__pruebas__/base';
import { TEXTO_BUSQUEDA_VACIA } from '../pantallas/principal/textos';
import { auditar } from '../pantallas/__pruebas__/accesibilidad';
import Cuentas from '../../app/(tabs)/cuentas';
import Movimientos from '../../app/(tabs)/movimientos';
import Planear from '../../app/(tabs)/planear';
import { ETIQUETA_ACCESIBILIDAD_TU, TEST_ID_CIRCULO_TU } from './pestanas-textos';

// `mock` al inicio: jest permite que la fábrica de `jest.mock` lo use.
const mockRouter = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
const router = mockRouter;

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useFocusEffect: jest.fn(),
}));

beforeEach(() => {
  router.navigate.mockClear();
  router.push.mockClear();
});

/** Cabeceras de Análisis, Cuentas y Plan (`02 §2`): su acción y el círculo de Tú; el micrófono vive en la barra. */
describe('cabeceras de sección', () => {
  it('Análisis: «Buscar» abre el campo y filtra; el círculo abre Tú', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: 300_000 });
    renderConSesion(p.ctx, <Movimientos />);
    expect(screen.getByTestId('boton-buscar').props.accessibilityState).toMatchObject({
      expanded: false,
    });
    expect(screen.queryByTestId('campo-buscar-movimientos')).toBeNull();
    fireEvent.press(screen.getByTestId('boton-buscar'));
    expect(screen.getByTestId('boton-buscar').props.accessibilityState).toMatchObject({ expanded: true });
    fireEvent.changeText(screen.getByTestId('campo-buscar-movimientos'), 'zapatos');
    expect(screen.getByText(TEXTO_BUSQUEDA_VACIA)).toBeTruthy();
    fireEvent.press(screen.getByTestId('boton-buscar'));
    expect(screen.queryByTestId('campo-buscar-movimientos')).toBeNull();

    const tu = screen.getByTestId(TEST_ID_CIRCULO_TU);
    expect(tu.props.accessibilityLabel).toBe(ETIQUETA_ACCESIBILIDAD_TU);
    fireEvent.press(tu);
    expect(router.navigate).toHaveBeenLastCalledWith('/tu');
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });

  it('Cuentas: «Agregar» abre el menú con cuenta, tarjeta y pago fijo; elegir uno lo cierra y abre su formulario', () => {
    const p = conEscenario('e4-01');
    renderConSesion(p.ctx, <Cuentas />);
    expect(screen.queryByTestId('menu-agregar')).toBeNull();
    fireEvent.press(screen.getByTestId('boton-agregar'));
    const menu = screen.getByTestId('menu-agregar');
    expect(within(menu).getByTestId('boton-agregar-cuenta')).toBeTruthy();
    expect(within(menu).getByTestId('boton-agregar-pago-fijo')).toBeTruthy();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    fireEvent.press(within(menu).getByTestId('boton-agregar-tarjeta'));
    expect(router.push).toHaveBeenCalledWith('/tarjetas/nueva');
    expect(screen.queryByTestId('menu-agregar')).toBeNull();
    // El mismo botón también lo cierra.
    fireEvent.press(screen.getByTestId('boton-agregar'));
    fireEvent.press(screen.getByTestId('boton-agregar'));
    expect(screen.queryByTestId('menu-agregar')).toBeNull();
    p.cerrar();
  });

  it('Plan: lo que viene abre cada pago; tandas, suscripciones y pagos fijos llevan a su pantalla', () => {
    const p = conEscenario('e4-01');
    renderConSesion(p.ctx, <Planear />);
    expect(screen.getByTestId('tab-planear')).toBeTruthy();
    fireEvent.press(screen.getByTestId('boton-tandas'));
    expect(router.push).toHaveBeenLastCalledWith('/tandas');
    fireEvent.press(screen.getByTestId('boton-suscripciones'));
    expect(router.push).toHaveBeenLastCalledWith('/suscripciones');
    fireEvent.press(screen.getByTestId('boton-ver-pagos-fijos'));
    expect(router.push).toHaveBeenLastCalledWith('/pagos-fijos');
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });

  it('Plan sin pagos por venir lo dice y deja agregar', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    renderConSesion(p.ctx, <Planear />);
    expect(screen.getByTestId('cuentas-compromisos-vacio')).toBeTruthy();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    p.cerrar();
  });
});
