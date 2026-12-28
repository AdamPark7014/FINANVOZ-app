import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { golpe } from '../haptica';
import { useTema } from '../tema';
import { heroeDia, oro } from '../tokens';

export interface SerieGrafica {
  readonly clave: string;
  /** Índice del primer punto. */
  readonly desde: number;
  readonly puntos: readonly number[];
  /** `hecho`: ya pasó (línea llena). `referencia`: contra qué se compara. `estimado`: lo que viene (punteada). */
  readonly tipo: 'hecho' | 'referencia' | 'estimado';
}

const ALTO = 156;
const REGLA = 18;
const MARGEN = 10;
const REGRESO_MS = 2600;

/** Camino recto por los puntos; `null` si no hay al menos uno. */
export function camino(puntos: readonly (readonly [number, number])[]): string {
  return puntos.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}

/** Dominio vertical con aire arriba; siempre incluye el cero para no exagerar un cambio chico. */
export function dominio(valores: readonly number[]): { min: number; max: number } {
  const max = Math.max(0, ...valores);
  const min = Math.min(0, ...valores);
  const aire = (max - min || 1) * 0.08;
  return { min: min < 0 ? min - aire : 0, max: max + aire };
}

/**
 * La gráfica de las placas (rediseño del 28-12-2026), hermana recta de la Esfera: una regla grabada con un trazo por día,
 * hoy en oro y una perla que se arrastra. Lo que ya pasó va con línea llena y lo estimado, punteado (nunca se
 * confunden). Solo dibuja: recibe las series ya calculadas y avisa qué día se tocó.
 */
export function GraficaPlaca({
  ancho,
  dias,
  indiceHoy,
  series,
  franja,
  elegido,
  alElegir,
  etiqueta,
  pista,
  valorHablado,
  testID,
}: {
  ancho: number;
  dias: number;
  indiceHoy: number;
  series: readonly SerieGrafica[];
  /** Entre qué valores puede quedar cada día. */
  franja?: { readonly alta: readonly number[]; readonly baja: readonly number[] };
  /** `null` = hoy. */
  elegido: number | null;
  alElegir: (indice: number | null) => void;
  etiqueta: string;
  pista: string;
  valorHablado: string;
  testID: string;
}) {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const util = ancho - MARGEN * 2;
  const paso = util / Math.max(1, dias - 1);
  const x = (i: number) => MARGEN + i * paso;
  const { min, max } = useMemo(
    () => dominio([...series.flatMap((s) => s.puntos), ...(franja?.alta ?? []), ...(franja?.baja ?? [])]),
    [series, franja],
  );
  const base = ALTO - REGLA;
  const y = (v: number) => 6 + (1 - (v - min) / (max - min || 1)) * (base - 12);
  const indice = Math.max(0, Math.min(dias - 1, elegido ?? indiceHoy));
  const principal = series.find((s) => s.tipo !== 'referencia');
  const valor = principal?.puntos[indice - principal.desde];

  const regreso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelar = () => {
    if (regreso.current) clearTimeout(regreso.current);
    regreso.current = null;
  };
  useEffect(() => cancelar, []);
  const elegir = (i: number) => {
    if (i === indice) return;
    golpe('eleccion');
    alElegir(i);
  };
  const volver = () => {
    cancelar();
    regreso.current = setTimeout(() => alElegir(null), REGRESO_MS);
  };
  const manejo = useRef({ elegir, volver, cancelar, paso, dias });
  useEffect(() => {
    manejo.current = { elegir, volver, cancelar, paso, dias };
  });
  // Los manejadores del gesto leen el ref al tocar, no al pintar; la regla no distingue el inicializador.
  // eslint-disable-next-line react-hooks/refs
  const [gesto] = useState(() => {
    let x0 = 0;
    const en = (px: number) => {
      const m = manejo.current;
      m.elegir(Math.max(0, Math.min(m.dias - 1, Math.round((px - MARGEN) / m.paso))));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e) => {
        x0 = e.nativeEvent.locationX;
        manejo.current.cancelar();
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 4) en(x0 + g.dx);
      },
      onPanResponderRelease: (_, g) => {
        if (Math.hypot(g.dx, g.dy) < 6) en(x0);
        manejo.current.volver();
      },
      onPanResponderTerminate: () => manejo.current.volver(),
      // Hacia arriba o abajo manda el desplazamiento de la pantalla.
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
    });
  });

  const puntosDe = (s: SerieGrafica) => s.puntos.map((v, i) => [x(s.desde + i), y(v)] as const);
  const area =
    principal && principal.puntos.length > 1
      ? `${camino(puntosDe(principal))} L${x(principal.desde + principal.puntos.length - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(principal.desde).toFixed(1)} ${y(0).toFixed(1)} Z`
      : null;
  const banda =
    franja && franja.alta.length > 1
      ? `${camino(franja.alta.map((v, i) => [x(i), y(v)] as const))} ${camino(
          [...franja.baja].map((v, i) => [x(i), y(v)] as const).reverse(),
        ).replace('M', 'L')} Z`
      : null;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={etiqueta}
      accessibilityHint={pista}
      accessibilityValue={{ text: valorHablado }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        cancelar();
        elegir(Math.max(0, Math.min(dias - 1, indice + (e.nativeEvent.actionName === 'increment' ? 1 : -1))));
      }}
      style={{ width: ancho, height: ALTO }}
      {...gesto.panHandlers}
    >
      <View pointerEvents="none">
        <Svg width={ancho} height={ALTO}>
          <Defs>
            <LinearGradient id="relleno" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#2FA47E" stopOpacity={0.42} />
              <Stop offset="1" stopColor="#2FA47E" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {banda ? <Path d={banda} fill={h.textoSecundario} fillOpacity={0.12} /> : null}
          {area ? <Path d={area} fill="url(#relleno)" /> : null}
          {min < 0 ? (
            <Line x1={MARGEN} x2={ancho - MARGEN} y1={y(0)} y2={y(0)} stroke={h.faltante} strokeWidth={1} />
          ) : null}
          {series.map((s) => (
            <Path
              key={s.clave}
              d={camino(puntosDe(s))}
              fill="none"
              stroke={s.tipo === 'referencia' ? h.textoSecundario : h.entra}
              strokeOpacity={s.tipo === 'referencia' ? 0.6 : 1}
              strokeWidth={s.tipo === 'referencia' ? 1.5 : 2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              {...(s.tipo === 'estimado' ? { strokeDasharray: '1 6' } : {})}
            />
          ))}
          {/* La regla: un trazo por día, más largo cada cinco; hoy, en oro. */}
          <G>
            {Array.from({ length: dias }, (_, i) => {
              const hoy = i === indiceHoy;
              const largo = hoy ? 12 : i % 5 === 0 ? 8 : 5;
              return (
                <Line
                  key={i}
                  x1={x(i)}
                  x2={x(i)}
                  y1={base + 2}
                  y2={base + 2 + largo}
                  stroke={hoy ? oro.sobreOscuro : h.textoSecundario}
                  strokeOpacity={hoy ? 1 : 0.55}
                  strokeWidth={hoy ? 2.5 : 1}
                  strokeLinecap="round"
                />
              );
            })}
          </G>
          {valor !== undefined ? (
            <G>
              <Line
                x1={x(indice)}
                x2={x(indice)}
                y1={y(valor)}
                y2={base}
                stroke={oro.sobreOscuro}
                strokeOpacity={0.7}
                strokeWidth={1}
              />
              <Circle cx={x(indice)} cy={y(valor)} r={8} fill={oro.sombra} />
              <Circle cx={x(indice)} cy={y(valor)} r={7} fill={oro.sobreOscuro} />
              <Circle cx={x(indice)} cy={y(valor)} r={4.5} fill="#0C7555" />
            </G>
          ) : null}
        </Svg>
      </View>
    </View>
  );
}
