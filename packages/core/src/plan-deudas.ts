import { exigirCentavos, type Centavos, type PuntosBase } from './dinero';
import { multiplicarDividir } from './enteros';
import { ErrorDominio } from './errores';

/** E22 · Plan para salir de deudas con un pago mensual fijo entre todas. */
export interface DeudaPlan {
  readonly id: string;
  readonly saldo: Centavos;
  readonly tasa_anual_bp: PuntosBase;
  readonly pago_minimo: Centavos;
}

/** `avalancha` = primero la tasa más alta; `bola_de_nieve` = primero la deuda más chica. */
export type EstrategiaDeudas = 'avalancha' | 'bola_de_nieve';

export interface EntradaPlanDeudas {
  readonly deudas: readonly DeudaPlan[];
  readonly presupuesto_mensual: Centavos;
  readonly estrategia: EstrategiaDeudas;
  /** IVA sobre los intereses, de `config/fiscal` (regla 13); 0 si no aplica. */
  readonly iva_interes_bp: PuntosBase;
}

export interface ResultadoPlanDeudas {
  /** `no_alcanza`: no cubre los mínimos; `no_termina`: en 50 años no se liquida. */
  readonly estado: 'termina' | 'no_alcanza' | 'no_termina';
  readonly meses: number | null;
  readonly intereses: Centavos | null;
  readonly total_pagado: Centavos | null;
  readonly liquidadas: readonly { readonly id: string; readonly mes: number }[];
}

const MESES_MAXIMOS = 600;
/** Una deuda que ya creció hasta aquí no se liquida: se corta antes de perder precisión. */
const SALDO_MAXIMO = 1e14;

const sinPlan = (estado: 'no_alcanza' | 'no_termina'): ResultadoPlanDeudas => ({
  estado,
  meses: null,
  intereses: null,
  total_pagado: null,
  liquidadas: [],
});

/** Interés de un mes (tasa anual ÷ 12, mitad hacia arriba) más su IVA. */
export function interesDelMes(saldo: Centavos, tasaAnualBp: PuntosBase, ivaBp: PuntosBase): Centavos {
  const interes = multiplicarDividir(saldo, tasaAnualBp, 120_000, 'medio');
  return interes + multiplicarDividir(interes, ivaBp, 10_000, 'medio');
}

export function planDeudas(e: EntradaPlanDeudas): ResultadoPlanDeudas {
  const presupuesto = exigirCentavos(e.presupuesto_mensual, 'presupuesto_mensual');
  if (new Set(e.deudas.map((d) => d.id)).size !== e.deudas.length) {
    throw new ErrorDominio('deuda_repetida', 'cada deuda va una sola vez');
  }
  for (const d of e.deudas) {
    exigirCentavos(d.saldo, 'saldo');
    exigirCentavos(d.pago_minimo, 'pago_minimo');
  }
  const porId = (a: DeudaPlan, b: DeudaPlan) => (a.id < b.id ? -1 : 1);
  let vivas = [...e.deudas]
    .sort((a, b) =>
      e.estrategia === 'avalancha'
        ? b.tasa_anual_bp - a.tasa_anual_bp || a.saldo - b.saldo || porId(a, b)
        : a.saldo - b.saldo || b.tasa_anual_bp - a.tasa_anual_bp || porId(a, b),
    )
    .filter((d) => d.saldo > 0)
    .map((d) => ({ ...d, saldo: d.saldo as number }));

  let intereses = 0;
  let pagado = 0;
  let mes = 0;
  const liquidadas: { id: string; mes: number }[] = [];
  while (vivas.length > 0) {
    if (mes === MESES_MAXIMOS || vivas.some((d) => d.saldo > SALDO_MAXIMO)) return sinPlan('no_termina');
    mes += 1;
    let resto = presupuesto;
    for (const d of vivas) {
      const interes = interesDelMes(d.saldo, d.tasa_anual_bp, e.iva_interes_bp);
      d.saldo += interes;
      intereses += interes;
      resto -= Math.min(d.pago_minimo, d.saldo);
    }
    if (resto < 0) return sinPlan('no_alcanza');
    for (const d of vivas) {
      const minimo = Math.min(d.pago_minimo, d.saldo);
      d.saldo -= minimo;
      pagado += minimo;
    }
    for (const d of vivas) {
      const extra = Math.min(resto, d.saldo);
      d.saldo -= extra;
      resto -= extra;
      pagado += extra;
      if (d.saldo === 0) liquidadas.push({ id: d.id, mes });
    }
    vivas = vivas.filter((d) => d.saldo > 0);
  }
  return { estado: 'termina', meses: mes, intereses, total_pagado: pagado, liquidadas };
}

export interface Mensualidad {
  /** El pago fijo; el último mes puede ser menor. */
  readonly mensualidad: Centavos;
  readonly intereses: Centavos;
  readonly total: Centavos;
}

/**
 * Pago fijo más chico que liquida un crédito en `meses`, con el mismo interés mensual de E22 (IVA incluido). Se busca
 * sobre centavos enteros: ninguna potencia con decimales. No incluye comisiones ni seguros.
 */
export function mensualidadCredito(e: {
  readonly monto: Centavos;
  readonly tasa_anual_bp: PuntosBase;
  readonly meses: number;
  readonly iva_interes_bp: PuntosBase;
}): Mensualidad {
  const monto = exigirCentavos(e.monto, 'monto');
  if (monto === 0 || monto > SALDO_MAXIMO) throw new ErrorDominio('monto_invalido', 'monto fuera de rango');
  if (!Number.isSafeInteger(e.meses) || e.meses < 1 || e.meses > MESES_MAXIMOS) {
    throw new ErrorDominio('meses_invalidos', `el crédito va de 1 a ${MESES_MAXIMOS} meses`);
  }
  const correr = (pago: Centavos) => {
    let saldo: number = monto;
    let intereses = 0;
    for (let i = 0; i < e.meses && saldo > 0; i++) {
      const interes = interesDelMes(saldo, e.tasa_anual_bp, e.iva_interes_bp);
      // El pago no cubre ni el interés: nunca termina.
      if (pago <= interes && i < e.meses - 1) return null;
      intereses += interes;
      saldo = Math.max(0, saldo + interes - pago);
    }
    return saldo === 0 ? intereses : null;
  };
  let bajo = Math.ceil(monto / e.meses);
  let alto = monto + interesDelMes(monto, e.tasa_anual_bp, e.iva_interes_bp);
  while (bajo < alto) {
    const medio = Math.floor((bajo + alto) / 2);
    if (correr(medio) === null) bajo = medio + 1;
    else alto = medio;
  }
  const intereses = correr(bajo) ?? 0;
  return { mensualidad: bajo, intereses, total: monto + intereses };
}
