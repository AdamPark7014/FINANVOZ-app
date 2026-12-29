import { conDia, diaSemana, diasDelMes, partes, sumarDias, type PlainDate } from '@cartera/core';
import { diaLargo, mesLargo, type DiaCalendario, type EventoPronostico } from '../../servicios';
import { formatearCentavos, type FamiliaCategoria, type NombreIcono } from '../../ui';
import { fechaLarga } from '../analisis/textos';
import { tituloIngresoQueViene } from '../principal/textos';

/** Redacción del calendario de Plan (`02 §14`): todo lo de mañana en adelante es estimado y así se dice. */
export const DIAS = 90;
export const TITULO = 'Calendario';
export const APOYO_PLAN = 'Lo que entra, lo que sale y cuánto te quedaría cada día';
export const NOTA =
  'De mañana en adelante es una estimación con tus pagos, tus ingresos y lo que sueles gastar.';
export const NOTA_APROXIMADA = 'Es aproximado: todavía conozco pocas semanas de tus gastos.';
export const ETIQUETA_ANTERIOR = 'Mes anterior';
export const ETIQUETA_SIGUIENTE = 'Mes siguiente';
export const LEYENDA_ENTRA = 'Entra';
export const LEYENDA_SALE = 'Sale';
export const LEYENDA_CORTO = 'Te faltaría';
export const TEXTO_DIA_LIBRE = 'Ese día no hay pagos ni ingresos anotados.';
export const LETRAS_DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

export const inicioDeMes = (f: PlainDate): PlainDate => conDia(partes(f).anio, partes(f).mes, 1);

/** Los días 1 de cada mes que toca el pronóstico. */
export function mesesDe(dias: readonly DiaCalendario[]): PlainDate[] {
  return [...new Set(dias.map((d) => inicioDeMes(d.fecha)))];
}

/** El mes en semanas de lunes a domingo; `null` donde no hay día. */
export function semanasDe(mes: PlainDate): (PlainDate | null)[][] {
  const { anio, mes: m } = partes(mes);
  const vacios = diaSemana(mes) - 1;
  const total = diasDelMes(anio, m);
  return Array.from({ length: Math.ceil((vacios + total) / 7) }, (_, s) =>
    Array.from({ length: 7 }, (_, d) => {
      const i = s * 7 + d - vacios;
      return i < 0 || i >= total ? null : sumarDias(mes, i);
    }),
  );
}

/** «Enero 2027». */
export function tituloMes(mes: PlainDate): string {
  const nombre = mesLargo(mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${partes(mes).anio}`;
}
export const tituloAgenda = (mes: PlainDate) => `Lo que entra y sale en ${mesLargo(mes)}`;

/** «Jueves 28 de enero»; hoy se dice «Hoy, jueves 28 de enero». */
export function tituloDia(fecha: PlainDate, hoy: PlainDate): string {
  const dia = `${diaLargo(fecha)} ${fechaLarga(fecha)}`;
  return fecha === hoy ? `Hoy, ${dia}` : dia.charAt(0).toUpperCase() + dia.slice(1);
}

/** La frase del día elegido y su cifra (positiva). */
export function saldoDelDia(d: DiaCalendario): { texto: string; monto: number; falta: boolean } {
  const s = d.saldos.base;
  return s < 0
    ? { texto: 'Te faltarían unos', monto: -s, falta: true }
    : { texto: 'Terminarías el día con unos', monto: s, falta: false };
}

/** Entre el caso apretado y el holgado; `null` si son iguales. */
export function rangoDelDia(d: DiaCalendario): string | null {
  const { conservador, optimista } = d.saldos;
  if (conservador === optimista) return null;
  const pesos = (n: number) => formatearCentavos(Math.abs(n), 'pesos');
  return conservador < 0
    ? `Si gastas de más podrían faltarte ${pesos(conservador)}; si gastas menos, ${optimista < 0 ? 'faltarte' : 'quedarte'} ${pesos(optimista)}.`
    : `Entre ${pesos(conservador)} si gastas de más y ${pesos(optimista)} si gastas menos.`;
}

export function tituloEvento(e: EventoPronostico): string {
  switch (e.tipo) {
    case 'ingreso':
      return tituloIngresoQueViene(e.concepto);
    case 'tarjeta':
      return `Pago de ${e.concepto}`;
    case 'meses':
      return `Mensualidad de ${e.concepto}`;
    case 'persona':
      return `Pagarle a ${e.concepto}`;
    case 'compromiso':
      return e.concepto.charAt(0).toUpperCase() + e.concepto.slice(1);
  }
}
export function apoyoEvento(e: EventoPronostico): string | null {
  if (e.vencido) return `Pendiente desde el ${fechaLarga(e.fecha)}`;
  return e.certeza === 'estimado' ? 'Monto estimado' : null;
}
/** «+$13,000» o «−$499». */
export const montoEvento = (e: EventoPronostico) =>
  `${e.monto > 0 ? '+' : '−'}${formatearCentavos(Math.abs(e.monto))}`;

const CARAS: Readonly<Record<EventoPronostico['tipo'], { icono: NombreIcono; familia: FamiliaCategoria }>> = {
  ingreso: { icono: 'moneda', familia: 'super' },
  compromiso: { icono: 'calendario', familia: 'casa' },
  tarjeta: { icono: 'tarjeta', familia: 'salidas' },
  meses: { icono: 'repetir', familia: 'antojos' },
  persona: { icono: 'persona', familia: 'transporte' },
};
export const caraEvento = (e: EventoPronostico) => CARAS[e.tipo];

/** Lo que oye el lector en una casilla del mes. */
export function etiquetaCasilla(d: DiaCalendario, hoy: PlainDate): string {
  const { texto, monto } = saldoDelDia(d);
  const entra = d.eventos.filter((e) => e.monto > 0).length;
  const sale = d.eventos.length - entra;
  return [
    tituloDia(d.fecha, hoy),
    `${texto} ${formatearCentavos(monto, 'pesos')}`,
    entra > 0 ? 'Entra dinero' : null,
    sale > 0 ? (sale === 1 ? 'Sale un pago' : `Salen ${sale} pagos`) : null,
  ]
    .filter((x) => x !== null)
    .join('. ');
}
