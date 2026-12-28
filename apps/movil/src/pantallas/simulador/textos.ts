import { ErrorDominio, sumarDias, type Centavos } from '@cartera/core';
import type { Pronostico, Simulacion } from '../../servicios';
import { cifraEnPalabras, formatearCentavos } from '../../ui';
import { fechaLarga, type Lectura } from '../analisis/textos';
import { lecturaPronostico } from '../planear/textos';

/** Redacción de «¿Qué pasa si…?» (`02 §14`): describe, no aconseja (`08 §1`). */
export const TITULO = '¿Qué pasa si…?';
export const APOYO_PLAN = 'Mueve un gasto, un pago o tu ingreso y mira a dónde llegas';
export const DIAS = 90;
export const ETIQUETA_GRAFICA = 'Cuánto tendrías cada día con el cambio y sin él, estimado';
export const PISTA_GRAFICA = 'Desliza hacia arriba o abajo para cambiar de día';
export const LEYENDA_COMO_VAS = 'Como vas';
export const LEYENDA_CAMBIO = 'Con el cambio';
export const NOTA = 'Es una estimación. Nada de esto se guarda ni cambia tus cuentas.';
export const NOTA_APROXIMADA =
  'Es una estimación con pocas semanas de tus gastos. Nada de esto se guarda ni cambia tus cuentas.';

export const ETIQUETA_TIPO = '¿Qué cambia?';
export const OPCIONES_TIPO = [
  { valor: 'gasto', etiqueta: 'Mi gasto diario' },
  { valor: 'ingreso', etiqueta: 'Mi ingreso' },
  { valor: 'pago', etiqueta: 'Un pago' },
  { valor: 'credito', etiqueta: 'Pido un crédito' },
] as const;
export type Tipo = (typeof OPCIONES_TIPO)[number]['valor'];

export const ETIQUETA_CUANTO: Readonly<Record<Exclude<Tipo, 'credito'>, string>> = {
  gasto: '¿Cuánto gastarías al día?',
  ingreso: '¿Cuánto te pagarían?',
  pago: '¿Cuánto pagarías?',
};
export const OPCIONES_CUANTO: Readonly<
  Record<Exclude<Tipo, 'credito'>, readonly { readonly valor: string; readonly etiqueta: string }[]>
> = {
  gasto: [
    { valor: '-3000', etiqueta: '30 % menos' },
    { valor: '-2000', etiqueta: '20 % menos' },
    { valor: '-1000', etiqueta: '10 % menos' },
    { valor: '1000', etiqueta: '10 % más' },
    { valor: '2000', etiqueta: '20 % más' },
  ],
  ingreso: [
    { valor: '2000', etiqueta: '20 % más' },
    { valor: '1000', etiqueta: '10 % más' },
    { valor: '-2000', etiqueta: '20 % menos' },
    { valor: '-5000', etiqueta: 'La mitad' },
    { valor: '-10000', etiqueta: 'Nada' },
    { valor: 'otro', etiqueta: 'Otro monto' },
  ],
  pago: [
    { valor: '-10000', etiqueta: 'Dejo de pagarlo' },
    { valor: '-5000', etiqueta: 'La mitad' },
    { valor: '1000', etiqueta: 'Sube 10 %' },
    { valor: '2000', etiqueta: 'Sube 20 %' },
    { valor: 'otro', etiqueta: 'Otro monto' },
  ],
};
export const ETIQUETA_CUAL_PAGO = '¿Cuál pago?';
export const ETIQUETA_OTRO_INGRESO = '¿Cuánto te llegaría en cada pago?';
export const ETIQUETA_OTRO_PAGO = '¿Cuánto pagarías cada vez?';
export const ETIQUETA_CREDITO = '¿Cuánto pedirías?';
export const ETIQUETA_MESES = '¿A cuántos meses?';
export const ETIQUETA_TASA = 'Tasa anual';
export const AYUDA_TASA = 'En porcentaje, como 30 o 45.5. Viene en la oferta del banco.';

const FALTA: Readonly<Record<Tipo, string>> = {
  gasto: 'Todavía no tengo suficientes gastos tuyos para simular eso. En unas semanas sí podré.',
  ingreso: 'Primero configura cuánto te pagan y cada cuándo, para poder simularlo.',
  pago: 'No tienes pagos fijos por venir. Agrega uno en Plan y aquí lo podrás mover.',
  credito: 'Escribe el monto, los meses y la tasa anual para ver cómo te iría.',
};
export const faltaPara = (tipo: Tipo) => FALTA[tipo];
export const FALTA_MONTO = 'Escribe el monto nuevo para ver cómo te iría.';

/** Lo que se dice si el simulador no pudo con el cambio. */
export function mensajeNoSimulado(e: unknown, tipo: Tipo): string {
  if (e instanceof ErrorDominio) {
    if (e.codigo === 'meses_invalidos') return 'El plazo puede ir de 1 a 600 meses.';
    if (e.codigo === 'monto_invalido') return 'Revisa el monto: tiene que ser mayor que cero.';
    if (e.codigo === 'sin_que_simular') return FALTA[tipo];
  }
  return 'No pude simular eso. Revisa los datos.';
}

/** Porcentaje escrito («45.5») en puntos base, sin decimales flotantes; `null` si no es un porcentaje. */
export function tasaEnBp(texto: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(texto.trim().replace(/\s*%$/, ''));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : null;
}

/** Los pagos por venir que se pueden mover, sin repetir. */
export function pagosQueVienen(p: Pronostico): string[] {
  return [...new Set(p.eventos.filter((e) => e.tipo === 'compromiso' && !e.vencido).map((e) => e.concepto))];
}

export function tipoInicial(p: Pronostico): Tipo {
  if (p.gastoDiario.base > 0) return 'gasto';
  if (p.eventos.some((e) => e.tipo === 'ingreso' && !e.vencido)) return 'ingreso';
  return pagosQueVienen(p).length > 0 ? 'pago' : 'credito';
}

/** La frase de la placa; las partes impares son cifras. */
export function partesSimulacion({ antes, despues }: Simulacion): string[] {
  const a = antes.escenarios.base;
  const d = despues.escenarios.base;
  if (d.primer_negativo !== null) {
    return [
      `Te quedarías corto el ${fechaLarga(d.primer_negativo)}. Te llegarían a faltar `,
      formatearCentavos(-d.minimo, 'pesos'),
      '.',
    ];
  }
  const cambio = d.saldo_final - a.saldo_final;
  const partes = [
    `El ${fechaLarga(despues.hasta)} tendrías unos `,
    formatearCentavos(d.saldo_final, 'pesos'),
  ];
  return cambio === 0
    ? [...partes, ', igual que como vas.']
    : [
        ...partes,
        ': ',
        formatearCentavos(Math.abs(cambio), 'pesos'),
        cambio > 0 ? ' más que como vas.' : ' menos que como vas.',
      ];
}

/** Sin cambio todavía: a dónde llegas como vas. */
export function partesComoVas(p: Pronostico): string[] {
  const b = p.escenarios.base;
  return b.primer_negativo !== null
    ? [`Como vas, te quedas corto el ${fechaLarga(b.primer_negativo)}.`]
    : [`Como vas, el ${fechaLarga(p.hasta)} tendrías unos `, formatearCentavos(b.saldo_final, 'pesos'), '.'];
}

/** El día elegido con y sin el cambio; sin elegir, lo que hay hoy. */
export function lecturaDia(antes: Pronostico, despues: Pronostico | null, elegido: number | null): Lectura {
  const i = elegido ?? 0;
  // Hoy es igual con el cambio y sin él.
  if (i === 0) return lecturaPronostico(antes, null);
  const dia = `El ${fechaLarga(sumarDias(antes.hoy, i))}`;
  const de = (p: Pronostico): Centavos => p.escenarios.base.serie[i] ?? 0;
  const vas = de(antes);
  if (!despues) {
    return {
      texto: `${dia}, como vas`,
      cifra: formatearCentavos(vas, 'pesos'),
      hablado: `${dia}, como vas, ${cifraEnPalabras(vas, 'pesos')}`,
    };
  }
  const con = de(despues);
  return {
    texto: `${dia}, como vas ${formatearCentavos(vas, 'pesos')}; con el cambio`,
    cifra: formatearCentavos(con, 'pesos'),
    hablado: `${dia}, como vas ${cifraEnPalabras(vas, 'pesos')}; con el cambio, ${cifraEnPalabras(con, 'pesos')}`,
  };
}
