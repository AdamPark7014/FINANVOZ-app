import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { Dimensions, Text } from 'react-native';
import { barraInferior } from '../ui';
import { reiniciarR2, tomarPedidoAsistente } from '../pantallas/asistente/r2';
import { conLetraNormal } from '../pantallas/__pruebas__/letra';
import LayoutPestanas, { ETIQUETA_ACCESIBILIDAD_PESTANA } from '../../app/(tabs)/_layout';
import {
  ETIQUETA_ACCESIBILIDAD_CONTENIDO_PESTANA,
  ETIQUETA_PESTANA,
  ROL_ACCESIBILIDAD_BOTON_PESTANA,
  RUTAS_SEGMENTOS,
  TEST_ID_PANTALLA_REGISTRAR,
  testIdBotonPestana,
} from './pestanas-textos';

const RUTAS = {
  '(tabs)/_layout': LayoutPestanas,
  '(tabs)/hoy': () => <Text testID="pantalla-hoy">Resumen del día</Text>,
  '(tabs)/movimientos': () => <Text testID="pantalla-movimientos">Lista de movimientos</Text>,
  '(tabs)/cuentas': () => <Text testID="pantalla-cuentas">Tus cuentas</Text>,
  '(tabs)/planear': () => <Text testID="pantalla-planear">Lo que viene</Text>,
  '(tabs)/tu': () => <Text testID="pantalla-tu">Ajustes</Text>,
  registrar: () => <Text testID="pantalla-registrar">Formulario registrar</Text>,
};

describe('LayoutPestanas (barra de abajo, 02 §2)', () => {
  conLetraNormal();

  it('la barra son las cuatro secciones de los tokens, con testID y etiquetas TalkBack', () => {
    expect(barraInferior.segmentos.map((s) => s.ruta)).toEqual([...RUTAS_SEGMENTOS]);
    for (const { ruta, etiqueta } of barraInferior.segmentos) {
      expect(testIdBotonPestana(ruta)).toBe(`pestana-${ruta}`);
      expect(ETIQUETA_PESTANA[ruta]).toBe(etiqueta);
      expect(ETIQUETA_ACCESIBILIDAD_PESTANA[ruta]).toMatch(/^Pestaña /);
      expect(ETIQUETA_ACCESIBILIDAD_CONTENIDO_PESTANA[ruta]).not.toMatch(/^Pestaña /);
    }
    expect(TEST_ID_PANTALLA_REGISTRAR).toBe('tab-registrar');
    expect(ROL_ACCESIBILIDAD_BOTON_PESTANA).toBe('tab');
  });

  it('abajo: Inicio · Análisis · micrófono · Cuentas · Plan; Tú no es pestaña', () => {
    renderRouter(RUTAS, { initialUrl: '/hoy' });
    expect(screen.getByTestId('barra-inferior')).toBeTruthy();
    for (const ruta of RUTAS_SEGMENTOS) {
      const segmento = screen.getByTestId(`pestana-${ruta}`);
      expect(segmento.props.accessibilityLabel).toBe(ETIQUETA_ACCESIBILIDAD_PESTANA[ruta]);
      expect(segmento.props.accessibilityRole).toBe('tab');
      expect(screen.getByText(ETIQUETA_PESTANA[ruta])).toBeTruthy();
    }
    expect(screen.getByTestId('pestana-hoy').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('pestana-cuentas').props.accessibilityState).toMatchObject({ selected: false });
    expect(within(screen.getByTestId('barra-inferior')).getByTestId('boton-hablar')).toBeTruthy();
    // Tú no es pestaña: lo abre el círculo de la cabecera de cada sección (`boton-ajustes` para Maestro).
    expect(screen.queryByTestId('pestana-tu')).toBeNull();
    // `/registrar` es la hoja modal R2, fuera del grupo de pestañas: no tiene botón.
    expect(screen.queryByTestId('pestana-registrar')).toBeNull();
  });

  it('con la letra grande solo la elegida enseña su nombre; el lector sigue diciendo todos', () => {
    const antes = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    Dimensions.set({ window: { ...antes.window, fontScale: 2 }, screen: antes.screen });
    renderRouter(RUTAS, { initialUrl: '/hoy' });
    expect(screen.getByText(ETIQUETA_PESTANA.hoy)).toBeTruthy();
    expect(screen.queryByText(ETIQUETA_PESTANA.movimientos)).toBeNull();
    expect(screen.getByLabelText(ETIQUETA_ACCESIBILIDAD_PESTANA.movimientos)).toBeTruthy();
  });

  it('cada pestaña lleva a su pantalla; en Tú la barra sigue ahí sin ninguna elegida', () => {
    renderRouter(RUTAS, { initialUrl: '/hoy' });
    fireEvent.press(screen.getByTestId('pestana-movimientos'));
    expect(screen.getByTestId('pantalla-movimientos')).toBeTruthy();
    expect(screen.getByTestId('pestana-movimientos').props.accessibilityState).toMatchObject({
      selected: true,
    });
    fireEvent.press(screen.getByTestId('pestana-cuentas'));
    expect(screen.getByTestId('pantalla-cuentas')).toBeTruthy();
    fireEvent.press(screen.getByTestId('pestana-planear'));
    expect(screen.getByTestId('pantalla-planear')).toBeTruthy();
    act(() => router.navigate('/tu'));
    expect(screen.getByTestId('pantalla-tu')).toBeTruthy();
    for (const ruta of RUTAS_SEGMENTOS) {
      expect(screen.getByTestId(`pestana-${ruta}`).props.accessibilityState).toMatchObject({
        selected: false,
      });
    }
    fireEvent.press(screen.getByTestId('pestana-hoy'));
    expect(screen.getByTestId('pantalla-hoy')).toBeTruthy();
  });

  it('el micrófono, fuera de Inicio, abre Inicio y le pide dictar', () => {
    reiniciarR2();
    renderRouter(RUTAS, { initialUrl: '/cuentas' });
    fireEvent(screen.getByTestId('boton-hablar'), 'pressOut');
    expect(screen.getByTestId('pantalla-hoy')).toBeTruthy();
    expect(tomarPedidoAsistente()).toEqual({ tipo: 'dictar' });
  });
});
