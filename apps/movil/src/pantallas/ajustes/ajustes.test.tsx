import { ErrorDominio } from '@cartera/core';
import { router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Appearance, Linking, Platform, Text } from 'react-native';
import Raiz from '../../../app/_layout';
import Ajustes from '../../../app/ajustes';
import AjustesSeccion from '../../../app/ajustes/[seccion]';
import Tu from '../../../app/(tabs)/tu';
import Ayuda from '../../../app/ayuda';
import AvisoPrivacidad from '../../../app/aviso-privacidad';
import Inicio from '../../../app/index';
import OnboardingLayout from '../../../app/onboarding/_layout';
import Bienvenida from '../../../app/onboarding/index';
import {
  aceptarConsentimiento,
  agregarEfectivo,
  completarOnboarding,
  fijarApariencia,
  fijarBloqueo,
  obtenerApariencia,
  obtenerBloqueo,
  obtenerPreferenciasAvisos,
  type Contexto,
} from '../../servicios';
import { abrirSesion, borrarTodoApp } from '../../servicios/sesion';
import { notificacionesEnMemoria } from '../avisos/notificaciones';
import { crearSesionPrueba } from '../onboarding/__pruebas__/sesion';
import { ETIQUETA_ATRAS } from '../../ui/navegacion';
import { TEXTO_NO_ASESORIA } from '../privacidad/legales';
import { auditar } from '../__pruebas__/accesibilidad';
import { PISTA_CAMBIAR_APARIENCIA } from './apariencia-textos';
import {
  confirmacionBloqueoActivo,
  etiquetaAccesibilidadVersion,
  MENSAJE_BLOQUEO_NO_VERIFICADO,
  mensajeBloqueoApagadoSinSeguridad,
  mensajeBloqueoSinSeguridad,
  PISTA_AYUDA,
} from './textos';

/**
 * La raíz real (`app/_layout.tsx`) con la apertura nativa sustituida: cada `abrirSesion` entrega una base nueva
 * en memoria (como tras "Borrar todo") y `borrarTodoApp` solo se registra.
 */
const mockAbiertas: { ctx: Contexto; cerrar: () => void }[] = [];
function mockAbrir() {
  const p = crearSesionPrueba('2026-10-11');
  mockAbiertas.push({ ctx: p.ctx, cerrar: p.cerrar });
  return { ctx: p.ctx, base: { db: p.ctx.db, cerrar: p.cerrar } };
}
let mockPreparar: ((ctx: Contexto) => void) | null = null;
jest.mock('../../servicios/sesion', () => ({
  abrirSesion: jest.fn(() => {
    const s = mockAbrir();
    mockPreparar?.(s.ctx);
    mockPreparar = null;
    return s;
  }),
  borrarTodoApp: jest.fn(async () => {}),
}));
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => {}),
  allowScreenCaptureAsync: jest.fn(async () => {}),
}));
// Biometría del teléfono: con código y desbloqueo con éxito por omisión; cada prueba la cambia.
const mockAutenticacion = { nivel: 2, resultado: { success: true } as { success: boolean; error?: string } };
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => mockAutenticacion.nivel),
  authenticateAsync: jest.fn(async () => mockAutenticacion.resultado),
}));
// El SDK de Sentry deja temporizadores vivos en jest; sin DSN `iniciarSentry` no hace nada de todos modos.
jest.mock('../../observabilidad', () => ({ iniciarSentry: jest.fn() }));
jest.mock('../../respaldo/expo', () => {
  const { crearRespaldoPrueba } = jest.requireActual('../respaldo/__pruebas__/respaldo');
  const r = crearRespaldoPrueba();
  return { dependenciasRespaldoExpo: r.deps, archivosRespaldoExpo: r.archivos };
});

// Avisos locales en memoria en lugar de `expo-notifications` (los toques se simulan con `tocar`/`abrirDesde`).
let mockNotificaciones: ReturnType<typeof notificacionesEnMemoria> | null = null;
jest.mock('../avisos/expo', () => ({ crearNotificacionesExpo: () => mockNotificaciones }));

function Detalle({ testID }: { testID: string }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text testID={testID}>{String(id)}</Text>;
}

const RUTAS = {
  _layout: Raiz,
  index: Inicio,
  ajustes: Ajustes,
  'ajustes/[seccion]': AjustesSeccion,
  ayuda: Ayuda,
  'aviso-privacidad': AvisoPrivacidad,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': Bienvenida,
  '(tabs)/hoy': () => <Text testID="pestana-hoy">Hoy</Text>,
  '(tabs)/tu': Tu,
  'persona/[id]': () => <Detalle testID="detalle-persona" />,
  'tandas/[id]': () => <Detalle testID="detalle-tanda" />,
  'tarjetas/[id]': () => <Detalle testID="detalle-tarjeta" />,
  respaldo: () => <Text testID="pantalla-respaldo">Respaldo</Text>,
};

function conDatos(ctx: Contexto) {
  aceptarConsentimiento(ctx, { datosFinancieros: true });
  agregarEfectivo(ctx, 50_000);
  completarOnboarding(ctx);
}

function ctxInicial(): Contexto {
  const primera = mockAbiertas[0];
  if (!primera) throw new Error('no se abrió ninguna sesión');
  return primera.ctx;
}

afterEach(() => {
  for (const s of mockAbiertas.splice(0)) s.cerrar();
  mockNotificaciones = null;
  mockAutenticacion.nivel = 2;
  mockAutenticacion.resultado = { success: true };
  jest.clearAllMocks();
});

describe('raíz', () => {
  it('con onboarding completo entra a Hoy', () => {
    mockPreparar = conDatos;
    const r = renderRouter(RUTAS, { initialUrl: '/' });
    expect(r.getPathname()).toBe('/hoy');
  });

  it('si la base no abre, muestra un error amable y deja reintentar', () => {
    jest.mocked(abrirSesion).mockImplementationOnce(() => {
      throw new Error('no abre');
    });
    renderRouter(RUTAS, { initialUrl: '/' });
    expect(screen.getByText('No pude abrir tus datos')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Intentar de nuevo'));
    expect(screen.getByTestId('onb-bienvenida')).toBeTruthy();
  });

  it('en un teléfono nuevo sin la llave explica qué pasa y deja empezar, solo tras confirmar', async () => {
    jest.mocked(abrirSesion).mockImplementationOnce(() => {
      throw new ErrorDominio('llave_perdida', 'sin llave');
    });
    renderRouter(RUTAS, { initialUrl: '/' });
    expect(screen.getByText('Tus datos no se abren en este teléfono')).toBeTruthy();
    fireEvent.press(screen.getByTestId('sin-llave-empezar'));
    fireEvent.press(screen.getByLabelText('Todavía no'));
    expect(borrarTodoApp).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('sin-llave-empezar'));
    fireEvent.press(screen.getByTestId('sin-llave-confirmar'));
    await waitFor(() => expect(screen.getByTestId('onb-bienvenida')).toBeTruthy());
    expect(borrarTodoApp).toHaveBeenCalledTimes(1);
  });
});

describe('ajustes', () => {
  beforeEach(() => {
    mockPreparar = conDatos;
  });

  it('bloqueo y ocultar en multitarea se guardan; el bloqueo solo tras un desbloqueo con éxito', async () => {
    renderRouter(RUTAS, { initialUrl: '/ajustes/bloqueo' });
    const ctx = ctxInicial();
    fireEvent.press(screen.getByTestId('ajustes-multitarea'));
    expect(obtenerBloqueo(ctx)).toMatchObject({ activo: false, ocultarEnMultitarea: true });
    expect(screen.getByTestId('ajustes-multitarea')).toHaveProp('accessibilityState', {
      checked: true,
      disabled: false,
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('ajustes-bloqueo'));
    });
    expect(obtenerBloqueo(ctx).activo).toBe(true);
    expect(screen.getByTestId('ajustes-bloqueo-mensaje')).toHaveTextContent(
      confirmacionBloqueoActivo('android'),
    );
  });

  it('en un teléfono sin código el bloqueo no se enciende y se explica cómo ponerlo (con «Abrir Ajustes»)', async () => {
    mockAutenticacion.nivel = 0;
    renderRouter(RUTAS, { initialUrl: '/ajustes/bloqueo' });
    const ctx = ctxInicial();
    await act(async () => {
      fireEvent.press(screen.getByTestId('ajustes-bloqueo'));
    });
    expect(obtenerBloqueo(ctx).activo).toBe(false);
    expect(screen.getByTestId('ajustes-bloqueo-mensaje')).toHaveTextContent(
      mensajeBloqueoSinSeguridad('android'),
    );
    const abrir = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    fireEvent.press(screen.getByTestId('ajustes-bloqueo-abrir-ajustes'));
    expect(abrir).toHaveBeenCalled();
  });

  it('si el desbloqueo se cancela, el bloqueo sigue apagado', async () => {
    mockAutenticacion.resultado = { success: false, error: 'user_cancel' };
    renderRouter(RUTAS, { initialUrl: '/ajustes/bloqueo' });
    const ctx = ctxInicial();
    await act(async () => {
      fireEvent.press(screen.getByTestId('ajustes-bloqueo'));
    });
    expect(obtenerBloqueo(ctx).activo).toBe(false);
    expect(screen.getByTestId('ajustes-bloqueo-mensaje')).toHaveTextContent(MENSAJE_BLOQUEO_NO_VERIFICADO);
  });

  it('con el bloqueo encendido y el teléfono ya sin código, Ajustes lo apaga y lo explica', async () => {
    mockPreparar = (ctx) => {
      conDatos(ctx);
      fijarBloqueo(ctx, { activo: true });
    };
    mockAutenticacion.nivel = 0;
    renderRouter(RUTAS, { initialUrl: '/ajustes/bloqueo' });
    const ctx = ctxInicial();
    await waitFor(() => expect(obtenerBloqueo(ctx).activo).toBe(false));
    expect(screen.getByTestId('ajustes-bloqueo-mensaje')).toHaveTextContent(
      mensajeBloqueoApagadoSinSeguridad('android'),
    );
  });

  it('sin pantalla anterior, la barra nativa ofrece «Atrás» y lleva a Hoy (`PLAN-UX` 1.10 y 3.3)', () => {
    const r = renderRouter(RUTAS, { initialUrl: '/ajustes' });
    expect(screen.getByTestId('ajustes-titulo')).toBeTruthy();
    // El «Volver» ya no vive en el contenido: lo pone la barra.
    expect(screen.queryByTestId('ajustes-volver')).toBeNull();
    expect(screen.getByTestId('barra-salida')).toHaveProp('accessibilityLabel', ETIQUETA_ATRAS);
    expect(screen.getByTestId('barra-salida')).toHaveProp('accessibilityRole', 'button');
    fireEvent.press(screen.getByTestId('barra-salida'));
    expect(r.getPathname()).toBe('/hoy');
  });

  it('Acerca de: el aviso legal se ve completo y lo oye el lector de pantalla (`08`)', () => {
    renderRouter(RUTAS, { initialUrl: '/ajustes' });
    const aviso = screen.getByTestId('ajustes-no-asesoria');
    expect(aviso).toHaveTextContent(TEXTO_NO_ASESORIA);
    expect(aviso.props.numberOfLines).toBeUndefined();
    // Visible para VoiceOver/TalkBack: no queda escondido dentro de la fila de Términos.
    expect(screen.getByText(TEXTO_NO_ASESORIA, { includeHiddenElements: false })).toBeTruthy();
    expect(screen.getByTestId('ajustes-terminos')).toHaveProp('accessibilityRole', 'button');
  });

  it('en la pestaña Tú no hay «Volver»: la barra de pestañas es la salida (Ola 7 §2)', () => {
    renderRouter(RUTAS, { initialUrl: '/tu' });
    expect(screen.getByTestId('tab-tu')).toBeTruthy();
    expect(screen.getByTestId('ajustes-titulo')).toBeTruthy();
    expect(screen.queryByTestId('ajustes-volver')).toBeNull();
  });

  it('Ajustes pasa la auditoría de accesibilidad y abre la Ayuda (CA-M13-04)', () => {
    const r = renderRouter(RUTAS, { initialUrl: '/ajustes' });
    expect(screen.getByTestId('ajustes-titulo')).toHaveProp('accessibilityRole', 'header');
    expect(screen.queryByTestId('ajustes-volver')).toBeNull();
    expect(screen.getByTestId('ajustes-abrir-ayuda')).toHaveProp('accessibilityHint', PISTA_AYUDA);
    expect(screen.getByTestId('ajustes-version')).toHaveProp(
      'accessibilityLabel',
      etiquetaAccesibilidadVersion('—'),
    );
    expect(
      screen.getByText('Finanvoz —', { includeHiddenElements: true }).props.accessibilityElementsHidden,
    ).toBe(true);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    fireEvent.press(screen.getByTestId('ajustes-abrir-ayuda'));
    expect(r.getPathname()).toBe('/ayuda');
    expect(screen.getByText('¿Cómo calculas mi «hoy puedes»?')).toBeTruthy();
    expect(screen.getByTestId('ayuda-escribir')).toBeTruthy();
    // Barra nativa (`PLAN-UX` 3.3): con historial regresa el chevron nativo; ni «Volver» en el contenido ni salida.
    expect(screen.queryByTestId('ayuda-volver')).toBeNull();
    // Solo la salida de Ajustes (abierta sin historial, sigue montada debajo); esta pantalla no trae otra.
    expect(screen.queryAllByTestId('barra-salida')).toHaveLength(1);
    act(() => router.back());
    expect(r.getPathname()).toBe('/ajustes');
  });

  it('los avisos de tanda, compromiso sin cubrir e ingreso que no llegó se apagan desde Ajustes › Avisos', () => {
    renderRouter(RUTAS, { initialUrl: '/ajustes/avisos' });
    const ctx = ctxInicial();
    expect(obtenerPreferenciasAvisos(ctx)).toMatchObject({ tanda: true, compromiso: true, ingreso: true });
    fireEvent.press(screen.getByTestId('ajustes-aviso-tanda'));
    fireEvent.press(screen.getByTestId('ajustes-aviso-compromiso'));
    fireEvent.press(screen.getByTestId('ajustes-aviso-ingreso'));
    expect(obtenerPreferenciasAvisos(ctx)).toMatchObject({ tanda: false, compromiso: false, ingreso: false });
  });

  it('si el teléfono no deja mandar avisos, el renglón lo dice en lugar de contarlos como encendidos', async () => {
    mockNotificaciones = notificacionesEnMemoria('denegado');
    renderRouter(RUTAS, { initialUrl: '/ajustes' });
    await waitFor(() =>
      expect(screen.getByTestId('ajustes-abrir-avisos')).toHaveTextContent(/Apagados en tu teléfono/),
    );
  });

  it('cada parte larga es un renglón que dice cómo está y abre su pantalla; atrás regresa a Ajustes', () => {
    const r = renderRouter(RUTAS, { initialUrl: '/ajustes' });
    expect(screen.getByTestId('ajustes-abrir-bloqueo')).toHaveTextContent(/Bloqueo.*Apagado/);
    expect(screen.getByTestId('ajustes-abrir-avisos')).toHaveTextContent(/avisos encendidos/);
    for (const clave of ['voz', 'avisos', 'captura', 'widget', 'bloqueo']) {
      fireEvent.press(screen.getByTestId(`ajustes-abrir-${clave}`));
      expect(r.getPathname()).toBe(`/ajustes/${clave}`);
      expect(screen.getByTestId(`ajustes-pantalla-${clave}`)).toBeTruthy();
      expect(screen.getByTestId('ajustes-seccion-frase')).toBeTruthy();
      expect(auditar(screen.toJSON() as never)).toEqual([]);
      act(() => router.back());
      expect(r.getPathname()).toBe('/ajustes');
    }
  });

  it('una parte que no existe, o que no es de este teléfono, regresa a Ajustes', () => {
    const r = renderRouter(RUTAS, { initialUrl: '/ajustes/otra-cosa' });
    expect(r.getPathname()).toBe('/ajustes');
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    act(() => router.push('/ajustes/captura'));
    expect(r.getPathname()).toBe('/ajustes');
    expect(screen.queryAllByTestId('ajustes-pantalla-captura')).toHaveLength(0);
    os.restore();
  });

  // Exportar y borrar todo viven en el centro de privacidad (`pantallas/privacidad/privacidad.test.tsx`).
});

describe('apariencia (02 §16: claro por omisión, oscuro solo si se elige)', () => {
  let esquemaNativo: jest.SpyInstance;
  beforeEach(() => {
    mockPreparar = conDatos;
    esquemaNativo = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  });
  afterEach(() => {
    esquemaNativo.mockRestore();
  });

  it('la fila dice «Claro» por omisión y la raíz fija el claro sin mirar el tema del teléfono', () => {
    renderRouter(RUTAS, { initialUrl: '/ajustes' });
    expect(esquemaNativo).toHaveBeenLastCalledWith('light');
    expect(screen.getByTestId('ajustes-apariencia-valor')).toHaveTextContent('Claro');
    const fila = screen.getByTestId('ajustes-cambiar-apariencia');
    // Título, valor actual y acción para VoiceOver y TalkBack.
    expect(fila).toHaveProp('accessibilityLabel', 'Apariencia. Claro. Cambiar la apariencia');
    expect(fila).toHaveProp('accessibilityHint', PISTA_CAMBIAR_APARIENCIA);
    expect(fila).toHaveProp('accessibilityRole', 'button');
  });

  it('elegir «Oscuro» lo guarda y lo aplica al momento; «Como el teléfono» sigue al sistema', () => {
    renderRouter(RUTAS, { initialUrl: '/ajustes' });
    const ctx = ctxInicial();
    fireEvent.press(screen.getByTestId('ajustes-cambiar-apariencia'));
    expect(screen.getByTestId('ajustes-apariencia-claro')).toHaveProp('accessibilityState', {
      selected: true,
      disabled: false,
    });
    expect(screen.getByTestId('ajustes-apariencia-sistema')).toHaveProp(
      'accessibilityLabel',
      'Como el teléfono',
    );

    fireEvent.press(screen.getByTestId('ajustes-apariencia-oscuro'));
    expect(obtenerApariencia(ctx)).toBe('oscuro');
    expect(esquemaNativo).toHaveBeenLastCalledWith('dark');
    expect(screen.getByTestId('ajustes-apariencia-oscuro')).toHaveProp('accessibilityState', {
      selected: true,
      disabled: false,
    });

    fireEvent.press(screen.getByTestId('ajustes-apariencia-sistema'));
    expect(obtenerApariencia(ctx)).toBe('sistema');
    expect(esquemaNativo).toHaveBeenLastCalledWith('unspecified');

    fireEvent.press(screen.getByTestId('ajustes-apariencia-cerrar'));
    expect(screen.getByTestId('ajustes-apariencia-valor')).toHaveTextContent('Como el teléfono');
    expect(screen.getByTestId('ajustes-cambiar-apariencia')).toHaveProp(
      'accessibilityLabel',
      'Apariencia. Como el teléfono. Cambiar la apariencia',
    );
  });

  it('al abrir la app aplica lo guardado (oscuro)', () => {
    mockPreparar = (ctx) => {
      conDatos(ctx);
      fijarApariencia(ctx, 'oscuro');
    };
    renderRouter(RUTAS, { initialUrl: '/ajustes' });
    expect(esquemaNativo).toHaveBeenLastCalledWith('dark');
    expect(screen.getByTestId('ajustes-apariencia-valor')).toHaveTextContent('Oscuro');
  });
});

describe('tocar un aviso (pendiente 33)', () => {
  it('con la app abierta o en segundo plano abre la pantalla del aviso', async () => {
    mockPreparar = conDatos;
    const n = notificacionesEnMemoria();
    mockNotificaciones = n;
    const r = renderRouter(RUTAS, { initialUrl: '/' });
    expect(r.getPathname()).toBe('/hoy');

    act(() => n.tocar('cobro:contraparte:per-1'));
    await waitFor(() => expect(screen.getByTestId('detalle-persona')).toHaveTextContent('contraparte:per-1'));

    act(() => n.tocar('tarjeta:limite:tc-1:2026-11-09', '/tarjetas/tc-1'));
    await waitFor(() => expect(r.getPathname()).toBe('/tarjetas/tc-1'));

    act(() => n.tocar('respaldo:2026-10-25'));
    await waitFor(() => expect(r.getPathname()).toBe('/respaldo'));

    // Riesgo, compromisos, ingresos y avisos desconocidos llevan a Hoy.
    act(() => n.tocar('riesgo:2026-10-30'));
    await waitFor(() => expect(r.getPathname()).toBe('/hoy'));
  });

  it('al abrir la app en frío desde el aviso, espera a que la raíz decida y abre su pantalla', async () => {
    mockPreparar = conDatos;
    const n = notificacionesEnMemoria();
    n.abrirDesde('tanda:tan-1:2026-10-16');
    mockNotificaciones = n;
    const r = renderRouter(RUTAS, { initialUrl: '/' });
    await waitFor(() => expect(r.getPathname()).toBe('/tandas/tan-1'));
    expect(screen.getByTestId('detalle-tanda')).toHaveTextContent('tan-1');
    // El mismo toque no se vuelve a atender.
    expect(await n.respuestas.ultima()).toBeNull();
  });

  it('sin onboarding completo no se salta la bienvenida', async () => {
    const n = notificacionesEnMemoria();
    n.abrirDesde('cobro:per-1');
    mockNotificaciones = n;
    const r = renderRouter(RUTAS, { initialUrl: '/' });
    await waitFor(() => expect(screen.getByTestId('onb-bienvenida')).toBeTruthy());
    await act(async () => {});
    expect(r.getPathname()).toBe('/onboarding');
  });
});
