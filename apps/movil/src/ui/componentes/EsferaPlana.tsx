import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { oro } from '../tokens';
import type { EsferaProps } from './Esfera';
import { gradosDe } from './esfera-sksl';

/** La Esfera sin sombreado: mismo aro, mismos días. Solo se ve si la GPU del teléfono no acepta el efecto. */
export function EsferaPlana({ ancho, alto, centro, radio, alturas, indiceHoy, elegido }: EsferaProps) {
  const en = (i: number, r: number) => {
    const a = (gradosDe(i, alturas.length) * Math.PI) / 180;
    return { x: centro.x + Math.sin(a) * radio * r, y: centro.y - Math.cos(a) * radio * r };
  };
  const z = en(elegido, 0.962);
  return (
    <Svg width={ancho} height={alto}>
      <Rect width={ancho} height={alto} fill="#14211D" />
      <Circle
        cx={centro.x}
        cy={centro.y}
        r={radio * 0.962}
        fill="#0A5A42"
        stroke={oro.linea}
        strokeWidth={radio * 0.07}
      />
      {alturas.map((v, i) => {
        const a = en(i, 0.62);
        const b = en(i, 0.625 + v * 0.205);
        return (
          <Line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={i === indiceHoy ? oro.medio : i > indiceHoy ? '#6E9486' : '#F4F5F0'}
            strokeWidth={i === elegido ? 7 : 5}
            strokeLinecap="round"
          />
        );
      })}
      <Circle
        cx={centro.x}
        cy={centro.y}
        r={radio * 0.56}
        fill="#0F1C18"
        stroke={oro.linea}
        strokeWidth={3}
      />
      <Circle cx={z.x} cy={z.y} r={radio * 0.04} fill="#0C7555" stroke={oro.claro} strokeWidth={2} />
    </Svg>
  );
}
