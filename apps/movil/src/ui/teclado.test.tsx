import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  type View,
} from 'react-native';
import { desplazamientoParaVer } from './campo-a-la-vista';
import { Boton, CampoMonto, CampoTexto, Pantalla, Texto } from './index';
import { espacio } from './tokens';

afterEach(() => jest.restoreAllMocks());

const enIphone = () => jest.replaceProperty(Platform, 'OS', 'ios');

function conPie() {
  return render(
    <Pantalla pie={<Boton etiqueta="Continuar" alPresionar={() => {}} testID="continuar" />}>
      <CampoMonto etiqueta="Monto" alCambiar={() => {}} testID="monto" />
    </Pantalla>,
  );
}

describe('Pantalla y el teclado', () => {
  it('Android (de borde a borde, sin adjustResize): el pie sube con el teclado; arrastrar lo cierra y los toques no se pierden', () => {
    conPie();
    const evitar = screen.UNSAFE_getByType(KeyboardAvoidingView);
    expect(evitar.props.behavior).toBe('padding');
    expect(evitar.findByType(ScrollView)).toBeTruthy();
    expect(evitar.findByProps({ testID: 'continuar' })).toBeTruthy();
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(false);
  });

  it('iPhone con pie fijo: el pie sube con el teclado (KeyboardAvoidingView con padding)', () => {
    enIphone();
    conPie();
    const evitar = screen.UNSAFE_getByType(KeyboardAvoidingView);
    expect(evitar.props.behavior).toBe('padding');
    // El área desplazable y el botón del pie quedan dentro: los dos suben.
    expect(evitar.findByType(ScrollView)).toBeTruthy();
    expect(evitar.findByProps({ testID: 'continuar' })).toBeTruthy();
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardDismissMode).toBe('interactive');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    // No se suman dos ajustes al teclado.
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(false);
  });

  it('con una cabecera encima, el pie cuenta desde donde empieza la pantalla y no queda bajo el teclado', () => {
    enIphone();
    conPie();
    const evitar = () => screen.UNSAFE_getByType(KeyboardAvoidingView);
    expect(evitar().props.keyboardVerticalOffset).toBe(0);
    // La vista que rodea al `KeyboardAvoidingView` y que se mide en la ventana.
    let caja = evitar().parent;
    while (caja && !(caja.instance && 'measureInWindow' in caja.instance)) caja = caja.parent;
    if (!caja) throw new Error('sin la vista que mide');
    // 117 puntos: la cabecera «Paso 3 de 6» en un iPhone (recorrido 07, 28-12-2026).
    const medir = jest
      .spyOn(caja.instance as View, 'measureInWindow')
      .mockImplementation((listo) => listo(0, 117, 402, 723));
    fireEvent(caja, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 723 } } });
    expect(medir).toHaveBeenCalled();
    expect(evitar().props.keyboardVerticalOffset).toBe(117);
  });

  describe('el campo tocado queda a la vista', () => {
    // iPhone SE: cabecera de 97, pie de 85 y teclado con barra de 304 dejan 181 puntos (de 97 a 278).
    const visible = { y: 97, alto: 181 };
    it.each([
      ['detrás del pie: sube hasta verse completo', { y: 400, alto: 49 }, 195],
      ['ya se ve: no se mueve', { y: 150, alto: 49 }, 0],
      ['debajo de la cabecera: baja', { y: 60, alto: 49 }, -61],
      ['más alto que el hueco: manda su principio', { y: 300, alto: 400 }, 179],
    ])('%s', (_caso, campo, esperado) => {
      expect(desplazamientoParaVer(campo, visible, 24)).toBe(esperado);
    });

    /** Abre el teclado con el campo enfocado en y=400 y devuelve el espía del desplazamiento. */
    const abrirTeclado = (os: 'ios' | 'android') => {
      jest.replaceProperty(Platform, 'OS', os);
      const oyentes = jest.spyOn(Keyboard, 'addListener');
      oyentes.mockClear();
      conPie();
      const scroll = screen.UNSAFE_getByType(ScrollView);
      const mover = jest.spyOn(scroll.instance as ScrollView, 'scrollTo').mockImplementation(() => {});
      mover.mockClear();
      let marco = scroll.parent;
      while (marco && !(marco.instance && 'measureInWindow' in marco.instance)) marco = marco.parent;
      if (!marco) throw new Error('sin el marco que mide');
      jest
        .spyOn(marco.instance as View, 'measureInWindow')
        .mockImplementation((listo) => listo(0, visible.y, 375, visible.alto));
      jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({
        measureInWindow: (listo: (x: number, y: number, ancho: number, alto: number) => void) =>
          listo(16, 400, 343, 49),
      } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
      fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 0, y: 30 } } });
      const evento = { endCoordinates: { screenX: 0, screenY: 363, width: 375, height: 304 } };
      act(() => {
        for (const [nombre, f] of oyentes.mock.calls) {
          if (nombre === 'keyboardDidShow') f(evento as Parameters<typeof f>[0]);
        }
      });
      return mover;
    };

    it('iPhone con pie: al abrirse el teclado desplaza hasta el campo enfocado', () => {
      const mover = abrirTeclado('ios');
      expect(mover).toHaveBeenCalledTimes(1);
      expect(mover.mock.calls[0]?.[0]).toMatchObject({ y: 30 + 400 + 49 + espacio.xl - 278 });
    });

    it('Android: lo hace el propio desplazamiento, sin segundo ajuste', () => {
      expect(abrirTeclado('android')).not.toHaveBeenCalled();
    });
  });

  it('Android sin pie: también se encoge con el teclado (no hay ajuste automático del desplazamiento)', () => {
    render(
      <Pantalla>
        <Texto>Ajustes</Texto>
      </Pantalla>,
    );
    expect(screen.UNSAFE_getByType(KeyboardAvoidingView).props.behavior).toBe('padding');
    expect(screen.UNSAFE_getByType(ScrollView).props.automaticallyAdjustKeyboardInsets).toBe(false);
  });

  it('iPhone sin pie: el desplazamiento se ajusta al teclado y lleva el campo a la vista', () => {
    enIphone();
    render(
      <Pantalla>
        <Texto>Ajustes</Texto>
      </Pantalla>,
    );
    expect(screen.UNSAFE_queryByType(KeyboardAvoidingView)).toBeNull();
    expect(screen.UNSAFE_getByType(ScrollView).props.automaticallyAdjustKeyboardInsets).toBe(true);
  });
});

describe('Barra "Listo" del teclado numérico', () => {
  it('iPhone: cada campo numérico trae su barra con id estable, y "Listo" cierra el teclado', () => {
    enIphone();
    const cerrar = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    cerrar.mockClear();
    const { rerender } = render(
      <>
        <CampoMonto etiqueta="Monto" alCambiar={() => {}} testID="monto" />
        <CampoTexto etiqueta="Días" valor="" alCambiar={() => {}} teclado="number-pad" testID="dias" />
      </>,
    );
    const barras = screen.UNSAFE_getAllByType(InputAccessoryView);
    expect(barras).toHaveLength(2);
    const idMonto = screen.getByTestId('monto').props.inputAccessoryViewID as string;
    const idDias = screen.getByTestId('dias').props.inputAccessoryViewID as string;
    expect(idMonto).toEqual(expect.any(String));
    expect(idMonto).not.toBe(idDias);
    expect(barras.map((b) => b.props.nativeID)).toEqual([idMonto, idDias]);

    rerender(
      <>
        <CampoMonto etiqueta="Monto" alCambiar={() => {}} testID="monto" />
        <CampoTexto etiqueta="Días" valor="3" alCambiar={() => {}} teclado="number-pad" testID="dias" />
      </>,
    );
    expect(screen.getByTestId('monto').props.inputAccessoryViewID).toBe(idMonto);

    const listo = screen.getByTestId('monto-listo');
    expect(listo.props.accessibilityRole).toBe('button');
    expect(listo.props.accessibilityLabel).toBe('Listo');
    expect(listo.props.accessibilityHint).toBe('Cierra el teclado.');
    fireEvent.press(listo);
    expect(cerrar).toHaveBeenCalledTimes(1);
  });

  it('iPhone: el teclado normal ya trae su tecla de retorno, sin barra', () => {
    enIphone();
    render(<CampoTexto etiqueta="Notas" valor="" alCambiar={() => {}} testID="notas" />);
    expect(screen.UNSAFE_queryAllByType(InputAccessoryView)).toHaveLength(0);
    expect(screen.getByTestId('notas').props.inputAccessoryViewID).toBeUndefined();
  });

  it('Android: sin barra (el teclado trae su botón para cerrarlo)', () => {
    render(<CampoMonto etiqueta="Monto" alCambiar={() => {}} testID="monto" />);
    expect(screen.queryByTestId('monto-listo')).toBeNull();
    expect(screen.UNSAFE_getByType(TextInput).props.inputAccessoryViewID).toBeUndefined();
  });
});
