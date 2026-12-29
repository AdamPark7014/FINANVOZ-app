import { ErrorDominio } from '@cartera/core';
import { leerPatrimonio, type CondicionesCredito, type CosaPatrimonio } from '@cartera/nlu';
import { vigilar } from './acciones';
import { enTransaccion, type Contexto } from './contexto';
import { pesos } from './formato';
import { mensajeError } from './mensajes-error';
import {
  actualizarPartida,
  agregarPartida,
  cambiarCondiciones,
  listarPartidas,
  obtenerPatrimonio,
  quitarPartida,
  type PartidaDeclarada,
} from './planeacion';
import type { ResultadoPlan } from './planear-voz';
import type { OrigenDictado } from './registrar';

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string, deshacer: string | null = null): Respuesta => ({
  resultado: 'plan',
  texto,
  deshacer,
});

const plano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .trim()
    .toLowerCase();
const porciento = (bp: number) => `${bp / 100} %`;
const suma = (...t: readonly (string | null)[]) => t.filter((x) => x !== null).join(',');

const buscar = (ctx: Contexto, cosa: CosaPatrimonio): PartidaDeclarada | undefined =>
  listarPartidas(ctx).find((p) => p.clase === cosa.clase && plano(p.nombre) === plano(cosa.nombre));

function saldo(ctx: Contexto): string {
  const { neto } = obtenerPatrimonio(ctx);
  return neto >= 0
    ? `Tu patrimonio es de ${pesos(neto)}.`
    : `En total debes ${pesos(-neto)} más de lo que tienes.`;
}

function condicionesDichas(c: {
  readonly tasaAnualBp?: number | null;
  readonly pagoMensual?: number | null;
}) {
  const tasa = c.tasaAnualBp ? ` al ${porciento(c.tasaAnualBp)} anual` : '';
  const pago = c.pagoMensual ? `${tasa === '' ? ',' : ' y'} pagando ${pesos(c.pagoMensual)} al mes` : '';
  return tasa + pago;
}

const pedirTasa = (nombre: string) =>
  ` Si me dices la tasa («mi ${nombre.toLowerCase()} es al 12 %»), te digo cuánto te cuesta.`;

/**
 * Bienes, inversiones y créditos por voz (`06 §9.14`). `null` si la frase no es de esto. No toca el libro ni el dinero
 * libre: solo cambia el patrimonio y el plan de deudas, y se deshace.
 */
export function patrimonioPorVoz(ctx: Contexto, texto: string, origen: OrigenDictado): Respuesta | null {
  const l = leerPatrimonio(texto);
  if (!l) return null;
  try {
    return enTransaccion(ctx, () => {
      const previa = buscar(ctx, l.cosa);
      const { nombre } = l.cosa;
      const hecho = (que: string, token: string) => vigilar(ctx, 'patrimonio', decir(que, token), origen);
      if (l.accion === 'quitar') {
        if (!previa) return decir(`No tengo anotado: ${nombre}.`);
        const { deshacer } = quitarPartida(ctx, previa.id);
        return hecho(`Quité ${previa.nombre} de lo que ${debe(l.cosa)}. ${saldo(ctx)}`, deshacer);
      }
      const credito: CondicionesCredito = {
        ...(l.tasaAnualBp !== undefined ? { tasaAnualBp: l.tasaAnualBp } : {}),
        ...(l.pagoMensual !== undefined ? { pagoMensual: l.pagoMensual } : {}),
      };
      const conCredito = Object.keys(credito).length > 0;
      if (l.accion === 'condiciones') {
        if (!previa) {
          return decir(`¿Cuánto debes? Dime, por ejemplo: «debo 200 mil de ${nombre.toLowerCase()}».`);
        }
        const { deshacer } = cambiarCondiciones(ctx, previa.id, credito);
        return hecho(
          `${previa.nombre}: debes ${pesos(previa.monto)}${condicionesDichas({ ...previa, ...credito })}.`,
          deshacer,
        );
      }
      if (previa) {
        const v = actualizarPartida(ctx, previa.id, l.monto);
        const c = conCredito ? cambiarCondiciones(ctx, previa.id, credito).deshacer : null;
        return hecho(
          `${previa.nombre}: ${pesos(l.monto)}${condicionesDichas(credito)}. Antes tenías ${pesos(v.anterior)}. ${saldo(ctx)}`,
          suma(v.deshacer, c),
        );
      }
      const { clase, tipo } = l.cosa;
      const { deshacer } = agregarPartida(ctx, {
        clase,
        tipo,
        nombre,
        monto: l.monto,
        ...credito,
      } as Parameters<typeof agregarPartida>[1]);
      return hecho(
        `Anoté ${nombre} en lo que ${debe(l.cosa)}: ${pesos(l.monto)}${condicionesDichas(credito)}. ${saldo(ctx)}${
          clase === 'deuda' && credito.tasaAnualBp === undefined ? pedirTasa(nombre) : ''
        }`,
        deshacer,
      );
    });
  } catch (e) {
    if (e instanceof ErrorDominio) return decir(mensajeError(e));
    throw e;
  }
}

const debe = (c: CosaPatrimonio) => (c.clase === 'deuda' ? 'debes' : 'tienes');
