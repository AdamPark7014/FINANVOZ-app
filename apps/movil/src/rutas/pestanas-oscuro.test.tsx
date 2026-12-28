import { render } from '@testing-library/react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';
import { StyleSheet, Text } from 'react-native';
import { conLetraNormal } from '../pantallas/__pruebas__/letra';
import LayoutPestanas from '../../app/(tabs)/_layout';
import { BotonTu } from '../pantallas/navegacion/BotonTu';
import { colores } from '../ui';
import { ETIQUETA_SELECTOR_SECCIONES, TEST_ID_CIRCULO_TU } from './pestanas-textos';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => 'dark',
}));

const RUTAS = {
  '(tabs)/_layout': LayoutPestanas,
  '(tabs)/hoy': () => <Text testID="pantalla-hoy">Resumen del día</Text>,
  '(tabs)/movimientos': () => <Text testID="pantalla-movimientos">Lista de movimientos</Text>,
  '(tabs)/cuentas': () => <Text testID="pantalla-cuentas">Tus cuentas</Text>,
  '(tabs)/planear': () => <Text testID="pantalla-planear">Lo que viene</Text>,
  '(tabs)/tu': () => <Text testID="pantalla-tu">Ajustes</Text>,
};

const estilo = (elemento: { props: { style?: unknown } }) =>
  (StyleSheet.flatten(elemento.props.style as never) ?? {}) as Record<string, unknown>;

describe('Barra de abajo en oscuro (premium)', () => {
  conLetraNormal();

  it('la elegida en el acento y con más peso, la demás en secundaria, sin halo', () => {
    renderRouter(RUTAS, { initialUrl: '/hoy' });
    const o = colores.oscuro;
    expect(estilo(screen.getByTestId('barra-inferior')).backgroundColor).toBe(o.superficie);
    expect(screen.getByLabelText(ETIQUETA_SELECTOR_SECCIONES)).toBeTruthy();
    const elegido = estilo(screen.getByTestId('pestana-hoy'));
    // En oscuro una sombra con la letra clara sería un halo: la elegida no la lleva.
    expect(elegido.shadowOpacity).toBeUndefined();
    expect(estilo(within(screen.getByTestId('pestana-hoy')).getByText('Inicio'))).toMatchObject({
      color: o.acentoTexto,
      fontWeight: '600',
    });
    expect(estilo(within(screen.getByTestId('pestana-movimientos')).getByText('Análisis'))).toMatchObject({
      color: o.textoSecundario,
      fontWeight: '400',
    });
  });

  it('el círculo de Tú con su filo', () => {
    const o = colores.oscuro;
    render(<BotonTu alPresionar={() => undefined} />);
    expect(estilo(screen.getByTestId(TEST_ID_CIRCULO_TU))).toMatchObject({
      backgroundColor: o.superficie,
      borderColor: o.borde,
    });
  });
});
