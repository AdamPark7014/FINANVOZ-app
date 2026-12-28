import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { fijarVozRespuesta } from '../../servicios';
import { fijarAjustesVoz } from '../../servicios/preferencias';
import { crearMotorFalso, navegacionFalsa, renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario } from '../principal/__pruebas__/base';
import { MENSAJES_DICTADO } from '../../voz';
import { PantallaAsistente } from './PantallaAsistente';

jest.mock('expo-speech', () => ({
  speak: jest.fn((_texto: string, o?: { onDone?: () => void }) => o?.onDone?.()),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

function montar(seguirPlatica: boolean) {
  const p = conEscenario('e4-01');
  fijarVozRespuesta(p.ctx, true);
  fijarAjustesVoz(p.ctx, { seguirPlatica });
  const { motor, emitir } = crearMotorFalso();
  renderConSesion(p.ctx, <PantallaAsistente navegacion={navegacionFalsa()} motor={motor} />);
  const decir = async (frase: string) => {
    emitir({ tipo: 'resultado', texto: frase, final: true });
    await act(async () => {});
  };
  const tocar = async () => {
    await act(async () => {
      fireEvent(screen.getByTestId('boton-hablar'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    });
    await waitFor(() => expect(motor.iniciar).toHaveBeenCalledTimes(1));
  };
  return { p, motor, emitir, decir, tocar };
}

describe('Seguir la plática', () => {
  it('al terminar de contestar vuelve a escuchar; el silencio la termina sin aviso', async () => {
    const { p, motor, emitir, decir, tocar } = montar(true);
    await tocar();
    await decir('tacos 80 en efectivo');
    await waitFor(() => expect(motor.iniciar).toHaveBeenCalledTimes(2));
    await decir('coca 25 en efectivo');
    await waitFor(() => expect(motor.iniciar).toHaveBeenCalledTimes(3));
    emitir({ tipo: 'sin_coincidencia' });
    await act(async () => {});
    expect(screen.queryByText(MENSAJES_DICTADO.sin_voz)).toBeNull();
    expect(motor.iniciar).toHaveBeenCalledTimes(3);
    p.cerrar();
  });

  it('«gracias» la termina', async () => {
    const { p, motor, decir, tocar } = montar(true);
    await tocar();
    await decir('gracias');
    expect(motor.iniciar).toHaveBeenCalledTimes(1);
    p.cerrar();
  });

  it('apagada, el micrófono solo se abre al tocarlo', async () => {
    const { p, motor, decir, tocar } = montar(false);
    await tocar();
    await decir('tacos 80 en efectivo');
    expect(motor.iniciar).toHaveBeenCalledTimes(1);
    p.cerrar();
  });

  it('si la pantalla se cierra mientras contesta, no vuelve a abrir el micrófono', async () => {
    const { p, motor, decir, tocar } = montar(true);
    await tocar();
    let terminar: (() => void) | undefined;
    jest.mocked(Speech.speak).mockImplementationOnce((_texto, o) => {
      terminar = () => (o?.onDone as (() => void) | undefined)?.();
    });
    await decir('tacos 80 en efectivo');
    await waitFor(() => expect(terminar).toBeDefined());
    screen.unmount();
    await act(async () => terminar?.());
    expect(motor.iniciar).toHaveBeenCalledTimes(1);
    p.cerrar();
  });
});
