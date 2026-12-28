import { ErrorDominio } from '@cartera/core';
import { leerReparto } from '@cartera/nlu';
import { vigilar } from './acciones';
import { enTransaccion, type Contexto } from './contexto';
import { buscarMovimientos } from './correcciones';
import { pesos } from './formato';
import { mensajeError } from './mensajes-error';
import type { ResultadoPlan } from './planear-voz';
import type { OrigenDictado } from './registrar';
import { partesDelGasto, repartirGasto, type ParteCategoria } from './repartir';

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string, deshacer: string | null = null): Respuesta => ({
  resultado: 'plan',
  texto,
  deshacer,
});

/**
 * Reparte un gasto por voz (`06 §9.8`). `null` si la frase no es un reparto entero: no se adivina.
 * Lo que no se menciona se queda en la categoría que ya tenía.
 */
export function repartirPorVoz(ctx: Contexto, texto: string, origen: OrigenDictado): Respuesta | null {
  const l = leerReparto(texto);
  if (!l) return null;
  const partes: ParteCategoria[] = [];
  for (const p of l.partes) {
    if (p.categoria === null) {
      return decir(
        p.dicho === 'comida'
          ? 'Dime si la comida fue súper o comida fuera.'
          : `No tengo la categoría «${p.dicho}». Dime otra, por ejemplo hogar o salud.`,
      );
    }
    partes.push({ categoria: p.categoria, monto: p.monto });
  }
  // El más reciente de ese monto: «de los 500» habla de lo que se acaba de registrar.
  const gasto = buscarMovimientos(ctx, l.total === null ? {} : { monto: l.total }, ctx.reloj.hoy()).find(
    (m) => m.tipo === 'gasto',
  );
  if (!gasto) return decir('No encontré ese gasto en los últimos 30 días.');

  const resto = gasto.monto - partes.reduce((s, p) => s + p.monto, 0);
  if (resto < 0) return decir(`Las partes suman más que ese gasto, que fue de ${pesos(gasto.monto)}.`);
  const original = partesDelGasto(ctx, gasto.id)[0];
  if (resto > 0 && original) partes.push({ categoria: original.categoria, monto: resto });
  try {
    return enTransaccion(ctx, () => {
      const r = repartirGasto(ctx, gasto.id, partes);
      const lista = r.partes.map((p) => `${p.nombre} ${pesos(p.monto)}`).join(' · ');
      const hecho = decir(`Repartí ese gasto de ${pesos(gasto.monto)}: ${lista}.`, r.deshacer);
      return vigilar(ctx, 'repartir', hecho, origen);
    });
  } catch (e) {
    if (e instanceof ErrorDominio) return decir(mensajeError(e));
    throw e;
  }
}
