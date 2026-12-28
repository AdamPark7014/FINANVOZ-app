import { act, fireEvent, screen } from '@testing-library/react-native';
import { aBase64 } from '@cartera/respaldo';
import {
  anotacionesDe,
  anotarMovimiento,
  fotosDe,
  listarMovimientos,
  partesDelGasto,
  registrarMovimiento,
} from '../../servicios';
import { auditar } from '../__pruebas__/accesibilidad';
import { renderConSesion } from '../principal/__pruebas__/arnes';
import { conEscenario } from '../principal/__pruebas__/base';
import { PantallaMovimientos } from '../principal/PantallaMovimientos';
import { medidaDeFoto } from './CamaraTicket';
import { CAMARA_BLOQUEADA, ERROR_CAMARA } from './textos';

const mockCamara = {
  permiso: { granted: true, canAskAgain: true },
  tomar: jest.fn(),
};
jest.mock('expo-camera', () => {
  const React = jest.requireActual('react');
  const { Pressable } = jest.requireActual('react-native');
  return {
    useCameraPermissions: () => [
      mockCamara.permiso,
      jest.fn(() => Promise.resolve(mockCamara.permiso)),
      jest.fn(() => Promise.resolve(mockCamara.permiso)),
    ],
    CameraView: React.forwardRef(
      (p: { onCameraReady: () => void; accessibilityLabel: string }, ref: unknown) => {
        React.useImperativeHandle(ref, () => ({
          getAvailablePictureSizesAsync: () => Promise.resolve(['4000x3000', '1600x1200', '640x480']),
          takePictureAsync: mockCamara.tomar,
        }));
        return (
          <Pressable
            testID="camara-falsa"
            accessibilityRole="button"
            accessibilityLabel={p.accessibilityLabel}
            onPress={p.onCameraReady}
          />
        );
      },
    ),
  };
});

const seg = (marca: number, ...d: number[]) => [0xff, marca, 0, d.length + 2, ...d];
const jpeg = (peso = 0) =>
  aBase64(new Uint8Array([0xff, 0xd8, ...seg(0xda, 1), ...new Uint8Array(peso), 5, 0xff, 0xd9]));

const tocar = (id: string) => fireEvent.press(screen.getByTestId(id));
const escribir = (id: string, t: string) => fireEvent.changeText(screen.getByTestId(id), t);

function abrir() {
  const p = conEscenario('e4-01');
  registrarMovimiento(p.ctx, {
    tipo: 'gasto',
    categoria: 'super',
    origenId: p.e.cuentas['bbva'] as string,
    monto: 80_000,
    fecha: p.ctx.reloj.hoy(),
  });
  const vigente = () => listarMovimientos(p.ctx).flatMap((d) => d.movimientos)[0]?.id as string;
  renderConSesion(p.ctx, <PantallaMovimientos alRegistrar={jest.fn()} />);
  tocar(`movimiento-${vigente()}`);
  return { p, vigente };
}

beforeEach(() => {
  mockCamara.permiso = { granted: true, canAskAgain: true };
  mockCamara.tomar.mockReset();
});

describe('nota y etiquetas', () => {
  it('guarda la nota y la etiqueta escrita sin tocar «Agregar»; se ven en el detalle y se deshace', () => {
    const { p, vigente } = abrir();
    tocar('boton-nota');
    escribir('campo-nota', 'Comida del sábado');
    escribir('campo-etiqueta', '#Viaje');
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('nota-guardar');
    expect(anotacionesDe(p.ctx, vigente())).toEqual({ nota: 'Comida del sábado', etiquetas: ['viaje'] });
    expect(screen.getByTestId(`agregado-${vigente()}`)).toHaveTextContent(/Comida del sábado.*#viaje/);
    fireEvent.press(screen.getByText('Deshacer'));
    expect(anotacionesDe(p.ctx, vigente())).toEqual({ nota: null, etiquetas: [] });
    p.cerrar();
  });

  it('quita una etiqueta y conserva la nota', () => {
    const { p, vigente } = abrir();
    act(() => {
      anotarMovimiento(p.ctx, vigente(), { nota: 'x', etiquetas: ['viaje', 'casa'] });
    });
    tocar('boton-nota');
    tocar('etiqueta-quitar-viaje');
    tocar('nota-guardar');
    expect(anotacionesDe(p.ctx, vigente())).toEqual({ nota: 'x', etiquetas: ['casa'] });
    p.cerrar();
  });
});

describe('un gasto en varias categorías', () => {
  it('saca la parte de otra categoría, lo demás se queda y el total no cambia', () => {
    const { p, vigente } = abrir();
    tocar('boton-repartir');
    tocar('repartir-categoria-antojos');
    escribir('repartir-monto', '200');
    tocar('repartir-agregar');
    expect(screen.getByTestId('repartir-partes')).toHaveTextContent(/\$600.*\$200/);
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar('repartir-guardar');
    expect(partesDelGasto(p.ctx, vigente()).map((x) => [x.categoria, x.monto])).toEqual([
      ['super', 60_000],
      ['antojos', 20_000],
    ]);
    expect(screen.getByTestId(`agregado-${vigente()}`)).toHaveTextContent(/\$600.*\$200/);
    fireEvent.press(screen.getByText('Deshacer'));
    expect(partesDelGasto(p.ctx, vigente())).toHaveLength(1);
    p.cerrar();
  });

  it('no deja sacar todo ni guardar con una parte a medias', () => {
    const { p, vigente } = abrir();
    tocar('boton-repartir');
    tocar('repartir-categoria-antojos');
    escribir('repartir-monto', '800');
    tocar('repartir-agregar');
    expect(screen.getByTestId('repartir-error')).toHaveTextContent(/menor que \$800/);
    tocar('repartir-guardar');
    expect(partesDelGasto(p.ctx, vigente())).toHaveLength(1);
    p.cerrar();
  });
});

describe('foto del ticket', () => {
  const tomar = async () => {
    tocar('boton-foto');
    await act(async () => tocar('camara-falsa'));
    await act(async () => tocar('camara-tomar'));
  };

  it('si pesa mucho la toma con más compresión, la guarda y se puede ver y quitar', async () => {
    const { p, vigente } = abrir();
    mockCamara.tomar
      .mockResolvedValueOnce({ uri: 'file:///a.jpg', base64: jpeg(400_000) })
      .mockResolvedValueOnce({ uri: 'file:///b.jpg', base64: jpeg() });
    await tomar();
    expect(mockCamara.tomar.mock.calls.map(([o]) => o.quality)).toEqual([0.5, 0.25]);
    const [foto] = fotosDe(p.ctx, vigente());
    expect(screen.queryByTestId('camara-ticket')).toBeNull();
    expect(auditar(screen.toJSON() as never)).toEqual([]);
    tocar(`foto-${foto?.id}`);
    tocar('foto-quitar');
    expect(fotosDe(p.ctx, vigente())).toEqual([]);
    fireEvent.press(screen.getByText('Deshacer'));
    expect(fotosDe(p.ctx, vigente())).toHaveLength(1);
    p.cerrar();
  });

  it('si la cámara falla lo dice y no guarda nada', async () => {
    const { p, vigente } = abrir();
    mockCamara.tomar.mockRejectedValue(new Error('x'));
    await tomar();
    expect(screen.getByTestId('camara-error')).toHaveTextContent(ERROR_CAMARA);
    expect(fotosDe(p.ctx, vigente())).toEqual([]);
    p.cerrar();
  });

  it('con la cámara negada manda a Ajustes', () => {
    mockCamara.permiso = { granted: false, canAskAgain: false };
    const { p } = abrir();
    tocar('boton-foto');
    expect(screen.getByText(CAMARA_BLOQUEADA)).toBeTruthy();
    tocar('camara-cancelar');
    expect(screen.queryByTestId('camara-permiso')).toBeNull();
    p.cerrar();
  });

  it('elige la medida más grande que alcanza sin pesar de más', () => {
    expect(medidaDeFoto(['4000x3000', '1600x1200', '640x480'])).toBe('1600x1200');
    expect(medidaDeFoto(['4000x3000'])).toBe('4000x3000');
    expect(medidaDeFoto(['Photo', 'High'])).toBeUndefined();
  });
});
