import { sumarMeses, type Centavos, type PlainDate } from '@cartera/core';
import { mesLargo, type DeudaVista, type VistaPlanDeudas } from '../../servicios';
import { formatearCentavos, type FamiliaCategoria, type NombreIcono } from '../../ui';

/** Redacción de «Salir de deudas» (`02 §14`): compara y describe, no aconseja (`08 §1`). */
export type Forma = keyof VistaPlanDeudas['estrategias'];
type Plan = VistaPlanDeudas['estrategias'][Forma];
export const FORMAS: readonly Forma[] = ['avalancha', 'bola_de_nieve'];

export const TITULO = 'Salir de deudas';
export const APOYO_PLAN = 'Compara dos formas de pagarlas y cuándo terminas';
export const TEXTO_VACIO =
  'No tienes deudas anotadas. Tus tarjetas y lo que debes a personas aparecen aquí solos; un crédito lo agregas tú.';
export const BTN_AGREGAR_CREDITO = 'Agregar un crédito';
export const ETIQUETA_PAGO = '¿Cuánto puedes pagar al mes, entre todas?';
export const PREGUNTA_FORMA = '¿Cuál pagas primero?';
export const TITULO_ORDEN = 'Cuándo terminas cada una';
export const TITULO_TUS_DEUDAS = 'Tus deudas';
export const TITULO_SIN_TASA = 'Me falta la tasa de';
export const APOYO_SIN_TASA = 'Agrégala para contar sus intereses';
export const NOTA =
  'Es una estimación con IVA en los intereses y sin comisiones, seguros ni compras nuevas. Los meses sin intereses van aparte.';

export const NOMBRE_FORMA: Readonly<Record<Forma, string>> = {
  avalancha: 'La de tasa más alta',
  bola_de_nieve: 'La más chica',
};
export const EXPLICA_FORMA: Readonly<Record<Forma, string>> = {
  avalancha: 'Atacas primero la que cobra más intereses.',
  bola_de_nieve: 'Terminas antes con una y ese pago pasa a la que sigue.',
};

/** 14 → «1 año y 2 meses»; hasta 12, en meses. */
export function duracion(meses: number): string {
  const m = (n: number) => (n === 1 ? '1 mes' : `${n} meses`);
  if (meses <= 12) return m(meses);
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = anios === 1 ? '1 año' : `${anios} años`;
  return resto === 0 ? a : `${a} y ${m(resto)}`;
}

const pesos = (c: Centavos) => formatearCentavos(c, 'pesos');

/** La frase de la placa; las partes impares son cifras. */
export function partesPlan(v: VistaPlanDeudas | null, total: Centavos, forma: Forma): string[] {
  if (!v) return ['Debes ', pesos(total), ' en total.'];
  const plan = v.estrategias[forma];
  const pago = pesos(v.pagoMensual);
  if (plan.estado === 'no_alcanza') {
    return ['Con ', pago, ' al mes no cubres lo que ya pagas en tus créditos: ', pesos(v.pagosMinimos), '.'];
  }
  if (plan.meses === null) {
    return ['Con ', pago, ' al mes no terminas: casi todo se iría en intereses.'];
  }
  return ['Pagando ', pago, ' al mes terminas en ', duracion(plan.meses), '.'];
}

/** «$3,210 de intereses»; con una tasa desconocida, «al menos». */
export function textoIntereses(plan: Plan, faltanTasas: boolean): string {
  if (plan.intereses === null) return 'No termina con ese pago';
  if (plan.intereses === 0) return faltanTasas ? 'Me falta la tasa para contar intereses' : 'Sin intereses';
  return `${faltanTasas ? 'Al menos ' : ''}${pesos(plan.intereses)} de intereses`;
}

/** Qué cambia entre las dos formas, dicho una sola vez. */
export function textoDiferencia(v: VistaPlanDeudas): string | null {
  const { avalancha: a, bola_de_nieve: b } = v.estrategias;
  if (a.intereses === null || b.intereses === null || a.meses === null || b.meses === null) return null;
  if (v.deudas.length < 2) return null;
  const dinero = b.intereses - a.intereses;
  const meses = b.meses - a.meses;
  if (dinero === 0 && meses === 0) return 'Con tus deudas, las dos formas cuestan lo mismo.';
  const menos = dinero >= 0 ? 'la de tasa más alta' : 'la más chica';
  const tiempo = Math.abs(meses);
  return `Empezando por ${menos} pagas ${pesos(Math.abs(dinero))} menos de intereses${
    tiempo > 0 && Math.sign(meses) === Math.sign(dinero)
      ? ` y terminas ${tiempo === 1 ? '1 mes' : `${tiempo} meses`} antes`
      : ''
  }.`;
}

/** «marzo de 2027»: el mes en que se termina, contando desde hoy. */
export function mesFinal(hoy: PlainDate, meses: number): string {
  const f = sumarMeses(hoy, meses);
  return `${mesLargo(f)} de ${f.slice(0, 4)}`;
}

/** Si al mes pagaras un poco más; `null` si no cambia nada o no se puede comparar. */
export function textoPagarMas(antes: Plan, despues: Plan, extra: Centavos): string | null {
  if (
    antes.meses === null ||
    antes.intereses === null ||
    despues.meses === null ||
    despues.intereses === null
  )
    return null;
  const meses = antes.meses - despues.meses;
  const dinero = antes.intereses - despues.intereses;
  if (meses <= 0) return null;
  return `Con ${pesos(extra)} más al mes terminas ${duracion(meses)} antes${
    dinero > 0 ? ` y pagas ${pesos(dinero)} menos de intereses` : ''
  }.`;
}

export function caraDeuda(d: DeudaVista): { icono: NombreIcono; familia: FamiliaCategoria } {
  if (d.tipo === 'tarjeta') return { icono: 'tarjeta', familia: 'salidas' };
  if (d.tipo === 'persona') return { icono: 'persona', familia: 'transporte' };
  return { icono: 'banco', familia: 'casa' };
}

export function apoyoDeuda(d: DeudaVista): string {
  if (d.tipo === 'persona') return 'Sin intereses';
  return d.tasaAnualBp === null ? 'Sin tasa' : `Al ${d.tasaAnualBp / 100}\u00a0% anual`;
}
