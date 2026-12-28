import type { ColumnasCsv } from '@cartera/core';
import type { Papel } from './textos';

/** De lo que la persona marcó a las columnas del lector; `null` si todavía falta algo. */
export function columnasDe(
  papeles: Readonly<Record<number, Papel>>,
  muestra: readonly (readonly string[])[],
): ColumnasCsv | null {
  const de = (papel: Papel) => {
    const i = Object.keys(papeles).find((k) => papeles[Number(k)] === papel);
    return i === undefined ? null : Number(i);
  };
  const [fecha, descripcion, monto, cargo, abono] = [
    de('fecha'),
    de('descripcion'),
    de('monto'),
    de('cargo'),
    de('abono'),
  ];
  const dos = cargo !== null && abono !== null;
  if (fecha === null || descripcion === null || (!dos && monto === null)) return null;
  // Los movimientos empiezan donde la fecha trae números; antes van los títulos.
  const primera = muestra.findIndex((f) => /\d/.test(f[fecha] ?? ''));
  return {
    desdeFila: Math.max(0, primera),
    fecha,
    descripcion,
    monto: dos ? null : monto,
    cargo: dos ? cargo : null,
    abono: dos ? abono : null,
  };
}
