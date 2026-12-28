import { Pressable, Text, View } from 'react-native';
import type { DiaMovimientos, MovimientoVista } from '../../servicios';
import {
  Cifra,
  cifraEnPalabras,
  espacio,
  etiquetaHablada,
  FUENTE,
  Mosaico,
  OBJETIVO_TACTIL_MIN,
  useTema,
} from '../../ui';
import { etiquetaDiaLista, nombreTipoLibro, PISTA_MOSTRAR_DETALLE_MOVIMIENTO } from '../principal/textos';

/** Los últimos movimientos en Inicio, un renglón cada uno; tocarlo abre su detalle en Análisis. */
export function UltimosMovimientos({
  dias,
  hoy,
  alAbrir,
}: {
  dias: readonly DiaMovimientos[];
  hoy: DiaMovimientos['fecha'];
  alAbrir?: ((transaccionId: string) => void) | undefined;
}) {
  const filas = dias.flatMap((d) =>
    d.movimientos.map((m) => ({ m, cuando: d.fecha === hoy ? 'Hoy' : etiquetaDiaLista(d.fecha, hoy) })),
  );
  return (
    <View testID="ultimos-movimientos" accessibilityRole="list">
      {filas.map(({ m, cuando }) => (
        <Fila key={m.id} m={m} cuando={cuando} alAbrir={alAbrir} />
      ))}
    </View>
  );
}

function Fila({
  m,
  cuando,
  alAbrir,
}: {
  m: MovimientoVista;
  cuando: string;
  alAbrir?: ((transaccionId: string) => void) | undefined;
}) {
  const { c } = useTema();
  const crudo = m.descripcion ?? m.comercio ?? m.categoria ?? nombreTipoLibro(m.tipo);
  const titulo = crudo.charAt(0).toUpperCase() + crudo.slice(1);
  const cuenta = m.sentido === 'entrada' ? m.llegaA[0] : (m.saleDe[0] ?? m.llegaA[0]);
  const apoyo = [cuando, cuenta].filter(Boolean).join(' · ');
  const centavos = m.sentido === 'salida' ? -m.monto : m.monto;
  return (
    <View role="listitem">
      <Pressable
        testID={`ultimo-${m.id}`}
        disabled={!alAbrir}
        onPress={() => alAbrir?.(m.id)}
        accessibilityRole="button"
        accessibilityLabel={etiquetaHablada([titulo, apoyo, cifraEnPalabras(centavos)].join(', '))}
        accessibilityHint={PISTA_MOSTRAR_DETALLE_MOVIMIENTO}
        style={({ pressed }) => ({
          minHeight: OBJETIVO_TACTIL_MIN + espacio.l,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espacio.m,
          paddingVertical: espacio.s,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Mosaico slug={m.categoriaSlug} tamano={42} />
        <View style={{ flex: 1 }}>
          <Text
            style={{ fontFamily: FUENTE, fontSize: 17, lineHeight: 22, fontWeight: '500', color: c.texto }}
          >
            {titulo}
          </Text>
          <Text style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 20, color: c.textoSecundario }}>
            {apoyo}
          </Text>
        </View>
        <Cifra centavos={centavos} />
      </Pressable>
    </View>
  );
}
