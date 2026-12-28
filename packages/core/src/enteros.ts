import { ErrorDominio } from './errores';

/** `a × b ÷ c` exacto (el producto puede pasar de 2^53), con el redondeo pedido. `a, b ≥ 0`, `c > 0`. */
export function multiplicarDividir(
  a: number,
  b: number,
  c: number,
  modo: 'piso' | 'techo' | 'medio' = 'piso',
): number {
  if (![a, b, c].every(Number.isSafeInteger) || a < 0 || b < 0 || c <= 0) {
    throw new ErrorDominio('division_invalida', 'a, b ≥ 0 y c > 0 enteros');
  }
  const p = BigInt(a) * BigInt(b);
  const d = BigInt(c);
  const q = modo === 'piso' ? p / d : modo === 'techo' ? (p + d - 1n) / d : (2n * p + d) / (2n * d);
  return Number(q);
}
