import { render } from '@testing-library/react-native';
import { BarraDeEstado } from './navegacion';

const mockEstilos: string[] = [];
jest.mock('expo-status-bar', () => ({
  StatusBar: ({ style }: { style: string }) => {
    mockEstilos.push(style);
    return null;
  },
}));

describe('hora y batería de las pantallas del Stack', () => {
  beforeEach(() => {
    mockEstilos.length = 0;
  });

  it('en claro va oscura en un formulario y clara sobre una placa', () => {
    render(
      <>
        <BarraDeEstado />
        <BarraDeEstado placa />
      </>,
    );
    expect(mockEstilos).toEqual(['dark', 'light']);
  });
});
