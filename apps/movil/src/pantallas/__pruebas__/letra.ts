import { Dimensions } from 'react-native';

/** La letra del teléfono sin agrandar (`fontScale` 1): las pruebas de jest-expo corren con 2, que cambia el acomodo. */
export function conLetraNormal(): void {
  let antes: { window: ReturnType<typeof Dimensions.get>; screen: ReturnType<typeof Dimensions.get> };
  beforeEach(() => {
    antes = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    Dimensions.set({ window: { ...antes.window, fontScale: 1 }, screen: { ...antes.screen, fontScale: 1 } });
  });
  afterEach(() => Dimensions.set(antes));
}
