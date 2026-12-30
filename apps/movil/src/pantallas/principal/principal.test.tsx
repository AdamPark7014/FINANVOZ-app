import { act, fireEvent, screen, within } from '@testing-library/react-native';
import type { PlainDate, Regla } from '@cartera/core';
import {
  aceptarConsentimiento,
  agregarCuenta,
  agregarPagoFijo,
  agregarTarjetaCredito,
  configurarIngreso,
  etiquetaFecha,
  crearPersona,
  fijarColchon,
  listarMovimientos,
  listarPorInterpretar,
  obtenerHoy,
  registrarCuentaDividida,
  registrarMovimiento,
  registrarPrestamo,
  registrarTexto,
} from '../../servicios';
import { listarCuentas } from '../../servicios/cuentas';
import { etiquetaHablada, formatearCentavos } from '../../ui';
import { cifraEnPalabras } from '../../ui/formato';
import { BTN_TANDAS_CUENTAS } from '../tandas/textos';
import { navegacionPlan } from '../planear/__pruebas__/navegacion';
import { PantallaPlanear } from '../planear/PantallaPlanear';
import { abrirPruebaPantalla, conEscenario, vector } from './__pruebas__/base';
import {
  TEXTO_CUENTAS_COMPROMISOS_VACIO,
  TEXTO_CUENTAS_DEBES_VACIO,
  TEXTO_CUENTAS_TIENES_VACIO,
  etiquetaVacioCuentasCompromisos,
  etiquetaVacioCuentasDebes,
  etiquetaVacioCuentasTienes,
  etiquetaEncabezadoDiaConTotales,
  partesTotalesMes,
  resumenDiaMovimientos,
  etiquetaFiltroMovimientosActivo,
  etiquetaIntroPorRevisar,
  etiquetaVacioMovimientos,
  TEXTO_MOVIMIENTOS_FILTRO_ACTIVO,
  TEXTO_MOVIMIENTOS_FILTRO_VACIO,
  TEXTO_MOVIMIENTOS_VACIO,
  TEXTO_POR_REVISAR,
  MENSAJE_ANULADO_MOVIMIENTO,
  SUBTITULO_SIN_INGRESO,
  TITULO_SIN_INGRESO,
  PISTA_CONFIGURAR_INGRESO_HOY,
  PISTA_ME_ALCANZA_HOY,
  PISTA_OCULTAR_DESGLOSE,
  PISTA_ANULAR_MOVIMIENTO,
  PISTA_CONFIRMAR_ANULAR_MOVIMIENTO,
  PISTA_DESCARTAR_FRASE,
  PISTA_MOSTRAR_DETALLE_MOVIMIENTO,
  PISTA_REGISTRAR_MOVIMIENTO,
  PISTA_VER_DESGLOSE,
  PISTA_VER_QUE_VIENE,
  PISTA_VER_TODOS_MOVIMIENTOS,
  etiquetaConfirmarAnularMovimiento,
  PISTA_AGREGAR_TARJETA_CREDITO,
  PISTA_COBRAR_DESDE_CUENTAS,
  PISTA_CONTAR_EFECTIVO,
  contextoSaldoCompromiso,
  contextoSaldoTarjeta,
  contextoSaldoTienes,
  lineaCambioDia,
  MENSAJE_GUARDADA,
  MENSAJE_SIN_NUBE,
} from './textos';
import { ProveedorPlan } from '../../suscripciones/ProveedorPlan';
import {
  crearMotorFalso,
  navegacionFalsa,
  renderConSesion,
  fraseRegistro,
  oida,
  oidaDesde,
} from './__pruebas__/arnes';
import { MenuAgregar } from '../cuentas/MenuAgregar';
import { PantallaCuentas } from './PantallaCuentas';
import { PantallaHoy } from './PantallaHoy';
import { PantallaMovimientos } from './PantallaMovimientos';
import { PantallaRegistrar } from './PantallaRegistrar';

interface VectorE4 {
  entrada: {
    liquidez: number;
    colchon: number;
    compromisos: { concepto: string; fecha: PlainDate; monto: number }[];
    tarjetas: { modo: 'totalero' | 'plan'; saldo_revolvente: number }[];
    deudas_personas?: { contraparte: string; monto: number }[];
  };
  esperado: { libre: number; reservado: number; hoy_puedes_pesos_mostrados: number };
}
interface VectorE3 {
  hoy: PlainDate;
  regla: Regla;
  esperado: { fin: PlainDate };
}

const textoDe = (testID: string) => {
  const nodo = screen.getByTestId(testID);
  const hijos = nodo.props.children as unknown;
  return Array.isArray(hijos) ? hijos.join('') : String(hijos);
};

/** Hoy, Movimientos y Cuentas a la vez, como al cambiar de pestaña. */
function todas(ctx: Parameters<typeof renderConSesion>[0], motor = crearMotorFalso().motor) {
  return renderConSesion(
    ctx,
    <>
      <PantallaHoy navegacion={navegacionFalsa()} motor={motor} />
      <PantallaMovimientos alRegistrar={jest.fn()} />
      <PantallaCuentas />
    </>,
  );
}

describe('Hoy', () => {
  it('CTAs traen accessibilityHint para TalkBack (`02 §15`)', () => {
    const p = conEscenario('e4-01');
    const nav = { ...navegacionFalsa(), alAbrirMeAlcanza: jest.fn() };
    // En Gratis, "¿Me alcanza?" solo aparece si hay pantalla del plan a la cual llevar.
    renderConSesion(
      p.ctx,
      <ProveedorPlan compras={null} abrirPlan={jest.fn()}>
        <PantallaHoy navegacion={nav} motor={crearMotorFalso().motor} />
      </ProveedorPlan>,
    );
    expect(screen.getByTestId('boton-desglose')).toHaveProp('accessibilityHint', PISTA_VER_DESGLOSE);
    expect(screen.getByTestId('boton-desglose')).toHaveProp('accessibilityState', { expanded: false });
    fireEvent.press(screen.getByTestId('boton-desglose'));
    // Ola 7: «¿Me alcanza?» vive en el desglose que abre la barra del día.
    expect(screen.getByTestId('boton-me-alcanza')).toHaveProp('accessibilityHint', PISTA_ME_ALCANZA_HOY);
    expect(screen.getByTestId('boton-desglose')).toHaveProp('accessibilityHint', PISTA_OCULTAR_DESGLOSE);
    expect(screen.getByTestId('boton-desglose')).toHaveProp('accessibilityState', { expanded: true });
    p.cerrar();
  });

  it('sin tienda (iPhone) no anuncia «¿Me alcanza?» ni el candado de Plus', () => {
    const p = conEscenario('e4-01');
    const nav = { ...navegacionFalsa(), alAbrirMeAlcanza: jest.fn() };
    renderConSesion(p.ctx, <PantallaHoy navegacion={nav} motor={crearMotorFalso().motor} />);
    expect(screen.queryByTestId('boton-me-alcanza')).toBeNull();
    expect(screen.queryByTestId('candado-probabilidad')).toBeNull();
    p.cerrar();
  });

  it('CA-M2-03 · con la semilla e4-01 muestra $214, "$856 hasta el jue 15, que te pagan" y el desglose de E4-01', () => {
    const p = conEscenario('e4-01');
    const v = vector<VectorE4>('E4-01');
    renderConSesion(p.ctx, <PantallaHoy navegacion={navegacionFalsa()} motor={crearMotorFalso().motor} />);

    expect(textoDe('hoy-puedes')).toBe('$214');
    expect(textoDe('hoy-puedes')).toBe(`$${v.esperado.hoy_puedes_pesos_mostrados}`);
    expect(screen.getByTestId('hoy-puedes').props.accessibilityLabel).toBe(
      'Hoy puedes gastar doscientos catorce pesos',
    );
    // Hasta cuándo y con cuánto, en una frase; arriba, el día.
    expect(textoDe('hoy-secundario')).toBe('$856 hasta el jue 15, que te pagan');
    expect(textoDe('hoy-fecha')).toBe('Domingo 11');
    expect(screen.queryByTestId('desglose')).toBeNull();

    // «Cómo lo calculé»: tienes − reservado − colchón = libre, entre los días que faltan.
    fireEvent.press(screen.getByTestId('boton-desglose'));
    expect(textoDe('desglose-liquidez-valor')).toBe(formatearCentavos(v.entrada.liquidez));
    expect(textoDe('desglose-reservado-valor')).toBe(`−${formatearCentavos(v.esperado.reservado)}`);
    expect(textoDe('desglose-colchon-valor')).toBe(`−${formatearCentavos(v.entrada.colchon)}`);
    expect(screen.getByText(`Libre ${formatearCentavos(v.esperado.libre)} entre 4 días`)).toBeTruthy();
    expect(screen.getByText('Libre $856 entre 4 días')).toBeTruthy();
    expect(textoDe('desglose-libre-valor')).toBe('$214 al día');
    expect(screen.getByText('Apartado: Nu ••4410, tanda y internet')).toBeTruthy();
    expect(screen.queryByTestId('tarjeta-accion-0')).toBeNull();
  });

  it('CA-M2-08 · el 15 oct sin depósito muestra "día de pago" con $456; "Sí, ya llegó" recalcula al 30 oct', () => {
    const v4 = vector<VectorE4>('E4-05');
    const v3 = vector<VectorE3>('E3-11');
    const p = abrirPruebaPantalla('2026-10-11');
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: v4.entrada.liquidez });
    const bbva = agregarCuenta(p.ctx, { subtipo: 'debito', nombre: 'BBVA', saldo: 0 });
    for (const t of v4.entrada.tarjetas) {
      agregarTarjetaCredito(p.ctx, {
        nombre: 'Nu',
        diaCorte: 28,
        diaLimitePago: 18,
        limiteCredito: 1_500_000,
        modo: t.modo,
        saldo: t.saldo_revolvente,
      });
    }
    for (const c of v4.entrada.compromisos) {
      agregarPagoFijo(p.ctx, {
        concepto: c.concepto,
        monto: c.monto,
        regla: { tipo: 'unica', fecha: c.fecha },
      });
    }
    fijarColchon(p.ctx, v4.entrada.colchon);
    configurarIngreso(p.ctx, { monto: 650_000, regla: v3.regla, cuentaId: bbva });
    p.reloj.fijar(v3.hoy);

    renderConSesion(p.ctx, <PantallaHoy navegacion={navegacionFalsa()} motor={crearMotorFalso().motor} />);
    expect(textoDe('hoy-puedes')).toBe('$456');
    expect(textoDe('hoy-puedes')).toBe(`$${v4.esperado.hoy_puedes_pesos_mostrados}`);
    expect(screen.getByText('Hoy puedes gastar')).toBeTruthy();
    expect(textoDe('hoy-secundario')).toBe(
      'Hoy es día de pago. Mientras llega tu depósito reparto en 3 días; cuando llegue, recalculo.',
    );
    const tarjeta = screen.getByTestId('tarjeta-accion-0');
    expect(within(tarjeta).getByText('Hoy es día de pago. ¿Ya te llegó tu quincena?')).toBeTruthy();

    fireEvent.press(within(tarjeta).getByText('Sí, ya llegó'));
    const hoy = obtenerHoy(p.ctx);
    expect(textoDe('hoy-secundario')).toBe(
      `${formatearCentavos(hoy.libre, 'pesos')} hasta el vie 30, que te pagan`,
    );
    expect(hoy.finEfectivo).toBe('2026-10-30');
    expect(textoDe('hoy-puedes')).toBe(formatearCentavos(hoy.hoyPuedesCentavos, 'pesos'));
    expect(screen.getByText('Deshacer')).toBeTruthy();
    expect(screen.queryByText('Sí, ya llegó')).toBeNull();
  });

  it('CA-M2-10 · "¿Ya pagaste…?": Todavía no sigue reservado; Ya la pagué registra y cubre', () => {
    const p = conEscenario('e4-01');
    const bbva = p.e.cuentas.bbva as string;
    p.reloj.fijar('2026-10-15');
    todas(p.ctx);
    const inicial = textoDe('hoy-puedes');
    expect(within(screen.getByTestId('tarjeta-accion-0')).getByText('¿Ya pagaste la tanda?')).toBeTruthy();
    expect(within(screen.getByTestId('tarjeta-accion-1')).getByText('¿Ya pagaste el internet?')).toBeTruthy();
    expect(within(screen.getByTestId('tarjeta-accion-1')).getByText('$674, vencía el mié 14')).toBeTruthy();
    for (const b of ['Ya la pagué', 'Todavía no', 'Ya no aplica']) {
      expect(within(screen.getByTestId('tarjeta-accion-0')).getByText(b)).toBeTruthy();
    }

    // Todavía no: se oculta hoy pero sigue reservado.
    fireEvent.press(screen.getByTestId('tarjeta-accion-0-todavia-no'));
    expect(screen.queryByText('¿Ya pagaste la tanda?')).toBeNull();
    expect(screen.getByText('Lo sigo apartando. Te pregunto mañana.')).toBeTruthy();
    expect(textoDe('hoy-puedes')).toBe(inicial);
    expect(obtenerHoy(p.ctx).desglose.compromisos).toBe(50_000 + 67_400);

    // Ya la pagué: el gasto sale de BBVA y el internet ya no se pregunta ni se reserva.
    expect(textoDe(`cuenta-${bbva}-saldo`)).toBe('$3,590');
    fireEvent.press(screen.getByTestId('tarjeta-accion-0-ya-la-pague'));
    expect(screen.getByText('Registré: internet $674')).toBeTruthy();
    expect(textoDe(`cuenta-${bbva}-saldo`)).toBe('$2,916');
    expect(screen.queryByText('¿Ya pagaste el internet?')).toBeNull();
    expect(textoDe('hoy-puedes')).toBe(inicial);
    expect(obtenerHoy(p.ctx).desglose.compromisos).toBe(50_000);

    // Deshacer devuelve el saldo y la pregunta.
    fireEvent.press(screen.getByText('Deshacer'));
    expect(textoDe(`cuenta-${bbva}-saldo`)).toBe('$3,590');
    expect(screen.getByText('¿Ya pagaste el internet?')).toBeTruthy();
  });

  it('CA-M2-10 · "Ya no aplica" omite el compromiso y E4 deja de reservarlo', () => {
    const p = conEscenario('e4-01');
    p.reloj.fijar('2026-10-15');
    todas(p.ctx);
    const antes = obtenerHoy(p.ctx);
    expect(antes.desglose.compromisos).toBeGreaterThanOrEqual(50_000);
    fireEvent.press(screen.getByTestId('tarjeta-accion-0-ya-no-aplica'));
    expect(screen.queryByText('¿Ya pagaste la tanda?')).toBeNull();
    const despues = obtenerHoy(p.ctx);
    expect(despues.desglose.compromisos).toBe(antes.desglose.compromisos - 50_000);
    expect(despues.libre).toBe(antes.libre + 50_000);
    expect(textoDe('hoy-puedes')).toBe(formatearCentavos(despues.hoyPuedesCentavos, 'pesos'));
    expect(screen.queryAllByText('Tanda')).toHaveLength(0);
  });

  it('libre negativo: "Hoy: $0" con lo que falta, sin inflar la cifra', () => {
    const p = conEscenario('e4-01');
    fijarColchon(p.ctx, 200_000);
    renderConSesion(p.ctx, <PantallaHoy navegacion={navegacionFalsa()} motor={crearMotorFalso().motor} />);
    const hoy = obtenerHoy(p.ctx);
    expect(textoDe('hoy-puedes')).toBe('$0');
    expect(textoDe('hoy-secundario')).toBe(
      `Te faltan ${formatearCentavos(hoy.faltante)} para cubrir lo que viene antes del jue 15, toda la deuda de tus tarjetas y tu colchón.`,
    );
    expect(screen.getByTestId('boton-desglose')).toHaveProp('accessibilityHint', PISTA_VER_QUE_VIENE);
  });

  it('sin ingreso configurado pide la frecuencia y lleva a configurarla', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    agregarCuenta(p.ctx, { subtipo: 'efectivo', nombre: 'Cartera', saldo: 300_000 });
    const nav = navegacionFalsa();
    renderConSesion(p.ctx, <PantallaHoy navegacion={nav} motor={crearMotorFalso().motor} />);
    expect(screen.getByTestId('hoy-sin-ingreso')).toBeTruthy();
    expect(screen.getByTestId('hoy-sin-ingreso-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('hoy-sin-ingreso-titulo')).toHaveTextContent(TITULO_SIN_INGRESO);
    expect(screen.getByTestId('hoy-sin-ingreso-subtitulo')).toHaveTextContent(SUBTITULO_SIN_INGRESO);
    expect(screen.getByTestId('boton-configurar-ingreso')).toHaveProp(
      'accessibilityHint',
      PISTA_CONFIGURAR_INGRESO_HOY,
    );
    fireEvent.press(screen.getByTestId('boton-configurar-ingreso'));
    expect(nav.alConfigurarIngreso).toHaveBeenCalled();
  });

  it('CA-M2-12 · el aviso de meses contados dos veces sale una sola vez', () => {
    const p = conEscenario('e4-01');
    agregarTarjetaCredito(p.ctx, {
      nombre: 'Oro',
      diaCorte: 5,
      diaLimitePago: 25,
      limiteCredito: 3_000_000,
      modo: 'totalero',
      saldo: 500_000,
      msiPrevios: [{ mensualidad: 100_000, restantes: 3 }],
      saldoIncluyeMsi: 'no_se',
    });
    const texto =
      'Puede que esté contando dos veces tus meses de la Oro. Compáralo con tu próximo estado de cuenta.';
    const primera = renderConSesion(
      p.ctx,
      <PantallaHoy navegacion={navegacionFalsa()} motor={crearMotorFalso().motor} />,
    );
    const aviso = screen.getByText(texto);
    expect(aviso.props.accessibilityRole).toBe('alert');
    expect(aviso.props.accessibilityLiveRegion).toBe('polite');
    expect(obtenerHoy(p.ctx).avisos).toEqual([]);
    fireEvent.press(screen.getByTestId('boton-aviso-entendido'));
    expect(screen.queryByText(texto)).toBeNull();
    primera.unmount();

    renderConSesion(p.ctx, <PantallaHoy navegacion={navegacionFalsa()} motor={crearMotorFalso().motor} />);
    expect(screen.queryByText(texto)).toBeNull();
  });
});

describe('Registrar', () => {
  it('CA-M2-02 · escribir "coca 25 en efectivo" registra, el efectivo baja $25 y Deshacer lo regresa', async () => {
    const p = conEscenario('e4-01');
    const nav = navegacionFalsa();
    const efectivo = p.e.cuentas.efectivo as string;
    renderConSesion(
      p.ctx,
      <>
        <PantallaHoy navegacion={nav} motor={crearMotorFalso().motor} />
        <PantallaMovimientos alRegistrar={jest.fn()} />
        <PantallaCuentas />
      </>,
    );
    expect(textoDe(`cuenta-${efectivo}-saldo`)).toBe('$640');
    expect(screen.getByTestId('movimientos-vacio')).toHaveTextContent(TEXTO_MOVIMIENTOS_VACIO);

    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'coca 25 en efectivo');
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));

    const aviso = screen.getByTestId('aviso');
    // Causa y efecto (`02 §5`): la segunda línea dice cómo cambió la cifra de Hoy, leída de `obtenerHoy`.
    const despues = formatearCentavos(obtenerHoy(p.ctx).hoyPuedesCentavos, 'pesos');
    expect(despues).not.toBe('$214');
    expect(textoDe('hoy-puedes')).toBe(despues);
    // Ola 7: el registro es un turno del asistente; la segunda línea dice cómo cambió tu día.
    expect(fraseRegistro()).toMatch(oidaDesde('Registré Coca $25 · '));
    expect(fraseRegistro()).toMatch(/ · Cartera\.$/);
    // B+ (D3): «Tu día $214 → …» con su barra; el lector oye la frase.
    expect(within(aviso).getByTestId('aviso-cambio')).toHaveProp(
      'accessibilityLabel',
      etiquetaHablada(lineaCambioDia('$214', despues)),
    );
    expect(within(aviso).getByText('Deshacer')).toBeTruthy();
    expect(textoDe(`cuenta-${efectivo}-saldo`)).toBe('$615');
    const [mov] = listarMovimientos(p.ctx)[0]?.movimientos ?? [];
    expect(textoDe(`monto-${mov?.id}`)).toBe('−$25');

    fireEvent.press(within(aviso).getByRole('button', { name: /^Registré Coca/ }));
    expect(nav.alVerMovimiento).toHaveBeenCalledWith(mov?.id);

    await act(async () => {
      fireEvent.press(within(aviso).getByText('Deshacer'));
    });
    expect(screen.getByTestId('aviso-texto')).toHaveTextContent('Deshice el registro.');
    expect(textoDe(`cuenta-${efectivo}-saldo`)).toBe('$640');
    expect(screen.getByTestId('movimientos-vacio')).toBeTruthy();
  });

  it('CA-M2-02 · también dictado: al soltar se registra con Deshacer', async () => {
    const p = conEscenario('e4-01');
    const efectivo = p.e.cuentas.efectivo as string;
    const { motor, emitir } = crearMotorFalso();
    todas(p.ctx, motor);

    await act(async () => {
      fireEvent(screen.getByTestId('boton-hablar'), 'pressIn');
    });
    expect(motor.iniciar).toHaveBeenCalledWith(expect.objectContaining({ idioma: 'es-MX' }));
    emitir({ tipo: 'resultado', texto: 'coca 25', final: false });
    expect(textoDe('transcripcion-en-vivo')).toBe('coca 25');
    fireEvent(screen.getByTestId('boton-hablar'), 'pressOut');
    emitir({ tipo: 'resultado', texto: 'coca 25 en efectivo', final: true });

    expect(within(screen.getByTestId('aviso')).getByText('Deshacer')).toBeTruthy();
    expect(textoDe(`cuenta-${efectivo}-saldo`)).toBe('$615');
    expect(listarMovimientos(p.ctx)[0]?.movimientos[0]?.origen).toBe('voz');
  });

  it('lo que el nivel 0 no entiende queda por revisar y aparece en Movimientos', async () => {
    const p = conEscenario('e4-01');
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'ayer fui al súper con mi prima y pagó ella');
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    // Ola 7 (criterio 12): sin intérprete en internet no se promete «cuando tengas internet»: «No entendí» con
    // lo oído y reparación en un toque; la frase queda en Por revisar.
    const turno = await screen.findByTestId('no-entendi');
    expect(within(turno).getByTestId('no-entendi-texto')).toHaveTextContent(
      'Oí «ayer fui al súper con mi prima y pagó ella». ¿Cuál de estas es?',
    );
    expect(screen.queryByText(/cuando tengas internet/)).toBeNull();
    expect(MENSAJE_GUARDADA.sin_red).toMatch(/cuando tengas internet/);
    expect(MENSAJE_SIN_NUBE).not.toMatch(/cuando tengas internet/);
    expect(screen.getByText('Tienes 1 frase por revisar.')).toBeTruthy();
  });

  it('con tarjeta ambigua pregunta cuál con chips y después muestra «Entendí»', async () => {
    const p = conEscenario('e4-01');
    const nu = p.e.cuentas.nu as string;
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'tacos 80 con tarjeta');
    await act(async () => {
      fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    });
    // Una pregunta a la vez (02 §1.2): primero la cuenta, con chips.
    expect(screen.getByTestId('pregunta-texto')).toHaveTextContent('¿De qué cuenta salió?');
    expect(screen.queryByTestId('aviso')).toBeNull();
    const chipNu = screen.getByTestId(`pregunta-chip-${nu}`);
    expect(chipNu.props.accessibilityLabel).toBe('Nu ••4410');
    expect(chipNu.props.accessibilityRole).toBe('radio');
    fireEvent.press(chipNu);
    // La respuesta queda como turno y llega «Entendí» con la cuenta elegida.
    expect(screen.getByTestId('entendi-fila-cuenta')).toHaveTextContent(/Nu ••4410/);
    await act(async () => {
      fireEvent.press(screen.getByTestId('entendi-confirmar'));
    });
    expect(screen.queryByTestId('entendi')).toBeNull();
    // Una compra con la tarjeta que pagas completa se aparta: la cifra de Hoy baja y el aviso lo dice.
    const despues = formatearCentavos(obtenerHoy(p.ctx).hoyPuedesCentavos, 'pesos');
    expect(fraseRegistro()).toBe(oida('Registré Tacos $80 · Comida fuera · Nu ••4410.'));
    expect(screen.getByTestId('aviso-cambio')).toHaveProp(
      'accessibilityLabel',
      etiquetaHablada(lineaCambioDia('$214', despues)),
    );
    expect(textoDe(`cuenta-${nu}-saldo`)).toBe('$2,080');
  });

  it('un monto mayor a $5,000 no se guarda hasta confirmarlo', async () => {
    const p = conEscenario('e4-01');
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'renta 6000 en efectivo');
    await act(async () => {
      fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    });
    expect(screen.getByTestId('entendi-efecto')).toHaveTextContent(
      'Es un monto alto. Revísalo antes de guardar.',
    );
    expect(listarMovimientos(p.ctx)).toEqual([]);
    await act(async () => {
      fireEvent.press(screen.getByTestId('entendi-confirmar'));
    });
    expect(screen.queryByTestId('entendi')).toBeNull();
    expect(listarMovimientos(p.ctx)[0]?.movimientos[0]?.monto).toBe(600_000);
  });

  it('el formulario registra un préstamo recibido con persona nueva', () => {
    const p = conEscenario('e4-01');
    const bbva = p.e.cuentas.bbva as string;
    const alCerrar = jest.fn();
    renderConSesion(
      p.ctx,
      <>
        <PantallaRegistrar alCerrar={alCerrar} motor={crearMotorFalso().motor} />
        <PantallaCuentas />
      </>,
    );
    expect(screen.getByTestId('registrar-titulo')).toHaveProp('accessibilityRole', 'header');
    fireEvent.press(screen.getByTestId('tipo-prestamo_recibido'));
    fireEvent.changeText(screen.getByTestId('campo-monto'), '2,000');
    fireEvent.press(screen.getByTestId('boton-guardar-movimiento'));
    expect(screen.getByText('Elige a la persona.')).toBeTruthy();

    fireEvent.changeText(screen.getByTestId('campo-nueva-persona'), 'Mi jefa');
    fireEvent.press(screen.getByTestId('boton-agregar-persona'));
    fireEvent.press(screen.getByTestId(`destino-${bbva}`));
    fireEvent.press(screen.getByTestId('boton-guardar-movimiento'));

    expect(alCerrar).toHaveBeenCalled();
    expect(screen.getByText('Registré: Me prestaron $2,000')).toBeTruthy();
    expect(textoDe(`cuenta-${bbva}-saldo`)).toBe('$5,590');
    expect(within(screen.getByTestId('seccion-debes')).getByText('Mi jefa')).toBeTruthy();
    expect(screen.getByText('Apartar lo que le debo')).toBeTruthy();
  });
});

describe('Cuentas', () => {
  it('sin cuentas muestra el copy vacío en Tienes, Debes y Compromisos', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    renderConSesion(p.ctx, <PantallaCuentas />);
    expect(screen.getByTestId('cuentas-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('seccion-tienes-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('cuentas-tienes-vacio')).toHaveTextContent(TEXTO_CUENTAS_TIENES_VACIO);
    expect(screen.getByTestId('cuentas-tienes-vacio')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByTestId('cuentas-tienes-vacio').props.accessibilityLabel).toBe(
      etiquetaVacioCuentasTienes(),
    );
    expect(screen.getByTestId('cuentas-debes-vacio')).toHaveTextContent(TEXTO_CUENTAS_DEBES_VACIO);
    expect(screen.getByTestId('cuentas-debes-vacio').props.accessibilityLabel).toBe(
      etiquetaVacioCuentasDebes(),
    );
    screen.unmount();
    renderConSesion(p.ctx, <PantallaPlanear {...navegacionPlan()} />);
    expect(screen.getByTestId('cuentas-compromisos-vacio')).toHaveTextContent(
      TEXTO_CUENTAS_COMPROMISOS_VACIO,
    );
    expect(screen.getByTestId('cuentas-compromisos-vacio').props.accessibilityLabel).toBe(
      etiquetaVacioCuentasCompromisos(),
    );
    p.cerrar();
  });

  it('Agregar tarjeta, Contar efectivo y Cobrar traen accessibilityHint (`02 §15`)', () => {
    const p = conEscenario('e4-01');
    const efectivo = p.e.cuentas.efectivo as string;
    renderConSesion(p.ctx, <PantallaCuentas alContarEfectivo={jest.fn()} alAgregarTarjeta={jest.fn()} />);
    expect(screen.getByTestId(`cuenta-${efectivo}-accion`)).toHaveProp(
      'accessibilityHint',
      PISTA_CONTAR_EFECTIVO,
    );
    screen.unmount();
    // «Agregar tarjeta de crédito» vive en el menú «Agregar» del dock (dirección B).
    renderConSesion(p.ctx, <MenuAgregar arriba={0} alCerrar={jest.fn()} alAgregarTarjeta={jest.fn()} />);
    expect(screen.getByTestId('boton-agregar-tarjeta')).toHaveProp(
      'accessibilityHint',
      PISTA_AGREGAR_TARJETA_CREDITO,
    );
    p.cerrar();

    const q = conEscenario('e4-01');
    const caro = crearPersona(q.ctx, { nombre: 'Caro' });
    registrarCuentaDividida(q.ctx, {
      total: 40_000,
      partes: 2,
      personaIds: [caro],
      origenId: q.e.cuentas.nu as string,
      categoria: 'comida_fuera',
      fecha: '2026-10-10',
    });
    renderConSesion(q.ctx, <PantallaCuentas alAbrirPersona={jest.fn()} />);
    expect(screen.getByTestId(`te-debe-${caro}-accion`)).toHaveProp(
      'accessibilityHint',
      PISTA_COBRAR_DESDE_CUENTAS,
    );
    q.cerrar();
  });

  it('CA-M2-09 · con el préstamo de la jefa apartado Hoy sigue en $214; al apagar el interruptor sube', () => {
    const v = vector<VectorE4>('E4-09');
    const deuda = v.entrada.deudas_personas?.find((d) => d.contraparte === 'jefa');
    if (!deuda) throw new Error('E4-09 sin la deuda de la jefa');
    const p = conEscenario('e4-01');
    const jefa = crearPersona(p.ctx, { nombre: 'Mi jefa', alias: ['jefa'] });
    registrarPrestamo(p.ctx, {
      tipo: 'prestamo_recibido',
      personaId: jefa,
      cuentaId: p.e.cuentas.bbva as string,
      monto: deuda.monto,
    });
    todas(p.ctx);
    expect(textoDe('hoy-puedes')).toBe('$214');
    expect(textoDe(`cuenta-${jefa}-saldo`)).toBe(formatearCentavos(deuda.monto));
    const interruptor = screen.getByTestId(`apartar-${jefa}`);
    expect(interruptor.props.accessibilityState).toMatchObject({ checked: true });

    fireEvent.press(interruptor);
    expect(screen.getByTestId(`apartar-${jefa}`).props.accessibilityState).toMatchObject({ checked: false });
    const sinApartar = obtenerHoy(p.ctx);
    expect(sinApartar.libre).toBe(v.esperado.libre + deuda.monto);
    expect(textoDe('hoy-puedes')).toBe(formatearCentavos(sinApartar.hoyPuedesCentavos, 'pesos'));
    expect(sinApartar.hoyPuedesPesos).toBeGreaterThan(214);

    fireEvent.press(screen.getByTestId(`apartar-${jefa}`));
    expect(textoDe('hoy-puedes')).toBe('$214');
  });

  it('cada saldo trae accessibilityLabel con contexto y la cifra en palabras (02 §15)', () => {
    const p = conEscenario('e4-01');
    const vista = listarCuentas(p.ctx);
    const bbvaId = p.e.cuentas.bbva as string;
    const nuId = p.e.cuentas.nu as string;
    const bbva = vista.tienes.find((c) => c.id === bbvaId);
    const nu = vista.debes.find((d) => d.id === nuId);
    if (!bbva) throw new Error('e4-01 sin BBVA en Tienes');
    if (!nu) throw new Error('e4-01 sin Nu en Debes');
    renderConSesion(p.ctx, <PantallaCuentas />);
    expect(screen.getByTestId('seccion-tienes-lista')).toHaveProp('accessibilityRole', 'list');
    expect(screen.getByTestId(`cuenta-${bbvaId}`)).toHaveProp('role', 'listitem');
    expect(screen.getByTestId(`cuenta-${bbvaId}-saldo`).props.accessibilityLabel).toBe(
      `${contextoSaldoTienes(bbva.nombre)} ${cifraEnPalabras(bbva.saldo)}`,
    );
    expect(screen.getByTestId(`cuenta-${nuId}-saldo`).props.accessibilityLabel).toBe(
      `${contextoSaldoTarjeta(nu.nombre, false)} ${cifraEnPalabras(nu.saldo)}`,
    );
    const internet = vista.compromisos.find((c) => c.concepto === 'internet');
    if (!internet) throw new Error('e4-01 sin compromiso internet');
    screen.unmount();
    renderConSesion(p.ctx, <PantallaPlanear {...navegacionPlan()} />);
    expect(screen.getByTestId(`compromiso-${internet.programadoId}-saldo`).props.accessibilityLabel).toBe(
      `${contextoSaldoCompromiso(internet.concepto, etiquetaFecha(internet.fecha))} ${cifraEnPalabras(internet.monto)}`,
    );
    p.cerrar();
  });

  // Dirección B: Ajustes se abre con el círculo de Tú de la navegación de arriba (`NavegacionSuperior`), no desde aquí.
  it('muestra Tienes, Debes con la tarjeta y Compromisos, sin engrane propio', () => {
    const p = conEscenario('e4-01');
    renderConSesion(p.ctx, <PantallaCuentas />);
    expect(textoDe(`cuenta-${p.e.cuentas.nu}-saldo`)).toBe('$2,000');
    expect(screen.queryByTestId('boton-ajustes')).toBeNull();
    screen.unmount();
    // «Lo que viene» vive en Plan desde el rediseño del 28-12-2026.
    renderConSesion(p.ctx, <PantallaPlanear {...navegacionPlan()} />);
    expect(screen.getByText('Internet')).toBeTruthy();
    // B+ (D6): «Lo que viene» es una línea de tiempo con el día en un cuadro («MIÉ» · «14»).
    expect(within(screen.getByTestId('seccion-compromisos-lista')).getByText('MIÉ')).toBeTruthy();
    expect(within(screen.getByTestId('seccion-compromisos-lista')).getAllByText('14').length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByTestId('boton-ajustes')).toBeNull();
  });

  it('CTA Tandas en Plan usa copy centralizado y abre la ruta', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    const alAbrirTandas = jest.fn();
    renderConSesion(p.ctx, <PantallaPlanear {...navegacionPlan({ alAbrirTandas })} />);
    expect(screen.getByTestId('boton-tandas').props.accessibilityLabel).toBe(BTN_TANDAS_CUENTAS);
    expect(screen.getByTestId('seccion-tandas-titulo')).toHaveProp('accessibilityRole', 'header');
    fireEvent.press(screen.getByTestId('boton-tandas'));
    expect(alAbrirTandas).toHaveBeenCalled();
    p.cerrar();
  });
});

describe('Movimientos', () => {
  it('B4 · la frase del mes dice lo que salió y lo que entró, solo lo que hubo', () => {
    const t = { mes: 'octubre', salieron: 412_000, entraron: 1_250_000, hayMovimientos: true };
    expect(partesTotalesMes(t)).toEqual(['En octubre salieron ', '$4,120', ' y entraron ', '$12,500', '.']);
    expect(partesTotalesMes({ ...t, entraron: 0 }).join('')).toBe('En octubre salieron $4,120.');
    expect(partesTotalesMes({ ...t, salieron: 0 }).join('')).toBe('En octubre entraron $12,500.');
    expect(partesTotalesMes({ ...t, hayMovimientos: false }).join('')).toBe(
      'En octubre todavía no hay movimientos.',
    );
  });

  // Dirección B (B4): no hay «Registrar» arriba (se registra con el dock); sin movimientos, el vacío lo ofrece.
  it('sin movimientos, «Registrar tu primer movimiento» trae accessibilityHint (`02 §15`)', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    const alRegistrar = jest.fn();
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={alRegistrar} />);
    expect(screen.queryByTestId('boton-registrar-movimiento')).toBeNull();
    expect(screen.getByTestId('movimientos-titulo')).toHaveTextContent(/todavía no hay movimientos\.$/);
    expect(screen.getByTestId('boton-registrar-primer-movimiento')).toHaveProp(
      'accessibilityHint',
      PISTA_REGISTRAR_MOVIMIENTO,
    );
    fireEvent.press(screen.getByTestId('boton-registrar-primer-movimiento'));
    expect(alRegistrar).toHaveBeenCalled();
    p.cerrar();
  });

  it('cola por revisar: encabezado y pista TalkBack en Descartar', async () => {
    const p = conEscenario('e4-01');
    await registrarTexto(p.ctx, 'unas micheladas de 80 y otra de 25', 'voz');
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} />);
    const [frase] = listarPorInterpretar(p.ctx);
    expect(frase).toBeTruthy();
    // B4: un renglón «1 frase por revisar» con la frase; abrirlo muestra sus botones.
    expect(screen.getByTestId('por-revisar-resumen')).toHaveTextContent(
      /^1 frase por revisar«unas micheladas de 80/,
    );
    expect(screen.queryByTestId(`descartar-${frase?.id}`)).toBeNull();
    fireEvent.press(screen.getByTestId('por-revisar-resumen'));
    expect(screen.getByTestId('por-revisar-resumen')).toHaveProp('accessibilityState', { expanded: true });
    expect(screen.getByTestId('movimientos-por-revisar-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('movimientos-por-revisar-intro')).toHaveTextContent(TEXTO_POR_REVISAR);
    expect(screen.getByTestId('movimientos-por-revisar-intro')).toHaveProp(
      'accessibilityLabel',
      etiquetaIntroPorRevisar(),
    );
    expect(screen.getByTestId(`descartar-${frase?.id}`)).toHaveProp(
      'accessibilityHint',
      PISTA_DESCARTAR_FRASE,
    );
    p.cerrar();
  });

  it('encabezados y filas con etiquetas TalkBack (`02 §15`)', () => {
    const p = conEscenario('e4-01');
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'coca 25 en efectivo');
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    expect(screen.getByTestId('movimientos-titulo')).toHaveProp('accessibilityRole', 'header');
    const dia = listarMovimientos(p.ctx)[0]?.fecha;
    const id = listarMovimientos(p.ctx)[0]?.movimientos[0]?.id as string;
    expect(screen.getByTestId(`movimientos-dia-${dia}`)).toHaveProp('accessibilityRole', 'header');
    const diaVista = listarMovimientos(p.ctx)[0];
    if (!diaVista) throw new Error('Movimientos sin días');
    // «coca 25 en efectivo» es una salida: el día siempre lleva «Salieron».
    expect(diaVista.salieron).toBeGreaterThan(0);
    const resumenDia = resumenDiaMovimientos(
      formatearCentavos(diaVista.salieron),
      diaVista.entraron > 0 ? formatearCentavos(diaVista.entraron) : null,
    );
    expect(resumenDia).not.toBeNull();
    expect(screen.getByTestId(`movimientos-dia-${dia}`)).toHaveProp(
      'accessibilityLabel',
      etiquetaEncabezadoDiaConTotales(diaVista.etiqueta, resumenDia),
    );
    // B4: a la derecha del día, lo que salió («−$25»); el lector oye «Salieron …» en el encabezado.
    expect(screen.getByTestId(`movimientos-dia-total-${dia}`)).toHaveTextContent(
      `−${formatearCentavos(diaVista.salieron)}`,
    );
    expect(screen.getByTestId(`movimientos-dia-${dia}`)).toHaveTextContent(/^Hoy, domingo 11$/);
    expect(screen.getByTestId('movimientos-titulo')).toHaveTextContent(/^En octubre salieron \$25\.$/);
    expect(screen.getByTestId(`movimientos-lista-${dia}`)).toHaveProp('accessibilityRole', 'list');
    expect(screen.getByTestId(`movimiento-fila-${id}`)).toHaveProp('role', 'listitem');
    expect(screen.getByTestId(`movimiento-${id}`)).toHaveProp(
      'accessibilityHint',
      PISTA_MOSTRAR_DETALLE_MOVIMIENTO,
    );
    expect(screen.getByTestId(`movimiento-${id}`).props.accessibilityLabel).toMatch(/veinticinco pesos/);
    p.cerrar();
  });

  it('filtro activo anuncia contexto en TalkBack', () => {
    const p = conEscenario('e4-01');
    renderConSesion(
      p.ctx,
      <PantallaMovimientos
        alRegistrar={jest.fn()}
        filtro={{ cuentaId: p.e.cuentas.bbva as string }}
        alQuitarFiltro={jest.fn()}
      />,
    );
    expect(screen.getByTestId('movimientos-filtro')).toBeTruthy();
    const filtroActivo = screen.getByText(TEXTO_MOVIMIENTOS_FILTRO_ACTIVO);
    expect(filtroActivo.props.accessibilityLabel).toBe(etiquetaFiltroMovimientosActivo());
    expect(filtroActivo).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByTestId('boton-quitar-filtro')).toHaveProp(
      'accessibilityHint',
      PISTA_VER_TODOS_MOVIMIENTOS,
    );
    p.cerrar();
  });

  it('por revisar: Descartar trae accessibilityHint (`02 §15`)', async () => {
    const p = conEscenario('e4-01');
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'ayer fui al súper con mi prima y pagó ella');
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    await screen.findByTestId('no-entendi');
    screen.unmount();
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} />);
    const [frase] = listarPorInterpretar(p.ctx);
    // B4: las frases por revisar se abren desde su renglón.
    fireEvent.press(screen.getByTestId('por-revisar-resumen'));
    expect(screen.getByTestId('movimientos-por-revisar-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId(`descartar-${frase?.id}`)).toHaveProp(
      'accessibilityHint',
      PISTA_DESCARTAR_FRASE,
    );
    p.cerrar();
  });

  it('sin movimientos muestra TEXTO_MOVIMIENTOS_VACIO; filtro vacío muestra TEXTO_MOVIMIENTOS_FILTRO_VACIO', () => {
    const p = abrirPruebaPantalla();
    aceptarConsentimiento(p.ctx, { datosFinancieros: true });
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} />);
    expect(screen.getByTestId('movimientos-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('movimientos-vacio')).toHaveTextContent(TEXTO_MOVIMIENTOS_VACIO);
    expect(screen.getByTestId('movimientos-vacio')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByTestId('movimientos-vacio').props.accessibilityLabel).toBe(
      etiquetaVacioMovimientos(false),
    );
    p.cerrar();

    const p2 = conEscenario('e4-01');
    renderConSesion(
      p2.ctx,
      <PantallaMovimientos alRegistrar={jest.fn()} filtro={{ desde: '2099-01-01', hasta: '2099-01-02' }} />,
    );
    expect(screen.getByTestId('movimientos-vacio')).toHaveTextContent(TEXTO_MOVIMIENTOS_FILTRO_VACIO);
    expect(screen.getByTestId('movimientos-vacio')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByTestId('movimientos-vacio').props.accessibilityLabel).toBe(
      etiquetaVacioMovimientos(true),
    );
    p2.cerrar();
  });

  it('detalleInicial expande el movimiento al montar la pantalla', () => {
    const p = conEscenario('e4-01');
    const efectivo = p.e.cuentas.efectivo as string;
    registrarMovimiento(p.ctx, {
      tipo: 'gasto',
      categoria: 'antojos',
      origenId: efectivo,
      monto: 2_500,
      descripcion: 'coca',
    });
    const id = listarMovimientos(p.ctx)[0]?.movimientos[0]?.id;
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} detalleInicial={id ?? null} />);
    const fechaDia = listarMovimientos(p.ctx)[0]?.fecha;
    expect(screen.getByTestId(`movimientos-dia-${fechaDia}`)).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId(`detalle-${id}`)).toBeTruthy();
  });

  it('tocar un movimiento muestra el detalle y Anular pide confirmación', () => {
    const p = conEscenario('e4-01');
    const efectivo = p.e.cuentas.efectivo as string;
    todas(p.ctx);
    fireEvent.press(screen.getByTestId('boton-escribir'));
    fireEvent.changeText(screen.getByTestId('campo-registrar'), 'coca 25 en efectivo');
    fireEvent.press(screen.getByTestId('boton-enviar-registro'));
    const id = listarMovimientos(p.ctx)[0]?.movimientos[0]?.id as string;

    fireEvent.press(screen.getByTestId(`movimiento-${id}`));
    const detalle = screen.getByTestId(`detalle-${id}`);
    expect(within(detalle).getByLabelText('Salió de: Cartera')).toBeTruthy();
    expect(within(detalle).getByText('Registrado escribiendo · 11 oct')).toBeTruthy();
    expect(within(detalle).getByTestId('boton-anular')).toHaveProp(
      'accessibilityHint',
      PISTA_ANULAR_MOVIMIENTO,
    );
    fireEvent.press(within(detalle).getByTestId('boton-anular'));
    const confirmacion = screen.getByTestId(`texto-confirmar-anular-${id}`);
    expect(confirmacion).toHaveProp('accessibilityRole', 'alert');
    expect(confirmacion).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(confirmacion.props.accessibilityLabel).toBe(etiquetaConfirmarAnularMovimiento());
    expect(screen.getByTestId('boton-confirmar-anular')).toHaveProp(
      'accessibilityHint',
      PISTA_CONFIRMAR_ANULAR_MOVIMIENTO,
    );
    fireEvent.press(screen.getByTestId('boton-confirmar-anular'));
    expect(screen.getByLabelText(MENSAJE_ANULADO_MOVIMIENTO)).toBeTruthy();
    expect(textoDe(`cuenta-${efectivo}-saldo`)).toBe('$640');
    expect(listarMovimientos(p.ctx)).toEqual([]);
  });

  it('detalle: "Ver …" abre la persona del movimiento', () => {
    const p = conEscenario('e4-01');
    const caro = crearPersona(p.ctx, { nombre: 'Caro' });
    const nu = p.e.cuentas.nu as string;
    registrarCuentaDividida(p.ctx, {
      total: 120_000,
      partes: 4,
      personaIds: [caro, caro, caro],
      origenId: nu,
      categoria: 'comida_fuera',
      descripcion: 'la cena',
    });
    const id = listarMovimientos(p.ctx)[0]?.movimientos[0]?.id as string;
    const alAbrirPersona = jest.fn();
    renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} alAbrirPersona={alAbrirPersona} />);
    fireEvent.press(screen.getByTestId(`movimiento-${id}`));
    fireEvent.press(screen.getByTestId(`movimiento-persona-${id}-${caro}`));
    expect(alAbrirPersona).toHaveBeenCalledWith(caro);
    const [mov] = listarMovimientos(p.ctx)[0]?.movimientos ?? [];
    expect(mov?.personas).toEqual([{ id: caro, nombre: 'Caro' }]);
  });
});

describe('resumenDiaMovimientos', () => {
  it('arma salidas, entradas o ambas sin tecnicismos', () => {
    expect(resumenDiaMovimientos('$80.00', null)).toBe('Salieron $80.00');
    expect(resumenDiaMovimientos(null, '$1,200.00')).toBe('Entraron $1,200.00');
    expect(resumenDiaMovimientos('$80.00', '$1,200.00')).toBe('Salieron $80.00 · entraron $1,200.00');
    expect(resumenDiaMovimientos(null, null)).toBeNull();
  });
});
