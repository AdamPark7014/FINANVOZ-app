import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { listarMovimientos } from '../../servicios';
import { nubeFalsa } from '../../servicios/__pruebas__/nube';
import { MENSAJES_DICTADO, REBOTE_MS } from '../../voz';
import { crearMotorFalso, navegacionFalsa, renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario } from '../principal/__pruebas__/base';
import { PantallaAsistente } from './PantallaAsistente';

// La plática no pierde el hilo entre un turno y otro (reporte de Adam con la versión 22, 31-12-2026).

jest.mock('expo-speech', () => ({
  speak: jest.fn((_texto: string, o?: { onDone?: () => void }) => o?.onDone?.()),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

const PRESTAMO = 'La cuesta de 500 pesos a mi hermana le preste';
const TACOS = 'Le invité unos tacos a mi amigo';
const CUANTO = '¿Cuánto costaron los tacos?';
const NO_LO_GUARDE = 'Va, no lo guardé.';

function montar() {
  const p = conEscenario('e4-01');
  const fecha = p.ctx.reloj.hoy();
  const gasto = (monto: number, descripcion: string) => ({
    intencion: 'registrar',
    movimientos: [{ tipo: 'gasto', monto, fecha, descripcion, categoria: 'comida_fuera' }],
  });
  const nube = nubeFalsa({
    [PRESTAMO]: {
      intencion: 'registrar',
      movimientos: [
        { tipo: 'prestamo_otorgado', monto: 50_000, fecha, descripcion: 'préstamo', contraparte: 'hermana' },
      ],
    },
    [TACOS]: { intencion: 'aclarar', motivo: 'monto_faltante', pregunta: CUANTO },
    [`${TACOS}, 50`]: gasto(5_000, 'tacos'),
  });
  const { motor, emitir } = crearMotorFalso();
  renderConSesion(p.ctx, <PantallaAsistente navegacion={navegacionFalsa()} motor={motor} />, nube.nube);
  const oir = async (texto: string) => {
    emitir({ tipo: 'resultado', texto, final: true });
    await act(async () => {});
  };
  const tocarMicrofono = async () => {
    // El botón ignora dos toques casi seguidos.
    await act(() => new Promise<void>((listo) => setTimeout(listo, REBOTE_MS + 50)));
    await act(async () => {
      fireEvent(screen.getByTestId('boton-hablar'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    });
  };
  const hablar = async (texto: string) => {
    await tocarMicrofono();
    await oir(texto);
  };
  const escribir = async (texto: string) => {
    if (!screen.queryByTestId('campo-registrar')) fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), texto);
    await act(async () => {
      fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    });
  };
  const tocar = (id: string) =>
    act(async () => {
      fireEvent.press(screen.getByTestId(id));
    });
  const montos = () => listarMovimientos(p.ctx).flatMap((d) => d.movimientos.map((m) => m.monto));
  /** Qué va antes en la pantalla. */
  const enOrden = (...textos: string[]) => {
    const vistos = screen.getAllByText(/./).map((n) => n.props.children as unknown);
    expect(vistos.filter((v) => textos.includes(String(v)))).toEqual(textos);
  };
  return { p, motor, emitir, oir, tocarMicrofono, hablar, escribir, tocar, montos, enOrden };
}

describe('La plática no pierde el hilo', () => {
  it('descartar la tarjeta de antes no tapa la pregunta: «50» es lo que costaron los tacos', async () => {
    const t = montar();
    await t.hablar(PRESTAMO);
    expect(screen.getByTestId('entendi')).toBeTruthy();
    await t.hablar(TACOS);
    // Una sola vez: el micrófono que esperaba el «sí» ya no escucha.
    expect(screen.getByText(CUANTO)).toBeTruthy();
    await t.tocar('entendi-descartar');
    // La respuesta queda bajo el préstamo, no después de la pregunta.
    t.enOrden(PRESTAMO, NO_LO_GUARDE, TACOS, CUANTO);
    await t.escribir('50');
    expect(t.montos()).toEqual([5_000]);
    // Se ve lo que contestó, no la frase armada para la IA.
    expect(screen.getByText('50')).toBeTruthy();
    expect(screen.queryByText(`${TACOS}, 50`)).toBeNull();
    t.p.cerrar();
  });

  it('decir «Sí» a la tarjeta de antes tampoco tapa la pregunta', async () => {
    const t = montar();
    await t.hablar(PRESTAMO);
    await t.hablar(TACOS);
    await t.tocar('entendi-confirmar');
    expect(t.montos()).toEqual([50_000]);
    await t.hablar('50');
    expect([...t.montos()].sort((a, b) => a - b)).toEqual([5_000, 50_000]);
    t.p.cerrar();
  });

  it('mientras espera el «sí», lo que no le contesta a la tarjeta se atiende y la tarjeta sigue', async () => {
    const t = montar();
    await t.hablar(PRESTAMO);
    await waitFor(() => expect(t.motor.iniciar).toHaveBeenCalledTimes(2));
    await t.oir(TACOS);
    expect(screen.getByText(CUANTO)).toBeTruthy();
    expect(screen.getByTestId('entendi')).toBeTruthy();
    t.p.cerrar();
  });

  it('tras «No supe qué cambiar» la tarjeta sigue esperando: «cancela» la descarta', async () => {
    const t = montar();
    await t.hablar(PRESTAMO);
    await t.escribir('no, cada semana');
    expect(screen.getByText(/^No supe qué cambiar/)).toBeTruthy();
    await t.escribir('cancela');
    expect(screen.queryByTestId('entendi')).toBeNull();
    expect(screen.getByText(NO_LO_GUARDE)).toBeTruthy();
    expect(t.montos()).toEqual([]);
    t.p.cerrar();
  });

  it('«No te escuché» se quita al contestar por escrito', async () => {
    const t = montar();
    await t.hablar(TACOS);
    await t.tocarMicrofono();
    t.emitir({ tipo: 'sin_coincidencia' });
    await act(async () => {});
    expect(screen.getByText(MENSAJES_DICTADO.sin_voz)).toBeTruthy();
    await t.escribir('50');
    expect(t.montos()).toEqual([5_000]);
    expect(screen.queryByText(MENSAJES_DICTADO.sin_voz)).toBeNull();
    expect(within(screen.getByTestId('aviso')).getByText('Tacos')).toBeTruthy();
    t.p.cerrar();
  });
});
