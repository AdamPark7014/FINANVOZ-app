import { MAX_INDICES } from './esfera-sksl';

/** Instantes que se ven a cada lado, contando el de arriba. */
const INSTANTES = (MAX_INDICES + 1) / 2;

/** Todavía no se oye nada. */
export const SIN_VOZ: readonly number[] = Array.from({ length: INSTANTES }, () => 0);

/** Agrega el volumen de ahora (0 a 1) al principio y suelta el más viejo. */
export function empujarNivel(historia: readonly number[], nivel: number): readonly number[] {
  const n = Number.isFinite(nivel) ? Math.max(0, Math.min(1, nivel)) : 0;
  return [n, ...historia].slice(0, INSTANTES);
}

/** El alto de cada índice: lo más nuevo arriba al centro y lo anterior bajando igual por los dos lados. */
export function alturasDeVoz(historia: readonly number[]): number[] {
  const mitad = INSTANTES - 1;
  return Array.from({ length: MAX_INDICES }, (_, i) => {
    const hace = Math.abs(i - mitad);
    // Se apaga un poco al alejarse, para que se note qué es lo último.
    return (historia[hace] ?? 0) * (1.12 - (0.5 * hace) / mitad);
  });
}
