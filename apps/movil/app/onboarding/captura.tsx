import { useRouter } from 'expo-router';
import { ActivarCaptura, DIVULGACION_CAPTURA } from '../../src/pantallas/captura/ActivarCaptura';
import { PasoOnboarding, pasoVisibleOnb } from '../../src/pantallas/onboarding/componentes';
import { PISTA_CAPTURA_AHORA_NO, TIP_CAPTURA_AHORA_NO } from '../../src/pantallas/onboarding/textos';

/**
 * O6 · Captura automática (`02 §3`): la divulgación destacada de `08 §3.1` antes de abrir el ajuste del sistema.
 * Sin el módulo nativo (Expo Go, iPhone) dice que no está disponible y sigue.
 */
export default function Captura() {
  const router = useRouter();
  return (
    <PasoOnboarding
      testID="onb-captura"
      paso={pasoVisibleOnb(6)}
      titulo={DIVULGACION_CAPTURA.titulo}
      tip={TIP_CAPTURA_AHORA_NO}
    >
      <ActivarCaptura
        testID="onb-captura"
        sinTitulo
        pistaAhoraNo={PISTA_CAPTURA_AHORA_NO}
        alTerminar={() => router.push('/onboarding/colchon')}
      />
    </PasoOnboarding>
  );
}
