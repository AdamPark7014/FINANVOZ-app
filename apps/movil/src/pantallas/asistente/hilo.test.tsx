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

  const COMPRE = 'Compré unos tacos';
  const pregunta = '¿Cuánto fue?';
  const volviendo = `Volviendo a «${COMPRE}»: ${pregunta}`;

  it.each([['creo que 50'], ['no sé, como 50']])('«%s» contesta la pregunta y se confirma', async (dicho) => {
    const t = montar();
    await t.escribir(COMPRE);
    await t.escribir(dicho);
    expect(screen.getByTestId('entendi')).toBeTruthy();
    await t.escribir('sí');
    expect(t.montos()).toContain(5_000);
  });

  it.each([['gasté 50'], ['me costaron 50 pesos nada más'], ['pues fueron 50']])(
    '«%s» contesta la pregunta sin inventar otro gasto',
    async (dicho) => {
      const t = montar();
      const antes = t.montos().length;
      await t.escribir(COMPRE);
      await t.escribir(dicho);
      expect(t.montos()).toContain(5_000);
      expect(t.montos()).toHaveLength(antes + 1);
      expect(screen.getByText(dicho)).toBeTruthy();
    },
  );

  it('otro gasto a media pregunta se guarda y la pregunta vuelve', async () => {
    const t = montar();
    await t.escribir(COMPRE);
    await t.escribir('gasté 200 en gasolina');
    expect(t.montos()).toContain(20_000);
    expect(screen.getByText(volviendo)).toBeTruthy();
    await t.escribir('50');
    expect(t.montos()).toContain(5_000);
  });

  it('una consulta a media pregunta se contesta y la pregunta vuelve una sola vez', async () => {
    const t = montar();
    await t.escribir(COMPRE);
    await t.escribir('cuánto puedo gastar hoy');
    expect(screen.getAllByText(volviendo)).toHaveLength(1);
    await t.escribir('cuánto puedo gastar hoy');
    expect(screen.getAllByText(volviendo)).toHaveLength(1);
  });

  it('un préstamo a media pregunta: primero su «sí», luego vuelven los tacos', async () => {
    const t = montar();
    await t.escribir(COMPRE);
    await t.escribir('le presté 500 a mi hermana');
    expect(screen.queryByText(volviendo)).toBeNull();
    await t.escribir('sí');
    expect(t.montos()).toContain(50_000);
    expect(screen.getByText(volviendo)).toBeTruthy();
    await t.escribir('50');
    expect(t.montos()).toContain(5_000);
  });

  it('«no me acuerdo» deja la pregunta abierta y «olvídalo» la cierra sin guardar', async () => {
    const t = montar();
    const antes = t.montos().length;
    await t.escribir(COMPRE);
    await t.escribir('no me acuerdo');
    expect(screen.getByText(/dime «como 50»/)).toBeTruthy();
    await t.escribir('olvídalo');
    expect(screen.getByText('Va, lo dejamos.')).toBeTruthy();
    expect(t.montos()).toHaveLength(antes);
  });

  it('«tacos» pregunta cuánto y «50» pregunta de qué', async () => {
    const t = montar();
    await t.escribir('tacos');
    await t.escribir('50');
    expect(t.montos()).toContain(5_000);
    await t.escribir('85');
    await t.escribir('en uber');
    expect(t.montos()).toContain(8_500);
  });

  it('«a meses» sin decir cuántos se pregunta, en vez de inventarlos', async () => {
    const t = montar();
    await t.escribir('compré una tele a meses');
    await t.escribir('6000');
    expect(screen.getByText('¿A cuántos meses?')).toBeTruthy();
    await t.escribir('12');
    expect(screen.getByTestId('entendi')).toBeTruthy();
    expect(screen.getByText('12 meses')).toBeTruthy();
  });

  it('la tarjeta cambia de persona hablando y lo recién guardado se corrige', async () => {
    const t = montar();
    await t.escribir('le presté 500 a mi hermana');
    await t.escribir('no, fue a mi hermano');
    expect(screen.getByText('Préstamo a Hermano')).toBeTruthy();
    await t.escribir('sí');
    await t.escribir('en efectivo');
    expect(screen.getByText(/Corregí: Préstamo a Hermano \$500 · Cartera/)).toBeTruthy();
  });

  it('un «sí» guarda la única tarjeta que quedó arriba; un «ok» no', async () => {
    const t = montar();
    await t.escribir('le presté 500 a mi hermana');
    await t.escribir('gasté 80 en tacos');
    await t.escribir('ok');
    expect(t.montos()).not.toContain(50_000);
    await t.escribir('sí');
    expect(t.montos()).toContain(50_000);
  });

  it('«cancela» y «sí» sin nada pendiente no cambian nada', async () => {
    const t = montar();
    const antes = t.montos();
    await t.escribir('cancela');
    expect(screen.getByText(/No hay nada a medias/)).toBeTruthy();
    await t.escribir('sí');
    expect(screen.getByText(/No hay nada por confirmar/)).toBeTruthy();
    expect(t.montos()).toEqual(antes);
  });
});
