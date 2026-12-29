import type { Centavos, DesgloseReservado } from '@cartera/core';

/**
 * Qué cubre lo que aparta E4, dicho completo: «lo que viene antes del jue 15, toda la deuda de tus tarjetas y tu
 * colchón». E4 reserva entera la deuda de la tarjeta aunque venza después del próximo ingreso, así que decir solo «lo
 * que viene antes del jue 15» sería falso. `limite` («antes del jue 15») va únicamente con lo que sí tiene esa fecha.
 */
export function queAparto(
  d: Readonly<DesgloseReservado>,
  colchon: Centavos,
  limite: string,
  sinNada = 'lo que ya gastaste',
): string {
  const partes = [
    ...(d.compromisos + d.tarjetas_pagos_planeados + d.cuotas_msi > 0
      ? [`lo que viene${limite ? ` ${limite}` : ''}`]
      : []),
    ...(d.tarjetas_saldo_completo > 0 ? ['toda la deuda de tus tarjetas'] : []),
    ...(d.deudas_personas > 0 ? ['lo que le debes a otras personas'] : []),
    ...(d.impuestos > 0 ? ['tus impuestos'] : []),
    ...(d.apartados > 0 ? ['lo que apartaste'] : []),
    ...(colchon > 0 ? ['tu colchón'] : []),
  ];
  const ultima = partes.pop();
  if (ultima === undefined) return sinNada;
  return partes.length > 0 ? `${partes.join(', ')} y ${ultima}` : ultima;
}
