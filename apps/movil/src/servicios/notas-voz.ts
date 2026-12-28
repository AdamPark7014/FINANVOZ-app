import { ErrorDominio } from '@cartera/core';
import { leerAnotar } from '@cartera/nlu';
import { vigilar } from './acciones';
import { enTransaccion, type Contexto } from './contexto';
import { buscarMovimientos } from './correcciones';
import { pesos } from './formato';
import { mensajeError } from './mensajes-error';
import { anotacionesDe, anotarMovimiento, movimientosConEtiqueta, normalizarEtiqueta } from './notas';
import type { ResultadoPlan } from './planear-voz';
import type { OrigenDictado } from './registrar';

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string, deshacer: string | null = null): Respuesta => ({
  resultado: 'plan',
  texto,
  deshacer,
});

/** Notas y etiquetas por voz (`06 §9.10`), sobre lo último que se registró. `null` si la frase no es de esto. */
export function anotarPorVoz(ctx: Contexto, texto: string, origen: OrigenDictado): Respuesta | null {
  const l = leerAnotar(texto);
  if (!l) return null;
  try {
    if (l.accion === 'sumar') return sumar(ctx, normalizarEtiqueta(l.etiqueta));
    const [ultimo] = buscarMovimientos(ctx, { ultimo: true }, ctx.reloj.hoy());
    if (!ultimo) return decir('No encontré un movimiento de los últimos 30 días para anotarlo.');
    const de = `${ultimo.descripcion ?? ultimo.comercio ?? ultimo.categoria ?? 'tu último movimiento'}, ${pesos(ultimo.monto)}`;
    const { etiquetas, nota } = anotacionesDe(ctx, ultimo.id);
    if (l.accion === 'quitar_nota' && nota === null) return decir(`Ese movimiento no tiene nota: ${de}.`);

    return enTransaccion(ctx, () => {
      const hecho = (frase: string, cambios: Parameters<typeof anotarMovimiento>[2]) =>
        vigilar(
          ctx,
          'anotar',
          decir(`${frase}: ${de}.`, anotarMovimiento(ctx, ultimo.id, cambios).deshacer),
          origen,
        );
      if (l.accion === 'nota')
        return hecho(nota === null ? 'Le puse la nota' : 'Cambié la nota', { nota: l.nota });
      if (l.accion === 'quitar_nota') return hecho('Le quité la nota', { nota: null });
      const etiqueta = normalizarEtiqueta(l.etiqueta);
      const tiene = etiquetas.includes(etiqueta);
      if (l.accion === 'poner') {
        return tiene
          ? decir(`Ya tenía la etiqueta «${etiqueta}»: ${de}.`)
          : hecho(`Le puse la etiqueta «${etiqueta}»`, { etiquetas: [...etiquetas, etiqueta] });
      }
      return tiene
        ? hecho(`Le quité la etiqueta «${etiqueta}»`, { etiquetas: etiquetas.filter((e) => e !== etiqueta) })
        : decir(`No tenía la etiqueta «${etiqueta}»: ${de}.`);
    });
  } catch (e) {
    if (e instanceof ErrorDominio) return decir(mensajeError(e));
    throw e;
  }
}

function sumar(ctx: Contexto, etiqueta: string): Respuesta {
  const gastos = movimientosConEtiqueta(ctx, etiqueta).filter((m) => m.sentido === 'salida');
  if (gastos.length === 0) return decir(`No tienes gastos con la etiqueta «${etiqueta}».`);
  const total = gastos.reduce((s, m) => s + m.monto, 0);
  return decir(
    `Llevas ${pesos(total)} con la etiqueta «${etiqueta}», en ${gastos.length === 1 ? 'un movimiento' : `${gastos.length} movimientos`}.`,
  );
}
