import { View } from 'react-native';
import { espacio, Icono, Texto, useTema } from '../../ui';
import { AVISO_SIMPLIFICADO, ICONOS_AVISO_SIMPLIFICADO } from './aviso';

/**
 * Los puntos del aviso simplificado, cada uno con su ícono (bienvenida y nuevo consentimiento). El texto no cambia:
 * quien lo usa lo agrupa y lo lee completo en su etiqueta; aquí solo va lo que se ve.
 */
export function PuntosAviso() {
  const { c } = useTema();
  return (
    <View style={{ gap: espacio.m }} importantForAccessibility="no-hide-descendants">
      {AVISO_SIMPLIFICADO.map((punto, i) => (
        <View key={punto} style={{ flexDirection: 'row', gap: espacio.m }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.iconoFondo,
            }}
          >
            <Icono
              nombre={ICONOS_AVISO_SIMPLIFICADO[i] ?? 'documento'}
              color={c.acentoTexto}
              tamano={15}
              grosor={2}
            />
          </View>
          <Texto variante="secundario" accessibilityElementsHidden style={{ flex: 1 }}>
            {punto}
          </Texto>
        </View>
      ))}
    </View>
  );
}
