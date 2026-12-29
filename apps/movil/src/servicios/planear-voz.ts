import { ErrorDominio, partes, sumarDias, type Centavos, type PlainDate } from '@cartera/core';
import type { Interpretacion } from '@cartera/nlu';
import {
  apartar,
  buscarApartados,
  cambiarApartado,
  crearApartado,
  crearReglaIngreso,
  listarApartados,
  obtenerApartado,
  retirarApartado,
  type AplicacionRegla,
  type ApartadoVista,
} from './apartados';
import { categoriaDe, type Consulta, type LineaConsulta, type RespuestaConsulta } from './consultas';
import { enTransaccion, type Contexto } from './contexto';
import { deshacer } from './deshacer';
import { etiquetaDiaMes, pesos } from './formato';
import { obtenerHoy } from './hoy';
import { listarDeudas, obtenerPatrimonio, planDeDeudas, pronosticar } from './planeacion';
import {
  fijarPresupuesto,
  listarPresupuestos,
  pasarDePresupuestoAApartado,
  presupuestoDe,
  type PresupuestoVista,
} from './presupuestos';
import { queAparto } from './que-aparto';

/**
 * Lo que se planea hablando (`06 §9.6`): apartar, metas, reglas de ingreso, presupuestos y las preguntas sobre ellos.
 * Todo es virtual y se deshace, así que se aplica sin confirmar. Las cifras salen de los servicios (regla 4) y la
 * respuesta se arma después de escribir: nunca dice que algo quedó si no quedó.
 */

type Ajuste = Extract<Interpretacion, { intencion: 'configurar' }>['ajuste'];
const TIPOS_PLAN = [
  'apartar',
  'sacar_apartado',
  'meta',
  'regla_apartado',
  'presupuesto',
  'mover_presupuesto',
  'aviso_presupuesto',
] as const;
export type AjustePlan = Extract<Ajuste, { tipo: (typeof TIPOS_PLAN)[number] }>;

export function esAjustePlan(a: Ajuste): a is AjustePlan {
  return (TIPOS_PLAN as readonly string[]).includes(a.tipo);
}

export type ResultadoPlan =
  /** `deshacer: null`: no se escribió nada y el texto dice por qué. */
  | { readonly resultado: 'plan'; readonly texto: string; readonly deshacer: string | null }
  | {
      readonly resultado: 'aclarar';
      readonly motivo: 'referencia_ambigua';
      readonly pregunta: string;
      readonly opciones: readonly string[];
      readonly texto: string;
    };

const plan = (texto: string, token: string | null = null): ResultadoPlan => ({
  resultado: 'plan',
  texto,
  deshacer: token,
});

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NOMBRE_AHORRO = 'Ahorro';

/** Los mensajes de `ErrorDominio` son para desarrolladores: aquí se dice lo que la persona necesita saber. */
const ERRORES: Readonly<Record<string, string>> = {
  fecha_invalida: 'Esa fecha ya pasó. Dime para cuándo la quieres.',
  apartado_repetido: 'Ya tienes una meta con ese nombre.',
  regla_repetida: 'Ya tienes esa regla activa.',
  presupuesto_invalido:
    'No puedo ponerle presupuesto a eso. Prueba con comida, transporte o entretenimiento.',
};

type Destino = { readonly id: string; readonly nuevo: string | null };

/** La meta o el sobre que nombró. Sin nombre, el único que hay; si no existe, se crea un sobre. */
function destino(ctx: Contexto, nombre: string | undefined, texto: string): Destino | ResultadoPlan {
  const candidatos =
    nombre === undefined
      ? listarApartados(ctx).apartados.map((a) => ({ id: a.id, nombre: a.nombre }))
      : buscarApartados(ctx, nombre);
  const [unico, ...otros] = candidatos;
  if (unico && otros.length === 0) return { id: unico.id, nuevo: null };
  if (unico) {
    return {
      resultado: 'aclarar',
      motivo: 'referencia_ambigua',
      pregunta: '¿Para cuál?',
      opciones: candidatos.slice(0, 4).map((c) => c.nombre),
      texto,
    };
  }
  const c = crearApartado(ctx, { tipo: 'sobre', nombre: mayuscula(nombre ?? NOMBRE_AHORRO) });
  return { id: c.apartadoId, nuevo: c.deshacer };
}

const tokens = (...t: readonly (string | null)[]) => t.filter((x) => x !== null).join(',');

function sinLibre(maximo: Centavos): string {
  return maximo > 0
    ? `No aparté nada: hoy solo tienes ${pesos(maximo)} libres.`
    : 'No aparté nada: hoy no te queda dinero libre.';
}

const PERIODO = { semanal: 'a la semana', quincenal: 'a la quincena', mensual: 'al mes' } as const;

function sinPresupuesto(ctx: Contexto, categoria: string): ResultadoPlan {
  const nombre = nombreCategoria(ctx, categoria);
  return plan(
    `Todavía no tienes presupuesto de ${nombre}. Dime, por ejemplo, «ponme un presupuesto de 3 mil para ${nombre}».`,
  );
}

function nombreCategoria(ctx: Contexto, categoria: string): string {
  if (categoria === 'todo') return 'todo tu gasto';
  return (categoriaDe(ctx, categoria as Consulta['categoria'])?.nombre ?? categoria).toLowerCase();
}

function restantePresupuesto(p: PresupuestoVista): string {
  return p.restante >= 0
    ? `Llevas ${pesos(p.gastado)} y te quedan ${pesos(p.restante)}.`
    : `Llevas ${pesos(p.gastado)}: ya te pasaste ${pesos(-p.restante)}.`;
}

export function aplicarPlan(
  ctx: Contexto,
  a: AjustePlan,
  frase: { readonly texto: string; readonly origen: 'voz' | 'texto' },
): ResultadoPlan {
  try {
    return enTransaccion(ctx, () => aplicar(ctx, a, frase));
  } catch (error) {
    const texto = error instanceof ErrorDominio ? ERRORES[error.codigo] : undefined;
    if (texto === undefined) throw error;
    return plan(texto);
  }
}

function aplicar(
  ctx: Contexto,
  a: AjustePlan,
  frase: { readonly texto: string; readonly origen: 'voz' | 'texto' },
): ResultadoPlan {
  switch (a.tipo) {
    case 'apartar': {
      const d = destino(ctx, a.nombre, frase.texto);
      if ('resultado' in d) return d;
      const r = apartar(ctx, { apartadoId: d.id, monto: a.monto, origen: frase.origen });
      if (r.resultado === 'no_alcanza') {
        if (d.nuevo) deshacer(ctx, d.nuevo);
        return plan(sinLibre(r.maximo));
      }
      return plan(
        `Aparté ${pesos(r.monto)} para ${r.nombre}. Llevas ${pesos(r.saldo)}. Siguen en tu cuenta, solo ya no cuentan como libres.`,
        tokens(r.deshacer, d.nuevo),
      );
    }
    case 'sacar_apartado': {
      const [unico, ...otros] = buscarApartados(ctx, a.nombre);
      if (!unico) return plan(`No encontré una meta que se llame «${a.nombre}».`);
      if (otros.length > 0) return plan('Tienes varias metas parecidas. Dime el nombre completo.');
      const r = retirarApartado(ctx, { apartadoId: unico.id, monto: a.monto, origen: frase.origen });
      return r.resultado === 'no_alcanza'
        ? plan(`No saqué nada: en ${r.nombre} llevas ${pesos(r.maximo)}.`)
        : plan(
            `Regresé ${pesos(r.monto)} de ${r.nombre} a tu dinero libre. Quedan ${pesos(r.saldo)}.`,
            r.deshacer,
          );
    }
    case 'meta':
      return ponerMeta(ctx, a);
    case 'regla_apartado': {
      const d = destino(ctx, a.nombre, frase.texto);
      if ('resultado' in d) return d;
      const r = crearReglaIngreso(ctx, {
        apartadoId: d.id,
        accion:
          a.porcentaje !== undefined
            ? { tipo: 'porcentaje', bp: a.porcentaje * 100 }
            : { tipo: 'monto', monto: a.monto ?? 0 },
        ...(a.alcance ? { alcance: a.alcance } : {}),
      });
      return plan(`${r.frase} Si no alcanza, aparto lo que se pueda y te digo.`, tokens(r.deshacer, d.nuevo));
    }
    case 'presupuesto': {
      const r = fijarPresupuesto(ctx, {
        categoria: a.categoria,
        periodo: a.periodo ?? 'mensual',
        limite: a.monto,
      });
      const p = r.presupuesto;
      const de = p.categoria === 'todo' ? 'para todo tu gasto' : `de ${p.nombre.toLowerCase()}`;
      return plan(
        `Tu presupuesto ${de} es de ${pesos(p.limite)} ${PERIODO[p.periodo]}. ${restantePresupuesto(p)}`,
        r.deshacer,
      );
    }
    case 'mover_presupuesto': {
      const p = presupuestoDe(ctx, a.categoria);
      if (!p) return sinPresupuesto(ctx, a.categoria);
      const d = destino(ctx, a.nombre, frase.texto);
      if ('resultado' in d) return d;
      const r = pasarDePresupuestoAApartado(ctx, {
        presupuestoId: p.id,
        apartadoId: d.id,
        monto: a.monto,
        origen: frase.origen,
      });
      if (r.resultado === 'no_alcanza') {
        if (d.nuevo) deshacer(ctx, d.nuevo);
        return plan(
          r.por === 'libre'
            ? sinLibre(r.maximo)
            : `No pasé nada: a tu presupuesto de ${p.nombre.toLowerCase()} le quedan ${pesos(r.maximo)}.`,
        );
      }
      return plan(
        `Pasé ${pesos(r.monto)} de tu presupuesto de ${p.nombre.toLowerCase()} a ${r.apartado}. Te quedan ${pesos(r.presupuesto.restante)} para gastar ahí y llevas ${pesos(r.saldo)} apartados.`,
        tokens(r.deshacer, d.nuevo),
      );
    }
    case 'aviso_presupuesto': {
      const p = presupuestoDe(ctx, a.categoria);
      if (!p) return sinPresupuesto(ctx, a.categoria);
      return plan(
        `Te aviso en Inicio cuando tu presupuesto de ${p.nombre.toLowerCase()} esté por agotarse. ${restantePresupuesto(p)}`,
      );
    }
  }
}

function ponerMeta(ctx: Contexto, a: Extract<AjustePlan, { tipo: 'meta' }>): ResultadoPlan {
  const nombre = mayuscula(a.nombre ?? NOMBRE_AHORRO);
  const [existente, ...otros] = buscarApartados(ctx, nombre);
  let id: string;
  let token: string;
  if (existente && otros.length === 0) {
    id = existente.id;
    token = cambiarApartado(ctx, id, { meta: a.monto, ...(a.fecha ? { fechaMeta: a.fecha } : {}) }).deshacer;
  } else {
    const c = crearApartado(ctx, {
      tipo: 'meta',
      nombre,
      meta: a.monto,
      ...(a.fecha ? { fechaMeta: a.fecha } : {}),
    });
    id = c.apartadoId;
    token = c.deshacer;
  }
  const m = obtenerApartado(ctx, id);
  const cuando = m.fechaMeta ? ` para el ${etiquetaDiaMes(m.fechaMeta)}` : '';
  return plan(`Meta ${m.nombre}: ${pesos(a.monto)}${cuando}.${siguientePaso(m)}`, token);
}

function siguientePaso(m: ApartadoVista): string {
  if (m.estado === 'cumplida') return ' Ya la juntaste.';
  if (m.aportePorPago !== null && m.aportePorPago > 0) {
    return ` Apartando ${pesos(m.aportePorPago)} de cada pago llegas a tiempo.`;
  }
  return m.saldo > 0 ? ` Llevas ${pesos(m.saldo)}.` : '';
}

// ——— Preguntas ———

export const CONSULTAS_PLAN = [
  'libre_hasta_ingreso',
  'apartados',
  'presupuestos',
  'pronostico',
  'patrimonio',
  'autonomia',
  'plan_deudas',
] as const;
export type ConsultaPlan = (typeof CONSULTAS_PLAN)[number];

function respuesta(
  plantilla: ConsultaPlan,
  texto: string,
  lineas: readonly LineaConsulta[] = [],
): RespuestaConsulta {
  return { plantilla, texto, lineas, filtro: {} };
}

/** «3 meses y 10 días», «25 días». */
function duracion(dias: number): string {
  const anios = Math.floor(dias / 365);
  const meses = Math.floor((dias % 365) / 30);
  const partesDichas =
    anios > 0
      ? [`${anios} ${anios === 1 ? 'año' : 'años'}`, ...(meses > 0 ? [mesesDichos(meses)] : [])]
      : meses > 0
        ? [mesesDichos(meses), ...(dias % 30 > 0 ? [diasDichos(dias % 30)] : [])]
        : [diasDichos(dias)];
  return partesDichas.join(' y ');
}
const mesesDichos = (n: number) => (n === 1 ? '1 mes' : `${n} meses`);
const diasDichos = (n: number) => (n === 1 ? '1 día' : `${n} días`);

const APROXIMADO = ' Es aproximado: todavía conozco pocas semanas de tus gastos.';

function finDeMes(hoy: PlainDate): PlainDate {
  const { mes } = partes(hoy);
  let fecha = hoy;
  while (partes(sumarDias(fecha, 1)).mes === mes) fecha = sumarDias(fecha, 1);
  return fecha;
}

export function responderPlan(ctx: Contexto, c: Consulta & { tipo: ConsultaPlan }): RespuestaConsulta {
  switch (c.tipo) {
    case 'libre_hasta_ingreso': {
      const v = obtenerHoy(ctx);
      if (v.estado === 'sin_ingreso' || !v.proximoIngreso) {
        return respuesta(c.tipo, 'Dime cada cuándo te pagan y te digo cuánto puedes gastar hasta entonces.');
      }
      const tu = `tu ${v.proximoIngreso.concepto}, el ${etiquetaDiaMes(v.proximoIngreso.fecha)}`;
      return respuesta(
        c.tipo,
        v.libre < 0
          ? `Te faltan ${pesos(v.faltante)} para cubrir ${queAparto(v.desglose, v.colchon, `antes de tu ${v.proximoIngreso.concepto}`)}.`
          : `Hasta ${tu}, puedes gastar ${pesos(v.libre)}. Ya descontado lo que tienes que pagar y tu colchón.`,
      );
    }
    case 'apartados':
      return metas(ctx, c.apartado);
    case 'presupuestos': {
      if (c.categoria !== undefined) {
        const p = presupuestoDe(ctx, c.categoria);
        if (!p) return respuesta(c.tipo, textoDe(sinPresupuesto(ctx, c.categoria)));
        return respuesta(
          c.tipo,
          `${p.nombre}: ${pesos(p.tope)} ${PERIODO[p.periodo]}. ${restantePresupuesto(p)}`,
        );
      }
      const todos = listarPresupuestos(ctx);
      if (todos.length === 0) {
        return respuesta(
          c.tipo,
          'Todavía no tienes presupuestos. Dime, por ejemplo, «no quiero gastar más de 3 mil en comida al mes».',
        );
      }
      const mal = todos.filter((p) => p.estado === 'excedido' || p.estado === 'por_agotarse').length;
      return respuesta(
        c.tipo,
        mal === 0
          ? 'Vas bien con tus presupuestos.'
          : mal === 1
            ? 'Un presupuesto necesita atención.'
            : `${mal} presupuestos necesitan atención.`,
        todos.map((p) => ({
          etiqueta: p.nombre,
          valor:
            p.restante >= 0
              ? `quedan ${pesos(p.restante)} de ${pesos(p.tope)}`
              : `${pesos(-p.restante)} de más`,
        })),
      );
    }
    case 'pronostico':
      return cierre(ctx, c.hasta);
    case 'patrimonio': {
      const p = obtenerPatrimonio(ctx);
      const neto =
        p.neto >= 0 ? `Tu patrimonio es de ${pesos(p.neto)}` : `Debes ${pesos(-p.neto)} más de lo que tienes`;
      const viejo = p.tienes.some((l) => l.porActualizar) || p.debes.some((l) => l.porActualizar);
      return respuesta(
        c.tipo,
        `${neto}: tienes ${pesos(p.activos)} y debes ${pesos(p.pasivos)}.${viejo ? ' Hay valores de hace más de seis meses; conviene actualizarlos.' : ''}`,
      );
    }
    case 'autonomia': {
      const { autonomia: a } = obtenerPatrimonio(ctx);
      if (a.dias === null) {
        return respuesta(
          c.tipo,
          'Todavía no conozco cuánto gastas al mes. Registra tus gastos una semana y te lo digo.',
        );
      }
      if (a.disponible <= 0) {
        return respuesta(c.tipo, 'Hoy lo que debes es igual o más que lo que tienes: no habría margen.');
      }
      const esencial =
        a.diasEsencial !== null && a.diasEsencial > a.dias
          ? ` Solo con lo esencial, ${duracion(a.diasEsencial)}.`
          : '';
      return respuesta(
        c.tipo,
        `Sin ingresos te alcanzaría para ${duracion(a.dias)}, gastando ${pesos(a.gastoMensual)} al mes.${esencial}${a.suficiente ? '' : APROXIMADO}`,
        [
          { etiqueta: 'Disponible, ya sin lo que debes', valor: pesos(a.disponible) },
          { etiqueta: 'Gastas al mes', valor: pesos(a.gastoMensual) },
          { etiqueta: 'De eso, esencial', valor: pesos(a.gastoMensualEsencial) },
        ],
      );
    }
    case 'plan_deudas':
      return deudas(ctx);
  }
}

const textoDe = (r: ResultadoPlan) => ('pregunta' in r ? r.pregunta : r.texto);

function metas(ctx: Contexto, nombre: string | undefined): RespuestaConsulta {
  const { apartados, total } = listarApartados(ctx);
  if (nombre !== undefined) {
    const ids = new Set(buscarApartados(ctx, nombre).map((a) => a.id));
    const suyas = apartados.filter((a) => ids.has(a.id));
    const [m] = suyas;
    if (!m) return respuesta('apartados', `No encontré una meta que se llame «${nombre}».`);
    if (suyas.length === 1) {
      const falta =
        m.faltante !== null && m.faltante > 0
          ? ` de ${pesos(m.meta ?? 0)}; te faltan ${pesos(m.faltante)}`
          : '';
      return respuesta(
        'apartados',
        `En ${m.nombre} llevas ${pesos(m.saldo)}${falta}.${siguientePasoMeta(m)}`,
      );
    }
    return respuesta('apartados', 'Tienes varias parecidas:', suyas.map(lineaMeta));
  }
  if (apartados.length === 0) {
    return respuesta(
      'apartados',
      'Todavía no apartas nada. Dime, por ejemplo, «quiero juntar 20 mil para un viaje en diciembre».',
    );
  }
  return respuesta('apartados', `Llevas ${pesos(total)} apartados.`, apartados.map(lineaMeta));
}

const lineaMeta = (m: ApartadoVista): LineaConsulta => ({
  etiqueta: m.nombre,
  valor: m.meta === null ? pesos(m.saldo) : `${pesos(m.saldo)} de ${pesos(m.meta)}`,
});

function siguientePasoMeta(m: ApartadoVista): string {
  const cuando = m.fechaMeta ? ` para el ${etiquetaDiaMes(m.fechaMeta)}` : '';
  switch (m.estado) {
    case 'cumplida':
      return ' Ya la juntaste.';
    case 'vencida':
      return ' La fecha ya llegó; dime una nueva si quieres seguir.';
    case 'en_camino':
    case 'atrasada':
      return m.aportePorPago !== null && m.aportePorPago > 0
        ? ` ${m.estado === 'atrasada' ? 'Vas atrasado' : 'Vas bien'}: con ${pesos(m.aportePorPago)} de cada pago llegas${cuando}.`
        : '';
    default:
      return '';
  }
}

/** «¿Cómo voy a cerrar el mes?»: los tres escenarios de E20, sin prometer ninguno. */
function cierre(ctx: Contexto, pedida: PlainDate | undefined): RespuestaConsulta {
  const hoy = ctx.reloj.hoy();
  const limite = sumarDias(hoy, 365);
  // En el último día del mes, «fin de mes» es el del que sigue.
  let hasta = pedida ?? finDeMes(hoy);
  if (hasta <= hoy) hasta = finDeMes(sumarDias(hoy, 1));
  if (hasta > limite) hasta = limite;
  let dias = 1;
  while (sumarDias(hoy, dias) < hasta) dias++;
  const p = pronosticar(ctx, dias);
  const base = p.escenarios.base;
  const dia = etiquetaDiaMes(hasta);
  const texto =
    base.primer_negativo !== null
      ? `Al ritmo que vas, el dinero se te acaba el ${etiquetaDiaMes(base.primer_negativo)}.`
      : `Al ritmo que vas, llegas al ${dia} con unos ${pesos(base.saldo_final)}.`;
  const cuidado =
    base.primer_negativo === null && p.estado === 'justo'
      ? ' Vas justo: si algo sale peor, puede no alcanzar.'
      : '';
  const despues =
    base.primer_negativo === null && p.tarjetasDespues > 0
      ? ` Sin contar ${pesos(p.tarjetasDespues)} de tus tarjetas, que se pagan después.`
      : '';
  return respuesta('pronostico', `${texto}${despues}${cuidado}${p.suficiente ? '' : APROXIMADO}`, [
    { etiqueta: 'Si gastas de más', valor: pesos(p.escenarios.conservador.saldo_final) },
    { etiqueta: 'Como vas', valor: pesos(base.saldo_final) },
    { etiqueta: 'Si gastas menos', valor: pesos(p.escenarios.optimista.saldo_final) },
  ]);
}

/** El orden de pago con más ahorro (E22), con lo que hoy queda libre como pago mensual de referencia. */
function deudas(ctx: Contexto): RespuestaConsulta {
  const lista = listarDeudas(ctx);
  if (lista.length === 0) return respuesta('plan_deudas', 'No tienes deudas registradas.');
  const total = lista.reduce((s, d) => s + d.saldo, 0);
  const orden = [...lista].sort(
    (a, b) => (b.tasaAnualBp ?? Infinity) - (a.tasaAnualBp ?? Infinity) || a.saldo - b.saldo,
  );
  const primera = orden[0]?.nombre ?? '';
  const sinTasa = lista.filter((d) => d.tasaAnualBp === null);
  const pago = Math.ceil(total / 12);
  const doce = planDeDeudas(ctx, pago).estrategias.avalancha;
  const cuanto =
    doce.estado === 'termina' && doce.meses !== null && sinTasa.length === 0
      ? ` Pagando ${pesos(pago)} al mes terminas en ${mesesDichos(doce.meses)}.`
      : '';
  const falta =
    sinTasa.length > 0
      ? ` Me falta la tasa de ${sinTasa.map((d) => d.nombre).join(' y ')} para decirte cuántos intereses son.`
      : '';
  return respuesta(
    'plan_deudas',
    `Debes ${pesos(total)}. ${lista.length > 1 ? `Para pagar menos intereses, primero ${primera}.` : ''}${cuanto}${falta}`.trim(),
    orden.map((d) => ({ etiqueta: d.nombre, valor: pesos(d.saldo) })),
  );
}

/** «Aparté $1,300 para Viaje.», dicho al registrar el ingreso; con lo que no alcanzó, también se dice. */
export function textoReglasAplicadas(aplicadas: readonly AplicacionRegla[]): string {
  return aplicadas
    .map((r) => {
      if (r.monto === 0) return `No alcanzó para apartar ${pesos(r.pedido)} para ${r.nombre}.`;
      const parcial =
        r.monto < r.pedido ? ` de los ${pesos(r.pedido)} de tu regla: es lo que había libre` : '';
      return `Aparté ${pesos(r.monto)} para ${r.nombre}${parcial}.`;
    })
    .join(' ');
}
