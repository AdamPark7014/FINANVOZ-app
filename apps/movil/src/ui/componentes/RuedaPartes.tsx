import { Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { FUENTE } from '../tokens';

export interface ParteRueda {
  readonly clave: string;
  /** Cuánto pesa la parte; la rueda reparte la vuelta entre todas. */
  readonly valor: number;
  readonly color: string;
}

/**
 * Rueda de partes: un aro repartido entre las partes (de mayor a menor, empezando arriba), con una cifra al centro.
 * Decorativa: quien la usa escribe debajo cada nombre con su cifra, así que el color nunca va solo.
 */
export function RuedaPartes({
  partes,
  cifra,
  leyenda,
  riel,
  tinta,
  tintaSecundaria,
  tamano: base = 148,
  testID,
}: {
  partes: readonly ParteRueda[];
  /** «$13,766». */
  cifra: string;
  /** «salieron». */
  leyenda: string;
  riel: string;
  tinta: string;
  tintaSecundaria: string;
  tamano?: number;
  testID?: string;
}) {
  // Con la letra grande la cifra crece: la rueda crece con ella para que no se salga del aro.
  const { fontScale } = useWindowDimensions();
  const tamano = Math.round(base * Math.min(Math.max(fontScale, 1), 1.35));
  const grosor = 14;
  const r = (tamano - grosor) / 2;
  const vuelta = 2 * Math.PI * r;
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0);
  // Hueco entre partes; una parte muy chica conserva un mínimo para que se vea.
  const hueco = partes.length > 1 ? 5 : 0;
  const minimo = grosor * 0.35;
  const arcos = partes
    .filter((p) => p.valor > 0)
    .reduce<{ clave: string; color: string; largo: number; desde: number }[]>((lista, p) => {
      const previo = lista[lista.length - 1];
      const desde = previo ? previo.desde + previo.largo + hueco : 0;
      const largo = Math.max(minimo, (p.valor / (total || 1)) * vuelta - hueco);
      return [...lista, { clave: p.clave, color: p.color, largo, desde }];
    }, []);
  const ultimo = arcos[arcos.length - 1];
  const avance = ultimo ? ultimo.desde + ultimo.largo + hueco : 0;
  // Los mínimos pueden pasarse de la vuelta: se ajusta todo en proporción.
  const escala = avance > vuelta ? vuelta / avance : 1;
  const grande = cifra.length <= 6 ? 26 : cifra.length <= 8 ? 22 : 18;
  return (
    <View
      {...(testID ? { testID } : {})}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: tamano, height: tamano, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={tamano} height={tamano} style={{ position: 'absolute' }}>
        <Circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={riel} strokeWidth={grosor} />
        {arcos.map((a) => (
          <Circle
            key={a.clave}
            cx={tamano / 2}
            cy={tamano / 2}
            r={r}
            fill="none"
            stroke={a.color}
            strokeWidth={grosor}
            strokeLinecap="butt"
            strokeDasharray={`${a.largo * escala} ${vuelta}`}
            strokeDashoffset={-a.desde * escala}
            transform={`rotate(-90 ${tamano / 2} ${tamano / 2})`}
          />
        ))}
      </Svg>
      <Text
        style={{
          fontFamily: FUENTE,
          fontSize: grande,
          lineHeight: Math.round(grande * 1.2),
          fontWeight: '600',
          letterSpacing: -0.6,
          color: tinta,
          fontVariant: ['tabular-nums'],
        }}
      >
        {cifra}
      </Text>
      <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 17, color: tintaSecundaria }}>
        {leyenda}
      </Text>
    </View>
  );
}
