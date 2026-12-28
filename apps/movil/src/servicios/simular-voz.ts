import { ErrorDominio } from '@cartera/core';
import { leerCambio, type CambioDicho } from '@cartera/nlu';
import type { Contexto } from './contexto';
import { etiquetaDiaMes, pesos } from './formato';
import type { ResultadoPlan } from './planear-voz';
import { simularCambio, type CambioSimulado, type Simulacion } from './simular-cambios';

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string): Respuesta => ({ resultado: 'plan', texto, deshacer: null });
const DIAS = 90;
const NADA_QUE_SIMULAR: Readonly<Partial<Record<CambioSimulado['tipo'], string>>> = {
  ingreso: 'Primero dime cuánto te pagan y cada cuándo, para poder simularlo.',
  pago: 'No encontré ese pago entre los que vienen.',
  gasto_diario: 'Todavía no tengo suficientes gastos tuyos para simular eso. En unas semanas sí podré.',
};

function completo(c: CambioDicho): CambioSimulado | string {
  if (c.tipo !== 'credito') return c;
  if (c.meses === null || c.tasaAnualBp === null)
    return 'Dime el plazo y la tasa anual, por ejemplo «¿qué pasa si pido 50,000 a 12 meses al 30 %?».';
  return { ...c, meses: c.meses, tasaAnualBp: c.tasaAnualBp };
}

/** Qué cambia a 90 días en el escenario base; describe, no aconseja (`08 §1`). */
export function textoSimulacion({ antes, despues, credito }: Simulacion): string {
  const a = antes.escenarios.base;
  const d = despues.escenarios.base;
  const dia = etiquetaDiaMes(despues.hasta);
  const frases: string[] = [];
  if (credito)
    frases.push(
      `Pagarías unos ${pesos(credito.mensualidad)} al mes y ${pesos(credito.intereses)} de intereses en total, sin contar comisiones.`,
    );
  if (d.primer_negativo !== null)
    frases.push(
      a.primer_negativo === null
        ? `Con ese cambio el dinero se te acabaría el ${etiquetaDiaMes(d.primer_negativo)}; como vas, llegas al ${dia}.`
        : `Con ese cambio el dinero se te acabaría el ${etiquetaDiaMes(d.primer_negativo)}; como vas, el ${etiquetaDiaMes(a.primer_negativo)}.`,
    );
  else
    frases.push(
      `Con ese cambio llegarías al ${dia} con unos ${pesos(d.saldo_final)}; como vas, ${
        a.primer_negativo === null
          ? `con ${pesos(a.saldo_final)}`
          : `se te acaba el ${etiquetaDiaMes(a.primer_negativo)}`
      }.`,
    );
  if (credito && credito.porPagar > 0)
    frases.push(`Para entonces todavía te faltaría pagar ${pesos(credito.porPagar)} del crédito.`);
  frases.push(
    despues.suficiente ? 'Es una estimación.' : 'Es una estimación con pocas semanas de tus gastos.',
  );
  return frases.join(' ');
}

/** «¿Qué pasa si…?» por voz (`06 §9.9`); `null` si no es una simulación clara. No escribe nada. */
export function simularPorVoz(ctx: Contexto, texto: string): Respuesta | null {
  const dicho = leerCambio(texto);
  if (!dicho) return null;
  const cambio = completo(dicho);
  if (typeof cambio === 'string') return decir(cambio);
  try {
    return decir(textoSimulacion(simularCambio(ctx, cambio, DIAS)));
  } catch (e) {
    if (!(e instanceof ErrorDominio)) throw e;
    if (e.codigo === 'sin_que_simular') return decir(NADA_QUE_SIMULAR[cambio.tipo] ?? '');
    if (e.codigo === 'meses_invalidos') return decir('El plazo puede ir de 1 a 600 meses.');
    if (e.codigo === 'monto_invalido') return decir('Revisa el monto: tiene que ser mayor que cero.');
    throw e;
  }
}
