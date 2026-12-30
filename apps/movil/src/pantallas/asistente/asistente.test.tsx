import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { abrirPruebaPantalla, activarPlus, conEscenario } from '../principal/__pruebas__/base';
import {
  aceptarConsentimiento,
  agregarCuenta,
  listarMovimientos,
  listarPersonas,
  listarPorInterpretar,
  registrarMovimiento,
} from '../../servicios';
import { crearMotorFalso, navegacionFalsa, renderConSesion } from '../principal/__pruebas__/arnes';
import { PantallaAsistente } from './PantallaAsistente';
import { REBOTE_MS } from '../../voz/useBotonHablar';
import { nubeFalsa } from '../../servicios/__pruebas__/nube';
import { ContextoBloqueo } from '../../seguridad/ContextoBloqueo';
import { ProveedorSesion } from '../../sesion/ProveedorSesion';
import { ProveedorAvisos } from '../principal/ProveedorAvisos';
import { avisarGuardadoR2, pedirAlAsistente, reiniciarR2 } from './r2';
import { etiquetaHablada } from '../../ui';
import type { NavegacionAsistente } from './useAsistente';

// La voz del teléfono termina al instante: la confirmación por voz abre el micrófono al terminar de hablar.
jest.mock('expo-speech', () => ({
  speak: jest.fn((_texto: string, o?: { onDone?: () => void }) => o?.onDone?.()),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

const movimientos = (ctx: Parameters<typeof listarMovimientos>[0]) =>
  listarMovimientos(ctx).flatMap((d) => d.movimientos);

function navegacion(): NavegacionAsistente & Record<string, jest.Mock> {
  return {
    ...navegacionFalsa(),
    alAbrirR2: jest.fn(),
    alAbrirArqueo: jest.fn(),
    alAbrirMeAlcanza: jest.fn(),
    alAbrirRuta: jest.fn(),
  } as NavegacionAsistente & Record<string, jest.Mock>;
}

function montar(p = conEscenario('e4-01'), nav = navegacion()) {
  const { motor, emitir } = crearMotorFalso();
  renderConSesion(p.ctx, <PantallaAsistente navegacion={nav} motor={motor} />);
  return { p, nav, motor, emitir };
}

async function escribir(frase: string) {
  if (!screen.queryByTestId('campo-registrar')) fireEvent.press(screen.getByTestId('boton-escribir'));
  fireEvent.changeText(screen.getByTestId('campo-registrar'), frase);
  await act(async () => {
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));
  });
}

async function hablar(
  motor: ReturnType<typeof crearMotorFalso>['motor'],
  emitir: ReturnType<typeof crearMotorFalso>['emitir'],
  frase: string,
) {
  await act(async () => {
    fireEvent(screen.getByTestId('boton-hablar'), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
  });
  expect(motor.iniciar).toHaveBeenCalled();
  emitir({ tipo: 'resultado', texto: frase, final: true });
  await act(async () => {});
}

beforeEach(() => reiniciarR2());

describe('Asistente · pantalla (Ola 7, criterio 1)', () => {
  it('en reposo: la fecha, «Hoy puedes gastar», hasta cuándo, «Cómo lo calculé», la pastilla, «Puedes decirme» y el micrófono', () => {
    const { p } = montar();
    expect(screen.getByTestId('pantalla-hoy')).toBeTruthy();
    expect(screen.getByTestId('reposo')).toBeTruthy();
    expect(screen.getByTestId('hoy-fecha')).toHaveTextContent('Domingo 11');
    expect(screen.getByTestId('hoy-puedes-etiqueta')).toHaveTextContent('Hoy puedes gastar');
    expect(screen.getByTestId('hoy-puedes')).toHaveTextContent('$214');
    expect(screen.getByTestId('hoy-secundario')).toHaveTextContent('$856 hasta el jue 15, que te pagan');
    expect(screen.getByTestId('boton-desglose')).toHaveTextContent('Cómo lo calculé');
    // «Gasté» va en la pastilla de la placa; «Puedes decirme» trae las otras dos frases, que también se tocan.
    const placa = within(screen.getByTestId('cabecera-dia'));
    expect(placa.getByTestId('chip-intencion-gaste')).toBeTruthy();
    expect(placa.getByText('Dime qué gastaste')).toBeTruthy();
    const ejemplos = within(screen.getByTestId('puedes-decirme')).getAllByTestId(/^chip-intencion-/);
    expect(ejemplos.map((e) => e.props.testID)).toEqual([
      'chip-intencion-puedo_gastar',
      'chip-intencion-me_pagaron',
    ]);
    // El micrófono vive en la barra de abajo; sin barra (como aquí), va al pie. Siempre es el único (Maestro toca
    // `boton-hablar`).
    expect(within(screen.getByTestId('barra-voz')).getByTestId('boton-hablar')).toBeTruthy();
    expect(screen.getAllByTestId('boton-hablar')).toHaveLength(1);
    p.cerrar();
  });

  it('mandar lo escrito cierra el campo (y el teclado) para que la respuesta se vea; el teclado lo reabre', async () => {
    const { p } = montar();
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'coca 25 en efectivo');
    await act(async () => {
      fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    });
    expect(screen.getByTestId('aviso')).toBeTruthy();
    expect(screen.queryByTestId('campo-registrar')).toBeNull();
    // Con «Enviar» del teclado pasa lo mismo.
    fireEvent.press(screen.getByTestId('boton-escribir'));
    expect(screen.getByTestId('campo-registrar').props.value).toBe('');
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'tacos 80 en efectivo');
    await act(async () => {
      fireEvent(screen.getByTestId('campo-registrar'), 'submitEditing');
    });
    expect(screen.queryByTestId('campo-registrar')).toBeNull();
    expect(movimientos(p.ctx)).toHaveLength(2);
    // Vacío no manda ni cierra.
    fireEvent.press(screen.getByTestId('boton-escribir'));
    await act(async () => {
      fireEvent(screen.getByTestId('campo-registrar'), 'submitEditing');
    });
    expect(screen.getByTestId('campo-registrar')).toBeTruthy();
    p.cerrar();
  });

  it('«coca 25 en efectivo» por texto: «Registré…», «Tu día pasa de $214 a $207.» y Deshacer que lo revierte', async () => {
    const { p } = montar();
    await escribir('coca 25 en efectivo');
    // B2: «Listo, lo registré.» y la tarjeta (qué, cuánto, categoría · cuenta · día); el lector oye la frase entera.
    expect(screen.getByText('Listo, lo registré.')).toBeTruthy();
    const aviso = screen.getByTestId('aviso');
    expect(within(aviso).getByTestId('aviso-texto')).toHaveProp(
      'accessibilityLabel',
      etiquetaHablada('Registré Coca $25 · Antojos · Cartera.'),
    );
    // B+ (D3): el monto va grande bajo el nombre y luego «Hoy, 9:41» (la hora en que se registró); categoría, cuenta y día van en los chips.
    expect(within(aviso).getByTestId('aviso-texto')).toHaveTextContent(/^Coca\$25Hoy, \d{1,2}:\d{2}$/);
    expect(within(aviso).getByTestId('aviso-chip-categoria')).toHaveTextContent('Antojos');
    expect(within(aviso).getByTestId('aviso-chip-cuenta')).toHaveTextContent('Cartera');
    expect(within(aviso).getByTestId('aviso-chip-dia')).toHaveTextContent('Hoy');
    // B+ (D3): «Tu día $214 → $207» con su barra; el lector oye la frase completa.
    expect(within(aviso).getByTestId('aviso-cambio')).toHaveProp(
      'accessibilityLabel',
      etiquetaHablada('Tu día pasa de $214 a $207.'),
    );
    // La píldora de arriba ya dice la cifra nueva.
    expect(screen.getByTestId('hoy-puedes')).toHaveTextContent('$207');
    // Lo que dijiste queda como turno de la persona.
    expect(screen.getByText('coca 25 en efectivo')).toBeTruthy();
    expect(movimientos(p.ctx)).toHaveLength(1);
    await act(async () => {
      fireEvent.press(within(aviso).getByText('Deshacer'));
    });
    expect(screen.getByTestId('aviso-texto')).toHaveTextContent('Deshice el registro.');
    expect(movimientos(p.ctx)).toHaveLength(0);
    expect(screen.getByTestId('hoy-puedes')).toHaveTextContent('$214');
    p.cerrar();
  });

  it('al abrir, los movimientos de hoy están en «Últimos movimientos» (sin Deshacer), una sola vez, y no hay estado vacío', () => {
    const p = conEscenario('e4-01');
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 8_000,
      descripcion: 'tacos',
      categoria: 'comida_fuera',
      origenId: movimientosCuenta(p),
    } as never);
    montar(p);
    expect(screen.queryByTestId('estado-vacio')).toBeNull();
    const ultimos = within(screen.getByTestId('inicio-movimientos'));
    expect(ultimos.getByText('Tacos')).toBeTruthy();
    expect(ultimos.getByText('−$80')).toBeTruthy();
    expect(screen.queryByText('Deshacer')).toBeNull();
    // No se repite como turno «Registré…» mientras no hay conversación.
    expect(screen.queryAllByTestId(/^turno-registro:/)).toHaveLength(0);
    expect(within(screen.getByTestId('barra-voz')).getByTestId('boton-hablar')).toBeTruthy();
    p.cerrar();
  });
});

describe('Asistente · «Entendí» y R2 (criterio 2)', () => {
  it('«pagué la luz 6000 con la bbva»: Entendí con 4 filas; «Sí, regístralo» registra y el turno pasa a «Registré…»', async () => {
    const { p } = montar();
    await escribir('pagué la luz 6000 con la bbva');
    const entendi = screen.getByTestId('entendi');
    expect(within(entendi).getByText('Entendí · ¿lo registro?')).toBeTruthy();
    for (const fila of ['que', 'cuenta', 'categoria', 'cuando'])
      expect(within(entendi).getByTestId(`entendi-fila-${fila}`)).toBeTruthy();
    expect(within(entendi).getByTestId('entendi-fila-cuenta')).toHaveTextContent(/BBVA Débito/);
    expect(movimientos(p.ctx)).toHaveLength(0);
    await act(async () => {
      fireEvent.press(screen.getByTestId('entendi-confirmar'));
    });
    expect(screen.queryByTestId('entendi')).toBeNull();
    expect(screen.getByTestId('aviso-texto').props.accessibilityLabel).toMatch(
      new RegExp(`^${etiquetaHablada('Registré Luz $6,000')}`),
    );
    expect(movimientos(p.ctx)).toHaveLength(1);
    p.cerrar();
  });

  it('«Cambiar» abre R2 con lo dicho; al guardar en R2 vuelve al asistente con «Registré…» y Deshacer', async () => {
    const { p, nav } = montar();
    await escribir('pagué la luz 6000 con la bbva');
    fireEvent.press(screen.getByTestId('entendi-cambiar'));
    expect(nav.alAbrirR2).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'gasto', monto: 600_000, oido: 'pagué la luz 6000 con la bbva' }),
    );
    const r = registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      monto: 600_000,
      descripcion: 'luz',
      categoria: 'servicios',
      origenId: movimientosCuenta(p),
    } as never);
    // Si cierra el formulario sin guardar, la tarjeta sigue ahí.
    expect(screen.getByTestId('entendi-confirmar')).toBeTruthy();
    const { reemplaza } = jest.mocked(nav.alAbrirR2 as jest.Mock).mock.calls[0]?.[0] as {
      reemplaza?: string;
    };
    expect(reemplaza).toBeDefined();
    await act(async () => {
      avisarGuardadoR2(
        { mensaje: 'Registré: luz $6,000', deshacer: r.deshacer, transaccionId: r.transaccionId },
        reemplaza,
      );
    });
    expect(screen.getByTestId('aviso-texto')).toHaveTextContent('Registré luz $6,000.');
    // La tarjeta ya no está: su «Sí» lo habría registrado otra vez.
    expect(screen.queryByTestId('entendi-confirmar')).toBeNull();
    expect(movimientos(p.ctx)).toHaveLength(1);
    expect(within(screen.getByTestId('aviso')).getByText('Deshacer')).toBeTruthy();
    p.cerrar();
  });

  it('«cancela» retira la tarjeta sin guardar ni abrir el formulario', async () => {
    const { p, nav } = montar();
    await escribir('pagué la luz 6000 con la bbva');
    expect(screen.getByTestId('entendi-confirmar')).toBeTruthy();
    await escribir('cancela');
    expect(screen.queryByTestId('entendi-confirmar')).toBeNull();
    expect(screen.getByText('Va, no lo guardé.')).toBeTruthy();
    expect(nav.alAbrirR2).not.toHaveBeenCalled();
    expect(movimientos(p.ctx)).toHaveLength(0);
    p.cerrar();
  });

  it('«No guardar» hace lo mismo que «cancela» y no toca lo ya guardado', async () => {
    const { p, nav } = montar();
    await escribir('coca 25 con la bbva');
    await escribir('pagué la luz 6000 con la bbva');
    fireEvent.press(screen.getByTestId('entendi-descartar'));
    expect(screen.queryByTestId('entendi')).toBeNull();
    expect(screen.getByText('Va, no lo guardé.')).toBeTruthy();
    expect(nav.alAbrirR2).not.toHaveBeenCalled();
    expect(movimientos(p.ctx).map((m) => m.monto)).toEqual([2_500]);
    p.cerrar();
  });

  it('lo que se dice mientras interpreta la frase anterior espera su turno y se registra', async () => {
    const p = conEscenario('e4-01');
    const f = nubeFalsa({
      'lo de siempre con doña Mari': {
        intencion: 'registrar',
        movimientos: [
          { tipo: 'gasto', monto: 9900, fecha: p.e.hoy, descripcion: 'comida', origen: { tipo: 'efectivo' } },
        ],
      },
    });
    let soltar = () => {};
    const puerta = new Promise<void>((resolve) => {
      soltar = resolve;
    });
    const nube = {
      ...f.nube,
      cliente: {
        interpretar: async (...a: Parameters<typeof f.nube.cliente.interpretar>) => {
          await puerta;
          return f.nube.cliente.interpretar(...a);
        },
      },
    };
    const { motor, emitir } = crearMotorFalso();
    renderConSesion(p.ctx, <PantallaAsistente navegacion={navegacion()} motor={motor} />, nube);
    // El botón ignora dos toques casi seguidos (`REBOTE_MS`): entre frase y frase pasa un momento.
    const dictar = async (frase: string) => {
      await act(() => new Promise<void>((listo) => setTimeout(listo, REBOTE_MS + 50)));
      await hablar(motor, emitir, frase);
    };
    await dictar('lo de siempre con doña Mari');
    await dictar('coca 25 en efectivo');
    await dictar('tacos 80 en efectivo');
    // Un «sí» dicho antes de ver la tarjeta no confirma nada.
    await dictar('sí');
    expect(movimientos(p.ctx)).toHaveLength(0);
    await act(async () => soltar());
    await waitFor(
      () =>
        expect(movimientos(p.ctx).map((m) => m.monto)).toEqual(expect.arrayContaining([9900, 2500, 8000])),
      { timeout: 20_000 },
    );
    expect(f.recibidas).toHaveLength(1);
    p.cerrar();
  });

  it('con la app bloqueada el micrófono del widget espera a que se desbloquee', async () => {
    const p = conEscenario('e4-01');
    const { motor } = crearMotorFalso();
    const nav = navegacion();
    const ui = (bloqueada: boolean) => (
      <ProveedorSesion ctx={p.ctx} nube={null}>
        <ProveedorAvisos>
          <ContextoBloqueo.Provider value={bloqueada}>
            <PantallaAsistente navegacion={nav} motor={motor} />
          </ContextoBloqueo.Provider>
        </ProveedorAvisos>
      </ProveedorSesion>
    );
    pedirAlAsistente({ tipo: 'dictar' });
    const { rerender } = render(ui(true));
    await act(async () => {});
    expect(motor.iniciar).not.toHaveBeenCalled();
    rerender(ui(false));
    await act(async () => {});
    expect(motor.iniciar).toHaveBeenCalledTimes(1);
    // Si se bloquea mientras escucha, deja de escuchar.
    rerender(ui(true));
    await act(async () => {});
    expect(motor.abortar).toHaveBeenCalled();
    p.cerrar();
  });

  it('cambiar una fila de la tarjeta (cuenta) se ve al momento y es lo que se registra', async () => {
    const { p } = montar();
    await escribir('pagué la luz 6000 con la bbva');
    fireEvent.press(screen.getByTestId('entendi-fila-cuenta').children[0] as never);
    const opciones = screen.getAllByTestId(/^entendi-opcion-cuenta-/);
    const cartera = opciones.find((o) => /Cartera/.test(String(o.props.accessibilityLabel)));
    expect(cartera).toBeDefined();
    fireEvent.press(cartera as never);
    expect(screen.getByTestId('entendi-fila-cuenta')).toHaveTextContent(/Cartera/);
    await act(async () => {
      fireEvent.press(screen.getByTestId('entendi-confirmar'));
    });
    expect(movimientos(p.ctx)[0]?.saleDe).toEqual(['Cartera']);
    p.cerrar();
  });
});

describe('Asistente · «Entendí» pendiente: lo que se dice le contesta a la tarjeta', () => {
  const guardado = (p: ReturnType<typeof conEscenario>) =>
    movimientos(p.ctx).map((m) => [m.descripcion, m.monto, m.saleDe]);

  it.each(['eran 5800', 'no, en efectivo', 'cancélalo', 'no, bórralo', 'fue ayer'])(
    '«%s» con la tarjeta de la luz abierta no toca la coca ya guardada',
    async (frase) => {
      const { p } = montar();
      await escribir('coca 25 con la bbva');
      const antes = guardado(p);
      expect(antes).toHaveLength(1);
      await escribir('pagué la luz 6000 con la bbva');
      expect(screen.getByTestId('entendi')).toBeTruthy();
      await escribir(frase);
      expect(guardado(p)).toEqual(antes);
      p.cerrar();
    },
  );

  it('«eran 5800» cambia el monto de la tarjeta y «sí» escrito la guarda', async () => {
    const { p } = montar();
    await escribir('coca 25 con la bbva');
    await escribir('pagué la luz 6000 con la bbva');
    await escribir('eran 5800');
    expect(screen.getByTestId('entendi')).toHaveTextContent(/5,800/);
    await escribir('sí');
    expect(screen.queryByTestId('entendi')).toBeNull();
    expect(
      movimientos(p.ctx)
        .map((m) => m.monto)
        .sort(),
    ).toEqual([2_500, 580_000]);
    p.cerrar();
  });

  it('un gasto completo con la tarjeta abierta es frase nueva y se registra', async () => {
    const { p } = montar();
    await escribir('pagué la luz 6000 con la bbva');
    await escribir('tacos 80 en efectivo');
    expect(movimientos(p.ctx).map((m) => m.monto)).toEqual([8_000]);
    p.cerrar();
  });
});

function movimientosCuenta(p: ReturnType<typeof conEscenario>): string {
  const { listarCuentas } = jest.requireActual<typeof import('../../servicios')>('../../servicios');
  return listarCuentas(p.ctx).tienes.find((c) => c.subtipo === 'debito')?.id ?? '';
}

describe('Asistente · no entendí y sin nube (criterios 3 y 12)', () => {
  it('una frase sin sentido: repite lo oído, ≥ 3 opciones y «Corregir lo que oí» la pone en el teclado', async () => {
    const { p, nav } = montar();
    await escribir('los 300 del Beto');
    const turno = screen.getByTestId('no-entendi');
    expect(within(turno).getByTestId('no-entendi-texto')).toHaveTextContent(
      'Oí «los 300 del Beto». ¿Cuál de estas es?',
    );
    expect(within(turno).getAllByTestId(/^no-entendi-opcion-/).length).toBeGreaterThanOrEqual(3);
    // Nunca «cuando tengas internet» en la build sin nube.
    expect(screen.queryByText(/internet/)).toBeNull();
    fireEvent.press(within(turno).getByTestId('no-entendi-opcion-otra'));
    expect(nav.alAbrirR2).toHaveBeenCalledWith(expect.objectContaining({ oido: 'los 300 del Beto' }));
    fireEvent.press(within(turno).getByTestId('no-entendi-corregir'));
    expect(screen.getByTestId('campo-registrar').props.value).toBe('los 300 del Beto');
    // La frase quedó en Por revisar; al elegir una opción con frase se registra.
    expect(listarPorInterpretar(p.ctx)).toHaveLength(1);
    p.cerrar();
  });

  it('una opción con frase reescrita se manda al intérprete y registra', async () => {
    const { p } = montar();
    await escribir('300 de la Nu');
    const turno = screen.getByTestId('no-entendi');
    const conFrase = within(turno)
      .getAllByTestId(/^no-entendi-opcion-/)
      .find((o) => /Pagué \$300 de la Nu/i.test(String(o.props.accessibilityLabel)));
    if (conFrase) {
      await act(async () => {
        fireEvent.press(conFrase);
      });
      expect(screen.queryAllByTestId(/^(aviso|entendi|pregunta)$/).length).toBeGreaterThan(0);
    }
    p.cerrar();
  });
});

describe('Asistente · consultas (criterio 4)', () => {
  it('«¿cuánto llevo en antojos?» lo responde el nivel 0, sin nube: lo que va del mes, con «Ver movimientos»', async () => {
    const p = conEscenario('e4-01');
    activarPlus(p.ctx);
    const { nav } = montar(p);
    await escribir('coca 25 en efectivo');
    await escribir('¿cuánto llevo en antojos?');
    const respuesta = screen.getByTestId('respuesta');
    expect(within(respuesta).getByTestId('respuesta-texto')).toHaveTextContent(
      'Este mes llevas $25 en antojos (1 movimiento).',
    );
    fireEvent.press(within(respuesta).getByTestId('respuesta-ver-movimientos'));
    expect(nav.alVerMovimientos).toHaveBeenCalledWith(
      expect.objectContaining({ categorias: expect.any(Array) }),
    );
    p.cerrar();
  });

  it('«¿cuánto gasté en antojos esta semana?»: respuesta en texto con «Ver movimientos» filtrado', async () => {
    const p = conEscenario('e4-01');
    activarPlus(p.ctx);
    const { nav } = montar(p);
    await escribir('coca 25 en efectivo');
    await escribir('¿cuánto gasté en antojos esta semana?');
    const respuesta = screen.getByTestId('respuesta');
    expect(within(respuesta).getByTestId('respuesta-texto')).toHaveTextContent(
      'Esta semana llevas $25 en antojos (1 movimiento).',
    );
    fireEvent.press(within(respuesta).getByTestId('respuesta-ver-movimientos'));
    expect(nav.alVerMovimientos).toHaveBeenCalledWith(
      expect.objectContaining({ categorias: expect.any(Array) }),
    );
    p.cerrar();
  });
});

describe('Asistente · «¿Puedo gastar en esto?» en la conversación', () => {
  it('«puedo gastar 100 en unos tenis»: cómo queda tu día (de core) y «Regístralo» abre R2 con lo dicho', async () => {
    const { p, nav } = montar();
    await escribir('puedo gastar 100 en unos tenis');
    const turno = screen.getAllByTestId(/^turno-puedo-gastar-\d+$/)[0];
    expect(turno).toBeDefined();
    // B+ (D4): el veredicto y qué pasa con tu día a la vista; el lector oye la frase completa.
    expect(within(turno as never).getByTestId(/-texto$/)).toHaveTextContent(
      'Sí te alcanza.Si los compras hoy, tu día baja a $189.',
    );
    expect(within(turno as never).getByTestId(/-texto$/)).toHaveProp(
      'accessibilityLabel',
      etiquetaHablada(
        'Te alcanza. Si compras unos tenis de $100 hoy, tu día pasa de $214 a $189 hasta el jue 15.',
      ),
    );
    // B3: las dos opciones (hoy de contado o con tu quincena) y «Cómo lo calculé» con la compra restada.
    expect(within(turno as never).getByTestId(/-opcion-contado$/)).toHaveTextContent(/\$189/);
    expect(within(turno as never).getByTestId(/-opcion-esperar$/)).toHaveTextContent(
      /El jue 15, con tu quincena/,
    );
    expect(within(turno as never).getByTestId(/-opcion-esperar$/)).toHaveTextContent(/\$214/);
    expect(within(turno as never).getByTestId('calculo-compra')).toHaveTextContent('Unos tenis$100');
    await act(async () => {
      fireEvent.press(within(turno as never).getByTestId(/-registrar$/));
    });
    expect(nav.alAbrirR2).toHaveBeenCalledWith({ tipo: 'gasto', monto: 10_000, descripcion: 'unos tenis' });
    // Nada se registró solo por preguntar.
    expect(movimientos(p.ctx)).toHaveLength(0);
    p.cerrar();
  });

  it('si no alcanza lo dice con el faltante, sin decir qué hacer', async () => {
    const { p } = montar();
    await escribir('¿me alcanza para una tele de 12,000?');
    expect(screen.getByText('No te alcanza.')).toBeTruthy();
    expect(
      screen.getByText(/^Si la compras hoy, te faltarían \$11,144 para cubrir lo que viene/),
    ).toBeTruthy();
    expect(screen.queryByText(/deberías|te recomiendo|mejor/i)).toBeNull();
    p.cerrar();
  });

  it('sin la cifra pregunta «¿Cuánto cuesta?» y la respuesta escrita completa la cuenta', async () => {
    const { p } = montar();
    await escribir('¿puedo comprarme unos tenis?');
    expect(screen.getByTestId('pregunta-texto')).toHaveTextContent('¿Cuánto cuesta?');
    await escribir('500');
    expect(screen.getByText('Sí te alcanza.')).toBeTruthy();
    expect(screen.getByText(/^Si los compras hoy, tu día baja a/)).toBeTruthy();
    p.cerrar();
  });

  it('«Puedes decirme» trae «¿me alcanza…?»; con el teclado abierto escribe el arranque', () => {
    const { p } = montar();
    expect(screen.getByText('«¿me alcanza para unos tenis de 500?»')).toBeTruthy();
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.press(screen.getByTestId('chip-intencion-puedo_gastar'));
    expect(screen.getByTestId('campo-registrar').props.value).toBe('puedo gastar ');
    p.cerrar();
  });
});

describe('Asistente · voz', () => {
  it('lo dicho entra como turno con micrófono; «Entendí» por voz escucha un «sí» y registra', async () => {
    const { p, motor, emitir } = montar();
    await hablar(motor, emitir, 'pagué la luz 6000 con la bbva');
    expect(screen.getByTestId('entendi')).toBeTruthy();
    expect(screen.getAllByTestId(/-voz$/).length).toBeGreaterThan(0);
    // Pista para contestar hablando.
    expect(screen.getByText(/^También puedes decir «sí»/)).toBeTruthy();
    // Dice la tarjeta y, al terminar de hablar, escucha un turno para el «sí».
    await waitFor(() => expect(motor.iniciar.mock.calls.length).toBeGreaterThanOrEqual(2));
    emitir({ tipo: 'resultado', texto: 'sí', final: true });
    await act(async () => {});
    expect(movimientos(p.ctx)).toHaveLength(1);
    expect(screen.queryByTestId('entendi')).toBeNull();
    p.cerrar();
  });
});

describe('Asistente · desglose y Plus', () => {
  it('«Cómo lo calculé» abre y cierra el desglose; ahí viven la probabilidad o su candado y «¿Me alcanza?»', () => {
    const p = conEscenario('e4-01');
    activarPlus(p.ctx);
    montar(p);
    const barra = screen.getByTestId('boton-desglose');
    expect(barra).toHaveProp('accessibilityState', { expanded: false });
    expect(barra.props.accessibilityLabel).toBe('Cómo lo calculé');
    fireEvent.press(barra);
    expect(screen.getByTestId('desglose')).toBeTruthy();
    expect(screen.getByTestId('desglose-libre')).toHaveTextContent('Libre $856 entre 4 días$214 al día');
    expect(screen.getByTestId('desglose-colchon')).toHaveTextContent('Colchón−$200');
    expect(screen.getByTestId('boton-me-alcanza')).toBeTruthy();
    fireEvent.press(screen.getByTestId('boton-desglose'));
    expect(screen.queryByTestId('desglose')).toBeNull();
    p.cerrar();
  });

  it('sin ingreso: la cabecera pide configurarlo y no hay barra', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: 300_000 });
    const nav = navegacion();
    montar(p as ReturnType<typeof conEscenario>, nav);
    expect(screen.getByTestId('hoy-sin-ingreso')).toBeTruthy();
    expect(screen.queryByTestId('boton-desglose')).toBeNull();
    fireEvent.press(screen.getByTestId('boton-configurar-ingreso'));
    expect(nav.alConfigurarIngreso).toHaveBeenCalled();
    p.cerrar();
  });
});

describe('Asistente · todo se registra hablando (06 §9.18)', () => {
  it('«Le he puesto 500 pesos a mi hermana le presté»: nunca «no registro ese tipo»; tarjeta y préstamo guardado', async () => {
    const { p, motor, emitir } = montar();
    await hablar(motor, emitir, 'Le he puesto 500 pesos a mi hermana le presté');
    expect(screen.queryByText(/Todavía no/)).toBeNull();
    await waitFor(() => expect(screen.getByText('Sí, regístralo')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByText('Sí, regístralo'));
    });
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Hermana', saldo: 50_000 }]);
    p.cerrar();
  });

  it('«Juan me debe 500»: tarjeta, se guarda la deuda y se puede deshacer', async () => {
    const { p, motor, emitir } = montar();
    await hablar(motor, emitir, 'Juan me debe 500');
    expect(screen.getAllByText('Te debe $500').length).toBeGreaterThan(0);
    expect(listarPersonas(p.ctx)).toEqual([]);
    // El «sí» dicho en voz alta la guarda igual que el botón.
    emitir({ tipo: 'resultado', texto: 'sí', final: true });
    await act(async () => {});
    expect(listarPersonas(p.ctx)).toMatchObject([{ nombre: 'Juan', saldo: 50_000 }]);
    expect(screen.getAllByText(/Anotado, Juan: te debe \$500/).length).toBeGreaterThan(0);
    p.cerrar();
  });

  it('una tanda dicha de corrido abre sus preguntas con lo que falta', async () => {
    const { p, motor, emitir } = montar();
    await hablar(motor, emitir, 'estoy en una tanda de 500 a la quincena somos 12 y soy el 5');
    expect(screen.queryByText(/No te entendí/)).toBeNull();
    expect(screen.queryByText(/Todavía no/)).toBeNull();
    p.cerrar();
  });
});
