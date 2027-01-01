import { useRouter } from 'expo-router';
import { Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CENTRO_ESFERA } from '../../src/pantallas/asistente/HeroeEsfera';
import { PasoOnboarding } from '../../src/pantallas/onboarding/componentes';
import {
  AYUDA_BIENVENIDA,
  BTN_ONB_CONTINUAR,
  BTN_ONB_EMPEZAR,
  cuerpoBienvenida,
  EJEMPLO_FRASE_BIENVENIDA,
  EJEMPLO_RESPUESTA_BIENVENIDA,
  etiquetaEjemploBienvenida,
  PISTA_ONB_CONTINUAR,
  PISTA_ONB_EMPEZAR,
  TITULO_BIENVENIDA,
} from '../../src/pantallas/onboarding/textos';
import { BTN_ONBOARDING_RESTAURAR, PISTA_ONBOARDING_RESTAURAR } from '../../src/pantallas/respaldo';
import { obtenerConsentimiento } from '../../src/servicios';
import { useVista } from '../../src/sesion/ProveedorSesion';
import { Boton, espacio, FUENTE, heroeDia, Icono, margenPantalla, oro, Texto } from '../../src/ui';
import { EsferaVoz } from '../../src/ui/componentes/EsferaVoz';

/**
 * O1 · Bienvenida: la Esfera con una muestra de cómo se usa al centro y la promesa en una frase. Si ya
 * aceptó el aviso (volvió a abrir a medias), sigue en O3. Quien viene de otro teléfono puede restaurar su respaldo
 * (M9).
 */
export default function Bienvenida() {
  const router = useRouter();
  const yaAcepto = useVista((ctx) => obtenerConsentimiento(ctx) !== null);
  return (
    <PasoOnboarding
      testID="onb-bienvenida"
      paso={1}
      titulo={TITULO_BIENVENIDA}
      ayuda={AYUDA_BIENVENIDA}
      encabezado={<EsferaBienvenida />}
      portada
      pie={
        <>
          <Boton
            testID="onb-empezar"
            etiqueta={yaAcepto ? BTN_ONB_CONTINUAR : BTN_ONB_EMPEZAR}
            pista={yaAcepto ? PISTA_ONB_CONTINUAR : PISTA_ONB_EMPEZAR}
            alPresionar={() => router.push(yaAcepto ? '/onboarding/ingreso' : '/onboarding/consentimiento')}
          />
          {/* Teléfono nuevo (`02 §19`): restaurar un respaldo en lugar de empezar de cero. */}
          <Boton
            testID="onb-restaurar"
            variante="texto"
            etiqueta={BTN_ONBOARDING_RESTAURAR}
            pista={PISTA_ONBOARDING_RESTAURAR}
            alPresionar={() => router.push('/restaurar')}
          />
        </>
      }
    >
      <Texto variante="secundario" tono="secundario">
        {cuerpoBienvenida()}
      </Texto>
    </PasoOnboarding>
  );
}

/** La Esfera de Inicio en su primera aparición; al centro, lo que dices y lo que contesta. */
function EsferaBienvenida() {
  const { width, height, fontScale } = useWindowDimensions();
  // Con la letra más grande, la muestra ya no cabe dentro del aro: baja a su propio renglón.
  const grande = fontScale > 1.1;
  const diametro = Math.min(width - margenPantalla * 2, 330, height * (grande ? 0.24 : 0.27));
  const alto = diametro + espacio.xl;
  return (
    <View style={{ marginHorizontal: -margenPantalla, gap: espacio.m, marginBottom: espacio.s }}>
      <View style={{ height: alto, alignItems: 'center', justifyContent: 'center' }}>
        <EsferaVoz
          testID="onb-orbe"
          ancho={width}
          alto={alto}
          centro={{ x: width / 2, y: alto / 2 }}
          radio={diametro / 2}
          suscribirVolumen={null}
        />
        <Fundido borde="arriba" ancho={width} />
        <Fundido borde="abajo" ancho={width} />
        {grande ? null : (
          <Muestra ancho={diametro * CENTRO_ESFERA * 0.86} conIcono={diametro >= CON_ICONO_DESDE} />
        )}
      </View>
      {grande ? (
        <View style={{ alignItems: 'center' }}>
          <Muestra ancho={width - margenPantalla * 2} />
        </View>
      ) : null}
    </View>
  );
}

/** La luz de la Esfera se pierde en el verde de la pantalla, sin que se note dónde acaba su lienzo. */
function Fundido({ borde, ancho }: { borde: 'arriba' | 'abajo'; ancho: number }) {
  const color = heroeDia.oscuro.fondo;
  const deArriba = borde === 'arriba';
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, right: 0, ...(deArriba ? { top: 0 } : { bottom: 0 }) }}
    >
      <Svg width={ancho} height={ALTO_FUNDIDO}>
        <Defs>
          <LinearGradient id={`fundido-${borde}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={deArriba ? 1 : 0} />
            <Stop offset="1" stopColor={color} stopOpacity={deArriba ? 0 : 1} />
          </LinearGradient>
        </Defs>
        <Rect width={ancho} height={ALTO_FUNDIDO} fill={`url(#fundido-${borde})`} />
      </Svg>
    </View>
  );
}

const ALTO_FUNDIDO = 36;
/** Con menos diámetro, el micrófono empuja la respuesta contra el aro. */
const CON_ICONO_DESDE = 270;

function Muestra({ ancho, conIcono = true }: { ancho: number; conIcono?: boolean }) {
  const h = heroeDia.oscuro;
  const letra = { fontFamily: FUENTE, textAlign: 'center' } as const;
  return (
    <View
      testID="onb-ejemplo"
      accessible
      accessibilityRole="text"
      accessibilityLabel={etiquetaEjemploBienvenida()}
      style={{ width: ancho, alignItems: 'center', gap: conIcono ? espacio.s : espacio.xxs }}
    >
      {conIcono ? <Icono nombre="microfono" color={oro.sobreOscuro} tamano={22} grosor={1.8} /> : null}
      <Text
        accessible={false}
        style={{ ...letra, fontSize: conIcono ? 17 : 15, lineHeight: 21, color: h.texto }}
      >
        {EJEMPLO_FRASE_BIENVENIDA}
      </Text>
      <Text accessible={false} style={{ ...letra, fontSize: 15, lineHeight: 20, color: h.entra }}>
        {EJEMPLO_RESPUESTA_BIENVENIDA}
      </Text>
    </View>
  );
}
