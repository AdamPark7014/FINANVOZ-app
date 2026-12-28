import type { CuentaDebes, CuentaTienes, TarjetaVista } from '../../servicios';
import { etiquetaAccesibleTarjetaEnLista } from '../tarjetas/textos';
import type { CuentaCarrusel } from './CarruselCuentas';

const NOMBRE_SUBTIPO: Record<string, string> = {
  efectivo: 'Efectivo',
  debito: 'Débito',
  billetera: 'Billetera',
  ahorro: 'Ahorro',
};

/** «••2231» si el nombre no lo trae; si no, el tipo («Débito»), salvo que repita el nombre («Efectivo · Efectivo»). */
function subtituloCuenta(c: { nombre: string; subtipo: string; ultimos4: string | null }): string | null {
  if (c.ultimos4 && !c.nombre.includes(c.ultimos4)) return `••${c.ultimos4}`;
  const nombreTipo = NOMBRE_SUBTIPO[c.subtipo];
  return nombreTipo && nombreTipo.toLowerCase() !== c.nombre.trim().toLowerCase() ? nombreTipo : null;
}

/** Lo que va en el carrusel de Inicio y de Cuentas: tus cuentas y tus tarjetas de crédito (lo que debes en cada una). */
export function cuentasDelCarrusel(
  v: { readonly tienes: readonly CuentaTienes[]; readonly debes: readonly CuentaDebes[] },
  tarjetas: readonly TarjetaVista[],
): CuentaCarrusel[] {
  return [
    ...v.tienes.map((c) => ({ tipo: 'tienes' as const, c, subtitulo: subtituloCuenta(c) })),
    ...v.debes
      .filter((d) => d.tipo === 'tarjeta')
      .map((d) => {
        const t = tarjetas.find((x) => x.id === d.id) ?? null;
        return {
          tipo: 'credito' as const,
          d,
          usoPorcentaje: t ? t.usoPorcentaje : null,
          etiqueta: etiquetaAccesibleTarjetaEnLista(d, t),
        };
      }),
  ];
}
