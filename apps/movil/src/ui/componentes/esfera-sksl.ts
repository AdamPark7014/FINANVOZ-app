/**
 * Sombreado de la Esfera (rediseño del 28-12-2026) en SkSL: aro de latón, pista de días, esmalte verde grabado a máquina
 * con un índice por día, filete, centro hundido y el zafiro que marca el día elegido. Vive aparte del componente para
 * poder compilarlo fuera del teléfono. Respeta los límites de un efecto de Skia: los arreglos solo se leen con el
 * contador de un ciclo.
 *
 * `centro` y `radio` van en puntos de la pantalla; `luz` es la dirección de la luz con «y» hacia arriba; `alturas`, de 0 a
 * 1.12; `paso`, los grados entre dos días; `angulo`, el del zafiro en radianes.
 */
export const MAX_INDICES = 31;
/** El aro se reparte de −138° a 138°; abajo queda libre para la ventana de la fecha. */
export const GRADOS_ARO = 276;

export const SKSL_ESFERA = `
uniform float2 lienzo;
uniform float2 centro;
uniform float2 luz;
uniform float radio;
uniform float densidad;
uniform float cuantos;
uniform float paso;
uniform float angulo;
uniform float elegido;
uniform float hoy;
uniform float entrada;
uniform float alturas[${MAX_INDICES}];

const float3 ORO = float3(0.93, 0.74, 0.43);

float cubre(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
float cercano(float x) { return floor(x + 0.5); }

float entorno(float3 r) {
  float a = pow(max(dot(r, normalize(float3(luz * 0.9, 0.55))), 0.0), 5.0);
  float b = pow(max(dot(r, normalize(float3(-luz * 0.8, 0.5))), 0.0), 9.0);
  return 0.10 + 1.25 * a + 0.55 * b + 0.22 * smoothstep(-0.2, 0.9, r.y);
}
float grabado(float2 p) {
  float r = length(p);
  float t = atan(p.x, p.y);
  return (sin(t * 90.0 + r * 96.0) + sin(t * 90.0 - r * 96.0)) * 0.62;
}
float3 metal(float3 n, float3 tinte) {
  float e = entorno(reflect(float3(0.0, 0.0, -1.0), n));
  return tinte * e + float3(1.0, 0.95, 0.85) * pow(e * 0.62, 4.0) * 0.5;
}
float grados(float i) { return radians(-138.0 + i * paso); }

half4 main(float2 q0) {
  float px = 1.0 / (radio * densidad);
  float2 p = float2(q0.x - centro.x, centro.y - q0.y) / radio;
  float alto = (lienzo.y - q0.y) / lienzo.y;
  float r = length(p);
  float t = atan(p.x, p.y);
  float2 rd = p / max(r, 0.0001);

  float3 c = mix(float3(0.043, 0.071, 0.063), float3(0.075, 0.180, 0.145), exp(-dot(p - luz * 0.35, p - luz * 0.35) * 0.75));
  c = mix(float3(0.043, 0.071, 0.063), c, smoothstep(0.0, 0.35, alto));
  c *= 1.0 - 0.72 * (1.0 - smoothstep(0.96, 1.30, length(p - float2(0.0, -0.09))));

  if (r < 1.01) {
    float tl = atan(luz.x, luz.y);
    float q = (r - 0.962) / 0.038;
    float3 d = metal(normalize(float3(rd * clamp(q, -1.0, 1.0) * 1.1, 0.75)), ORO);
    d *= 1.0 + sin(r * 900.0) * 0.03;

    if (r < 0.926) {
      d = float3(0.024, 0.058, 0.047) + float3(0.05, 0.10, 0.08) * pow(0.5 + 0.5 * cos(2.0 * (t - tl)), 3.0);
      float st = radians(paso) / 4.0;
      float k = (t - grados(0.0)) / st;
      float ki = cercano(k);
      if (ki > -0.5 && ki < (cuantos - 1.0) * 4.0 + 0.5) {
        float grande = mod(ki, 4.0) < 0.5 ? 1.0 : 0.0;
        float m = cubre(abs(k - ki) * st * r - mix(0.0022, 0.0042, grande), px) * cubre(abs(r - 0.897) - mix(0.010, 0.017, grande), px);
        d = mix(d, mix(float3(0.45, 0.62, 0.55), float3(0.92, 0.90, 0.80), grande), m * mix(0.75, 1.0, grande));
      }
    }

    const float S1 = 0.866;
    const float S0 = 0.575;
    if (r < S1) {
      float e = 0.0011;
      float h = grabado(p);
      float3 m = normalize(float3(-float2(grabado(p + float2(e, 0.0)) - h, grabado(p + float2(0.0, e)) - h) * 2.9, 1.0));
      float3 l = normalize(float3(luz * 1.1, 0.85));
      float df = max(dot(m, l), 0.0);
      float sp = pow(max(reflect(-l, m).z, 0.0), 16.0);
      float sol = pow(0.5 + 0.5 * cos(2.0 * (t - tl)), 4.0);
      float cer = exp(-dot(p - luz * 0.62, p - luz * 0.62) * 2.4);
      d = float3(0.010, 0.135, 0.095) * (0.30 + 1.05 * df)
        + float3(0.03, 0.33, 0.23) * df * (sol * 0.55 + cer * 0.75)
        + float3(0.62, 0.86, 0.70) * sp * (0.05 + 0.30 * cer + 0.16 * sol);
      d *= 1.0 - 0.45 * smoothstep(S1 - 0.05, S1, r);
      d *= 0.6 + 0.4 * smoothstep(S0, S0 + 0.05, r);

      float i = clamp(cercano((t - grados(0.0)) / radians(paso)), 0.0, cuantos - 1.0);
      float v = 0.0;
      for (int j = 0; j < ${MAX_INDICES}; j++) {
        if (abs(float(j) - i) < 0.5) { v = alturas[j]; }
      }
      v *= smoothstep(0.0, 1.0, clamp(entrada * 2.2 - i * 1.28 / cuantos, 0.0, 1.0));
      float g = grados(i);
      float2 di = float2(sin(g), cos(g));
      float2 pe = float2(di.y, -di.x);
      float el = exp(-pow(abs(i - elegido) * 1.6, 2.0));
      float ancho = (0.0165 + 0.0065 * el) * clamp(paso / 13.0, 0.72, 1.0);
      float a0 = S0 + 0.045;
      float a1 = a0 + max(0.002, v * 0.205);
      float2 u = float2(dot(p, pe), dot(p, di));
      float2 qv = float2(u.x, u.y - clamp(u.y, a0, a1));
      float2 us = u - float2(dot(-luz, pe), dot(-luz, di)) * 0.020;
      float sombra = length(float2(us.x, us.y - clamp(us.y, a0, a1))) - ancho;
      d *= 1.0 - 0.62 * (1.0 - smoothstep(-0.012, 0.016, sombra));
      float2 nq = qv / ancho;
      float3 bn = normalize(float3((pe * nq.x + di * nq.y) * 1.05, 0.62));
      bool despues = i > hoy + 0.5;
      float3 tn = despues ? float3(0.20, 0.34, 0.29) : (i > hoy - 0.5 ? float3(1.0, 0.80, 0.46) : float3(0.94, 0.98, 0.92));
      float3 bc = metal(bn, tn) * (despues ? 0.9 : 1.3) + tn * (despues ? 0.10 : 0.24 + 0.34 * el);
      d = mix(d, bc, cubre(length(qv) - ancho, px));
    }
    if (r < S0) {
      d = metal(normalize(float3(rd * clamp((r - 0.560) / 0.015, -1.0, 1.0), 0.6)), ORO);
    }
    if (r < 0.545) {
      float az = sin(r * 520.0) * 0.5 + 0.5;
      float sol = pow(0.5 + 0.5 * cos(2.0 * (t - tl)), 5.0);
      d = float3(0.030, 0.066, 0.054) + float3(0.05, 0.115, 0.092) * sol * (0.55 + 0.45 * az) * smoothstep(0.0, 0.5, r);
      d *= 1.0 - 0.55 * (1.0 - smoothstep(-0.02, 0.10, 0.545 - r + dot(rd, -luz) * 0.05));
    }

    float2 z0 = p - float2(sin(angulo), cos(angulo)) * 0.962;
    float zr = length(z0);
    d *= 1.0 - 0.55 * (1.0 - smoothstep(0.036, 0.066, length(z0 + luz * 0.014)));
    if (zr < 0.046) {
      d = mix(d, metal(normalize(float3(z0 / 0.046 * 1.1, 0.6)), ORO), cubre(zr - 0.045, px));
      float2 k = z0 / 0.031;
      float3 zn = normalize(float3(k, sqrt(max(0.0, 1.0 - dot(k, k))) + 0.0001));
      float3 gema = float3(0.02, 0.36, 0.25) * (0.35 + 0.9 * max(0.0, dot(zn, normalize(float3(-luz, 0.5)))))
        + float3(0.75, 1.0, 0.88) * pow(max(0.0, dot(zn, normalize(float3(luz, 1.0)))), 40.0);
      d = mix(d, gema, cubre(zr - 0.031, px));
    }
    c = mix(c, d, cubre(r - 1.0, px));
  }
  c = c / (c * 0.18 + 0.90);
  c = pow(c, float3(0.80));
  c = mix(float3(0.078, 0.129, 0.114), c, smoothstep(0.0, 0.16, alto));
  c += (fract(sin(dot(q0, float2(12.98, 78.2))) * 43758.5) - 0.5) / 255.0;
  return half4(half3(c), 1.0);
}
`;

/** Ángulo del día `i` en grados (0 arriba, positivo hacia la derecha). */
export function gradosDe(i: number, cuantos: number): number {
  return cuantos <= 1 ? 0 : -GRADOS_ARO / 2 + (i * GRADOS_ARO) / (cuantos - 1);
}

/** El día más cercano a un punto medido desde el centro («y» hacia abajo, como en la pantalla). */
export function indiceEnAro(x: number, y: number, cuantos: number): number {
  if (cuantos <= 1) return 0;
  const g = (Math.atan2(x, -y) * 180) / Math.PI;
  const dentro = Math.max(-GRADOS_ARO / 2, Math.min(GRADOS_ARO / 2, g));
  return Math.round(((dentro + GRADOS_ARO / 2) * (cuantos - 1)) / GRADOS_ARO);
}
