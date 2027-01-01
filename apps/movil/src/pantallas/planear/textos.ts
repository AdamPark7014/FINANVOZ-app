import { diferenciaDias, partes, sumarDias, type Centavos } from '@cartera/core';
import {
  mesLargo,
  type ApartadoVista,
  type MovimientoApartadoVista,
  type PresupuestoVista,
  type Pronostico,
} from '../../servicios';
import { cifraEnPalabras, formatearCentavos, type FamiliaCategoria, type NombreIcono } from '../../ui';
import { fechaLarga, type Lectura } from '../analisis/textos';
import { tituloIngresoQueViene } from '../principal/textos';

export const TITULO_TUS_PLANES = 'Más para adelantarte';
export const APOYO_ME_ALCANZA = 'Antes de comprar';
export const TITULO_METAS = 'Metas y apartados';
export const TITULO_PRESUPUESTOS = 'Presupuestos';
export const BTN_NUEVA_META = 'Nueva meta';
export const BTN_NUEVO_PRESUPUESTO = 'Nuevo presupuesto';
export const TEXTO_METAS_VACIO =
  'Junta para algo sin mover el dinero de tu cuenta: lo apartas y deja de contar como libre.';
export const TEXTO_PRESUPUESTOS_VACIO =
  'Ponle un tope a comida, transporte o a todo tu gasto y te digo cuánto te queda por día.';
export const ETIQUETA_PRONOSTICO = 'Cuánto tendrías cada día, estimado';
export const PISTA_PRONOSTICO = 'Desliza hacia arriba o abajo para cambiar de día';
export const NOTA_APROXIMADO = 'Es aproximado: todavía conozco pocas semanas de tus gastos.';
export const NOTA_ESTIMADO = 'Es una estimación con tus pagos, tus ingresos y lo que sueles gastar.';
export const PLAZOS = [30, 60, 90] as const;

/** La frase de la placa; las partes impares son cifras. */
export function partesPronostico(p: Pronostico): string[] {
  const base = p.escenarios.base;
  if (p.estado === 'se_queda_corto') {
    const fecha = fechaLarga(base.primer_negativo ?? base.fecha_minimo);
    return [
      `Ojo: el ${fecha} te quedarías corto. Te llegarían a faltar `,
      formatearCentavos(-base.minimo, 'pesos'),
      '.',
    ];
  }
  if (p.estado === 'justo') {
    const bajo = base.minimo;
    return [
      `Vas justo: el ${fechaLarga(base.fecha_minimo)} bajarías a `,
      formatearCentavos(bajo, 'pesos'),
      '.',
    ];
  }
  return [
    `${p.hoyFalta ? 'El' : 'Vas bien: el'} ${fechaLarga(p.hasta)} tendrías unos `,
    formatearCentavos(base.saldo_final, 'pesos'),
    ...(p.tarjetasDespues > 0
      ? [
          ', sin contar ',
          formatearCentavos(p.tarjetasDespues, 'pesos'),
          ' de tus tarjetas, que se pagan después.',
        ]
      : ['.']),
  ];
}

/** Qué pasa el día elegido (`null` = hoy). */
export function lecturaPronostico(p: Pronostico, elegido: number | null): Lectura {
  if (elegido === null || elegido === 0) {
    return {
      texto: 'Hoy tienes a la mano',
      cifra: formatearCentavos(p.saldo),
      hablado: `Hoy tienes a la mano ${cifraEnPalabras(p.saldo)}`,
    };
  }
  const fecha = sumarDias(p.hoy, elegido);
  const saldo = p.escenarios.base.serie[elegido] ?? 0;
  const dia = fechaLarga(fecha);
  return saldo >= 0
    ? {
        texto: `El ${dia} tendrías`,
        cifra: formatearCentavos(saldo, 'pesos'),
        hablado: `El ${dia} tendrías ${cifraEnPalabras(saldo, 'pesos')}`,
      }
    : {
        texto: `El ${dia} te faltarían`,
        cifra: formatearCentavos(-saldo, 'pesos'),
        hablado: `El ${dia} te faltarían ${cifraEnPalabras(-saldo, 'pesos')}`,
      };
}

/** Lo que entra y sale el día elegido: «Sale internet, $499». Vacío si no hay nada. */
export function eventosDelDia(p: Pronostico, elegido: number | null): { clave: string; texto: string }[] {
  if (elegido === null) return [];
  const fecha = sumarDias(p.hoy, elegido);
  return p.eventos
    .filter((e) => (e.vencido ? elegido === 0 : e.fecha === fecha))
    .map((e, i) => {
      const monto = formatearCentavos(Math.abs(e.monto));
      const texto =
        e.tipo === 'ingreso'
          ? `Entra ${tituloIngresoQueViene(e.concepto).toLowerCase()}, ${monto}`
          : e.tipo === 'tarjeta'
            ? `Pagas ${e.concepto}, ${monto}`
            : e.tipo === 'meses'
              ? `Sale una mensualidad de ${e.concepto}, ${monto}`
              : e.tipo === 'persona'
                ? `Le pagas a ${e.concepto}, ${monto}`
                : `Sale ${e.concepto}, ${monto}`;
      return { clave: `${e.tipo}-${i}`, texto };
    });
}

/** Lo que falta para la meta y cómo llegar. */
export function apoyoMeta(a: ApartadoVista, hoy: ApartadoVista['fechaMeta']): string {
  if (a.meta === null) return 'Apartado, sin meta';
  const cuando = a.fechaMeta
    ? hoy && diferenciaDias(hoy, a.fechaMeta) < 32
      ? `el ${fechaLarga(a.fechaMeta)}`
      : `en ${mesLargo(a.fechaMeta)}${hoy && partes(hoy).anio !== partes(a.fechaMeta).anio ? ` de ${partes(a.fechaMeta).anio}` : ''}`
    : null;
  switch (a.estado) {
    case 'cumplida':
      return 'Ya la juntaste.';
    case 'vencida':
      return `Se pasó la fecha. Te faltan ${formatearCentavos(a.faltante ?? 0)}.`;
    case 'en_camino':
    case 'atrasada':
      return a.aportePorPago !== null
        ? `${a.estado === 'en_camino' ? 'Vas a tiempo' : 'Vas atrasado'}: aparta ${formatearCentavos(a.aportePorPago)} en cada pago para llegar ${cuando ?? ''}`.trim() +
            '.'
        : `Te faltan ${formatearCentavos(a.faltante ?? 0)} para llegar ${cuando ?? ''}`.trim() + '.';
    default:
      return `Te faltan ${formatearCentavos(a.faltante ?? 0)}.`;
  }
}

const PERIODO = { semanal: 'esta semana', quincenal: 'esta quincena', mensual: 'este mes' } as const;

export function tituloPresupuesto(p: PresupuestoVista): string {
  return p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1);
}

/** «Te quedan $820 este mes, unos $90 por día» o cuánto se pasó. */
export function apoyoPresupuesto(p: PresupuestoVista): string {
  if (p.restante < 0) return `Te pasaste ${formatearCentavos(-p.restante)} ${PERIODO[p.periodo]}.`;
  if (p.restante === 0) return `Ya lo usaste todo ${PERIODO[p.periodo]}.`;
  const base = `Te quedan ${formatearCentavos(p.restante)} ${PERIODO[p.periodo]}`;
  if (p.estado === 'va_rapido') return `${base}, pero a este paso no alcanza.`;
  return p.porDia > 0 ? `${base}: unos ${formatearCentavos(p.porDia, 'pesos')} por día.` : `${base}.`;
}

// ——— Crear y cambiar metas ———

export const TITULO_NUEVA_META = 'Nueva meta';
export const INTRO_NUEVA_META = 'El dinero se queda en tu cuenta. Solo deja de contar como libre.';
export const ETIQUETA_NOMBRE_META = '¿Para qué es?';
export const EJEMPLO_NOMBRE_META = 'Viaje a la playa';
export const ETIQUETA_CANTIDAD_META = '¿Cuánto quieres juntar?';
export const AYUDA_CANTIDAD_META = 'Déjalo vacío si solo quieres ir apartando.';
export const PREGUNTA_PLAZO_META = '¿Para cuándo?';
export type PlazoMeta = 'sin' | 'tres' | 'seis' | 'doce' | 'otra';
export const OPCIONES_PLAZO_META: readonly { valor: PlazoMeta; etiqueta: string }[] = [
  { valor: 'sin', etiqueta: 'Sin fecha' },
  { valor: 'tres', etiqueta: 'En 3 meses' },
  { valor: 'seis', etiqueta: 'En 6 meses' },
  { valor: 'doce', etiqueta: 'En un año' },
  { valor: 'otra', etiqueta: 'Otra fecha' },
];
export const ETIQUETA_FECHA_META = 'Fecha';
export const AYUDA_FECHA_META = 'Día, mes y año.';
export const BTN_GUARDAR_META = 'Guardar meta';
export const ERROR_NOMBRE_META = 'Ponle un nombre para reconocerla.';
export const ERROR_NOMBRE_REPETIDO = 'Ya tienes otra con ese nombre. Ponle uno distinto.';
export const ERROR_FECHA_META = 'No entendí la fecha. Escríbela así: 15/08/2027.';
export const ERROR_FECHA_PASADA = 'Esa fecha ya pasó. Elige una más adelante.';
export const ERROR_GUARDAR_PLAN = 'No se pudo guardar. Inténtalo otra vez.';
export const ERROR_MONTO_PLAN = 'Escribe un monto mayor a $0.';
export const confirmacionMetaNueva = (nombre: string) =>
  `Listo: creé «${nombre}». ¿Apartas algo para empezar?`;

export const BTN_APARTAR = 'Apartar';
export const BTN_SACAR = 'Sacar';
export const BTN_CAMBIAR_META = 'Cambiar';
export const BTN_CERRAR_META = 'Cerrar y liberar el dinero';
export const BTN_CANCELAR_PLAN = 'Cancelar';
export const BTN_GUARDAR_CAMBIOS = 'Guardar cambios';
export const BTN_DESHACER_PLAN = 'Deshacer';
export const LISTO_CAMBIOS = 'Listo: guardé los cambios.';
export const LISTO_DESHECHO = 'Listo: quedó como estaba.';
export const ETIQUETA_CUANTO_APARTAR = '¿Cuánto apartas?';
export const ETIQUETA_CUANTO_SACAR = '¿Cuánto sacas?';
export const ayudaApartar = (libre: Centavos) => `Hoy tienes ${formatearCentavos(libre)} libres.`;
export const ayudaSacar = (saldo: Centavos) => `Llevas ${formatearCentavos(saldo)} apartados.`;
export const noAlcanzaApartar = (maximo: Centavos) =>
  maximo > 0
    ? `Hoy puedes apartar hasta ${formatearCentavos(maximo)}. Lo demás ya tiene destino.`
    : 'Hoy no te queda dinero libre para apartar.';
export const noAlcanzaSacar = (maximo: Centavos) =>
  `Aquí llevas ${formatearCentavos(maximo)}. Saca eso o menos.`;
export const confirmacionApartar = (monto: Centavos, nombre: string) =>
  `Listo: aparté ${formatearCentavos(monto)} para «${nombre}».`;
export const confirmacionSacar = (monto: Centavos, nombre: string) =>
  `Listo: saqué ${formatearCentavos(monto)} de «${nombre}». Ya cuenta como libre.`;
export const textoCerrarMeta = (nombre: string, saldo: Centavos) =>
  saldo > 0
    ? `¿Cierro «${nombre}»? Los ${formatearCentavos(saldo)} vuelven a contar como dinero libre.`
    : `¿Cierro «${nombre}»? Todavía no tiene dinero apartado.`;
export const confirmacionMetaCerrada = (nombre: string, liberado: Centavos) =>
  liberado > 0
    ? `Listo: cerré «${nombre}» y liberé ${formatearCentavos(liberado)}.`
    : `Listo: cerré «${nombre}».`;
export const TEXTO_META_NO_ENCONTRADA = 'Esa meta ya no existe. Regresa a Plan para ver las que tienes.';
export const TITULO_MOVIMIENTOS_META = 'Lo que has apartado';
export const TEXTO_META_SIN_MOVIMIENTOS = 'Todavía nada. Lo que apartes o saques sale aquí.';

/** La frase de la placa de una meta; las impares son cifras. */
export function partesMeta(a: ApartadoVista): string[] {
  return a.meta === null
    ? [`${a.nombre}: tienes `, formatearCentavos(a.saldo), ' apartados.']
    : [`${a.nombre}: llevas `, formatearCentavos(a.saldo), ' de ', formatearCentavos(a.meta), '.'];
}

export function textoMovimientoMeta(m: MovimientoApartadoVista): string {
  if (m.esReversa) return 'Deshiciste un cambio';
  if (m.origen === 'regla') return 'Se apartó solo';
  return m.monto > 0 ? 'Apartaste' : 'Sacaste';
}

// ——— Crear y cambiar presupuestos ———

export const TITULO_NUEVO_PRESUPUESTO = 'Nuevo presupuesto';
export const INTRO_NUEVO_PRESUPUESTO = 'Es un tope para no pasarte. No mueve ni aparta tu dinero.';
export const PREGUNTA_PARA_QUE = '¿Para qué?';
interface OpcionParaQue {
  readonly valor: string;
  readonly etiqueta: string;
  readonly icono?: NombreIcono;
  readonly familia?: FamiliaCategoria;
  readonly slug?: string;
}
export const OPCIONES_PARA_QUE: readonly OpcionParaQue[] = [
  { valor: 'todo', etiqueta: 'Todo mi gasto', icono: 'grafica', familia: 'super' },
  { valor: 'comida', etiqueta: 'Comida', icono: 'cubiertos', familia: 'comidaFuera' },
  { valor: 'super', etiqueta: 'Súper', slug: 'super' },
  { valor: 'comida_fuera', etiqueta: 'Comida fuera', slug: 'comida_fuera' },
  { valor: 'antojos', etiqueta: 'Antojos', slug: 'antojos' },
  { valor: 'movilidad', etiqueta: 'Transporte y gasolina', icono: 'coche', familia: 'transporte' },
  { valor: 'gasolina', etiqueta: 'Gasolina', slug: 'gasolina' },
  { valor: 'casa', etiqueta: 'Casa', icono: 'casa', familia: 'casa' },
  { valor: 'entretenimiento', etiqueta: 'Entretenimiento', slug: 'entretenimiento' },
  { valor: 'ropa', etiqueta: 'Ropa', slug: 'ropa' },
  { valor: 'salud', etiqueta: 'Salud', slug: 'salud' },
];
export const PREGUNTA_PERIODO = '¿Para cada cuánto?';
export const OPCIONES_PERIODO: readonly { valor: PresupuestoVista['periodo']; etiqueta: string }[] = [
  { valor: 'semanal', etiqueta: 'Semana' },
  { valor: 'quincenal', etiqueta: 'Quincena' },
  { valor: 'mensual', etiqueta: 'Mes' },
];
export const ETIQUETA_LIMITE = '¿De cuánto?';
export const AYUDA_LIMITE = 'Lo más que quieres gastar en ese tiempo.';
export const BTN_GUARDAR_PRESUPUESTO = 'Guardar presupuesto';
export const ERROR_PARA_QUE = 'Elige para qué es el presupuesto.';
export const ERROR_LIMITE = 'Escribe un tope mayor a $0.';
const CADA = { semanal: 'a la semana', quincenal: 'a la quincena', mensual: 'al mes' } as const;
export const notaReemplazo = (p: PresupuestoVista) =>
  `Ya tienes uno de ${formatearCentavos(p.limite)} ${CADA[p.periodo]}. Este lo reemplaza.`;
export const confirmacionPresupuesto = (p: PresupuestoVista) =>
  `Listo: ${p.nombre}, hasta ${formatearCentavos(p.limite)} ${CADA[p.periodo]}.`;
export const confirmacionPresupuestoQuitado = (titulo: string) =>
  `Listo: quité el presupuesto de ${titulo.toLowerCase()}.`;
export const BTN_QUITAR_PRESUPUESTO = 'Quitar presupuesto';
export const TEXTO_QUITAR_PRESUPUESTO = '¿Lo quito? Tus gastos se quedan como están.';
export const TEXTO_PRESUPUESTO_NO_ENCONTRADO =
  'Ese presupuesto ya no existe. Regresa a Plan para ver los que tienes.';

/** La frase de la placa de un presupuesto; las impares son cifras. */
export function partesPresupuesto(p: PresupuestoVista): string[] {
  return [
    `${tituloPresupuesto(p)}: llevas `,
    formatearCentavos(p.gastado),
    ' de ',
    formatearCentavos(p.tope),
    ` ${PERIODO[p.periodo]}.`,
  ];
}
