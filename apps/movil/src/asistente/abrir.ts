/**
 * Abrir pantallas y filtrar movimientos hablando (`06 §9.7`). `leerAbrir` (`@cartera/nlu`) dice qué se pidió; aquí se
 * decide la ruta y el filtro. No escribe nada.
 */
import { conDia, diasDelMes, minFecha, partes, type PlainDate } from '@cartera/core';
import { interpretarReglas, leerAbrir, type PantallaVoz } from '@cartera/nlu';
import type { Contexto, FiltroMovimientos } from '../servicios';
import { categoriaDe, type Consulta } from '../servicios/consultas';
import { contextoInterprete } from '../servicios/registrar';

export type DestinoVoz =
  | { readonly clase: 'ruta'; readonly ruta: string }
  | { readonly clase: 'arqueo' | 'me_alcanza' | 'formulario' | 'ajustes' }
  | { readonly clase: 'movimientos'; readonly filtro: FiltroMovimientos }
  | { readonly clase: 'reporte'; readonly desde: PlainDate; readonly hasta: PlainDate }
  /** Se contesta en la plática, como si se hubiera preguntado así. */
  | { readonly clase: 'pregunta'; readonly frase: string };

const RUTAS: Readonly<
  Record<Exclude<PantallaVoz, 'movimientos' | 'arqueo' | 'me_alcanza' | 'formulario' | 'ajustes'>, string>
> = {
  cuentas: '/cuentas',
  cuenta_nueva: '/cuentas/nueva',
  tarjeta_nueva: '/tarjetas/nueva',
  pagos_fijos: '/pagos-fijos',
  pago_fijo_nuevo: '/pagos-fijos/nuevo',
  personas: '/personas',
  tandas: '/tandas',
  suscripciones: '/suscripciones',
  deducciones: '/deducciones',
  estado_cuenta: '/estado-cuenta',
  calendario: '/calendario',
  ingreso: '/ajustes/ingreso',
  tu: '/tu',
  plan: '/plan',
  respaldo: '/respaldo',
  privacidad: '/privacidad',
  ayuda: '/ayuda',
};

export const RESPUESTA_ABRIR = 'Va, te lo abro.';

/** Lo que la ruta sabe abrir (`NavegacionAsistente`); lo que falte cae en `abrirRuta`. */
export interface AbridorVoz {
  readonly alVerMovimientos: (filtro?: FiltroMovimientos) => void;
  readonly alAbrirFormulario: () => void;
  readonly alAbrirArqueo?: (() => void) | undefined;
  readonly alAbrirMeAlcanza?: (() => void) | undefined;
  readonly alAbrirAjustes?: () => void;
  readonly alAbrirRuta?: (ruta: string) => void;
}

/** Abre el destino; `false` si esta pantalla no sabe abrirlo (entonces la app no dice que lo abrió). */
export function abrirDestino(
  d: Exclude<DestinoVoz, { clase: 'pregunta' | 'reporte' }>,
  nav: AbridorVoz,
): boolean {
  switch (d.clase) {
    case 'movimientos':
      nav.alVerMovimientos(d.filtro);
      return true;
    case 'formulario':
      nav.alAbrirFormulario();
      return true;
    case 'arqueo':
      nav.alAbrirArqueo?.();
      return nav.alAbrirArqueo !== undefined;
    case 'me_alcanza':
      nav.alAbrirMeAlcanza?.();
      return nav.alAbrirMeAlcanza !== undefined;
    case 'ajustes':
      nav.alAbrirAjustes?.();
      return nav.alAbrirAjustes !== undefined;
    case 'ruta':
      nav.alAbrirRuta?.(d.ruta);
      return nav.alAbrirRuta !== undefined;
  }
}

export function destinoVoz(ctx: Contexto, texto: string): DestinoVoz | null {
  const a = leerAbrir(texto);
  if (!a) return null;
  if (a.clase === 'pregunta') return a;
  if (a.clase === 'pantalla') {
    switch (a.pantalla) {
      case 'movimientos':
        return { clase: 'movimientos', filtro: {} };
      case 'arqueo':
      case 'me_alcanza':
      case 'formulario':
      case 'ajustes':
        return { clase: a.pantalla };
      default:
        return { clase: 'ruta', ruta: RUTAS[a.pantalla] };
    }
  }
  if (a.clase === 'reporte') {
    const hoy = ctx.reloj.hoy();
    if (a.preguntas.length === 0) return { clase: 'reporte', desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
    const c = leerPeriodo(ctx, a.preguntas);
    return c?.desde && c.hasta && !c.categoria ? { clase: 'reporte', desde: c.desde, hasta: c.hasta } : null;
  }
  const base: FiltroMovimientos =
    a.que === 'gastos' ? { soloGastos: true } : a.que === 'ingresos' ? { sentido: 'entrada' } : {};
  if (a.preguntas.length === 0) return { clase: 'movimientos', filtro: base };
  const c = leerPeriodo(ctx, a.preguntas);
  // Un filtro que no se entendió no se adivina: la frase sigue su camino.
  if (!c) return null;
  const cat = categoriaDe(ctx, c.categoria);
  return {
    clase: 'movimientos',
    filtro: {
      ...base,
      ...(c.desde ? { desde: c.desde } : {}),
      ...(c.hasta ? { hasta: c.hasta } : {}),
      ...(cat ? { categorias: [...cat.slugs] } : {}),
    },
  };
}

const MES_DICHO = /^cuanto gaste (?:de |en )?(?:el mes de )?([a-z]+)(?: (?:de |del )?(20\d\d))?$/;
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** «Septiembre»: el más reciente que ya empezó, hasta hoy si es el mes en curso. */
function mesDicho(frase: string, hoy: PlainDate): { desde: PlainDate; hasta: PlainDate } | null {
  const m = MES_DICHO.exec(frase);
  const mes = MESES.indexOf(m?.[1] ?? '') + 1;
  if (!m || mes === 0) return null;
  const actual = partes(hoy);
  const anio = m[2] ? Number(m[2]) : mes <= actual.mes ? actual.anio : actual.anio - 1;
  const desde = conDia(anio, mes, 1);
  if (desde > hoy) return null;
  return { desde, hasta: minFecha(conDia(anio, mes, diasDelMes(anio, mes)), hoy) };
}

/** Fechas y categoría con la gramática de las consultas de gasto; `null` si ninguna forma se entendió. */
function leerPeriodo(
  ctx: Contexto,
  preguntas: readonly string[],
): {
  desde?: PlainDate | undefined;
  hasta?: PlainDate | undefined;
  categoria?: Consulta['categoria'] | undefined;
} | null {
  const mes = mesDicho(preguntas[0] ?? '', ctx.reloj.hoy());
  if (mes) return mes;
  const contexto = contextoInterprete(ctx);
  for (const p of preguntas) {
    const i = interpretarReglas(p, contexto);
    if (i?.intencion !== 'consultar') continue;
    const c = i.consulta;
    if (c.tipo === 'gasto_total' || c.tipo === 'gasto_por_categoria') return c;
  }
  return null;
}
