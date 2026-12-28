import {
  diferenciaDias,
  ErrorDominio,
  mensualidadCredito,
  multiplicarDividir,
  sumarMeses,
  type Centavos,
  type Mensualidad,
} from '@cartera/core';
import { normalizarAlias } from '@cartera/nlu';
import { ivaDeIntereses } from './config-fiscal';
import type { Contexto } from './contexto';
import { pronosticar, type AjustePronostico, type EventoPronostico, type Pronostico } from './planeacion';

/** A cuánto cambia: el monto nuevo o un porcentaje con signo (1000 = +10 %). */
export type Nuevo = { readonly monto: Centavos } | { readonly bp: number };

export type CambioSimulado =
  /** Cada pago de tu ingreso. */
  | { readonly tipo: 'ingreso'; readonly nuevo: Nuevo }
  /** Un pago que ya tienes, por su nombre; `monto: 0` es dejar de pagarlo. */
  | { readonly tipo: 'pago'; readonly concepto: string; readonly nuevo: Nuevo }
  /** Lo que gastas día a día. */
  | { readonly tipo: 'gasto_diario'; readonly bp: number }
  | {
      readonly tipo: 'credito';
      readonly monto: Centavos;
      readonly meses: number;
      readonly tasaAnualBp: number;
    };

export interface Simulacion {
  readonly antes: Pronostico;
  readonly despues: Pronostico;
  /** Solo en un crédito, sin comisiones ni seguros. `porPagar`: lo que aún faltaría pagar al final del plazo visto. */
  readonly credito: (Mensualidad & { readonly porPagar: Centavos }) | null;
}

const aplicar = (monto: Centavos, n: Nuevo): Centavos =>
  'monto' in n ? n.monto : multiplicarDividir(monto, Math.max(0, 10_000 + n.bp), 10_000, 'medio');

const coincide = (concepto: string, dicho: string) => {
  const a = normalizarAlias(concepto);
  const b = normalizarAlias(dicho);
  return a !== '' && b !== '' && (a.includes(b) || b.includes(a));
};

/**
 * «¿Qué pasa si…?» sobre el pronóstico (E20): el mismo cálculo con lo que viene cambiado. No escribe nada. Lo vencido no
 * cambia: ese dinero ya se debía o ya debió llegar.
 */
export function simularCambio(ctx: Contexto, cambio: CambioSimulado, dias = 90): Simulacion {
  const hoy = ctx.reloj.hoy();
  let credito: Mensualidad | null = null;
  let porPagar = 0;
  if (cambio.tipo === 'credito') {
    credito = mensualidadCredito({
      monto: cambio.monto,
      tasa_anual_bp: cambio.tasaAnualBp,
      meses: cambio.meses,
      iva_interes_bp: ivaDeIntereses(ctx),
    });
  }
  const ajustar: AjustePronostico = ({ eventos, gastoDiario }) => {
    if (cambio.tipo === 'gasto_diario') {
      if (gastoDiario.base === 0) throw new ErrorDominio('sin_que_simular', 'todavía no hay gasto diario');
      const n = { bp: cambio.bp };
      return {
        eventos,
        gastoDiario: {
          conservador: aplicar(gastoDiario.conservador, n),
          base: aplicar(gastoDiario.base, n),
          optimista: aplicar(gastoDiario.optimista, n),
        },
      };
    }
    if (cambio.tipo === 'credito') {
      const pago = credito as Mensualidad;
      const nuevos: EventoPronostico[] = [
        {
          tipo: 'ingreso',
          concepto: 'Crédito',
          fecha: hoy,
          monto: cambio.monto,
          certeza: 'confirmado',
          vencido: false,
        },
      ];
      let falta = pago.total;
      for (let i = 1; i <= cambio.meses && falta > 0; i++) {
        const monto = Math.min(pago.mensualidad, falta);
        const fecha = sumarMeses(hoy, i);
        if (diferenciaDias(hoy, fecha) > dias) break;
        falta -= monto;
        nuevos.push({
          tipo: 'compromiso',
          concepto: 'Crédito',
          fecha,
          monto: -monto,
          certeza: 'confirmado',
          vencido: false,
        });
      }
      porPagar = falta;
      return { eventos: [...eventos, ...nuevos], gastoDiario };
    }
    const toca = (e: EventoPronostico) =>
      !e.vencido &&
      (cambio.tipo === 'ingreso'
        ? e.tipo === 'ingreso'
        : e.tipo === 'compromiso' && coincide(e.concepto, cambio.concepto));
    if (!eventos.some(toca)) throw new ErrorDominio('sin_que_simular', 'nada de lo que viene coincide');
    return {
      gastoDiario,
      eventos: eventos.map((e) =>
        toca(e) ? { ...e, monto: Math.sign(e.monto) * aplicar(Math.abs(e.monto), cambio.nuevo) } : e,
      ),
    };
  };
  const antes = pronosticar(ctx, dias);
  const despues = pronosticar(ctx, dias, ajustar);
  return { antes, despues, credito: credito && { ...credito, porPagar } };
}
