/**
 * Abrir pantallas y filtrar movimientos hablando (`06 §9.7`). `leerAbrir` (`@cartera/nlu`) dice qué se pidió; aquí se
 * decide la ruta y el filtro. No escribe nada.
 */
import { interpretarReglas, leerAbrir, type PantallaVoz } from '@cartera/nlu';
import type { Contexto, FiltroMovimientos } from '../servicios';
import { categoriaDe } from '../servicios/consultas';
import { contextoInterprete } from '../servicios/registrar';

export type DestinoVoz =
  | { readonly clase: 'ruta'; readonly ruta: string }
  | { readonly clase: 'arqueo' | 'me_alcanza' | 'formulario' | 'ajustes' }
  | { readonly clase: 'movimientos'; readonly filtro: FiltroMovimientos }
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
  readonly alAbrirArqueo?: () => void;
  readonly alAbrirMeAlcanza?: () => void;
  readonly alAbrirAjustes?: () => void;
  readonly alAbrirRuta?: (ruta: string) => void;
}

/** Abre el destino; `false` si esta pantalla no sabe abrirlo (entonces la app no dice que lo abrió). */
export function abrirDestino(d: Exclude<DestinoVoz, { clase: 'pregunta' }>, nav: AbridorVoz): boolean {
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
  const base: FiltroMovimientos =
    a.que === 'gastos' ? { soloGastos: true } : a.que === 'ingresos' ? { sentido: 'entrada' } : {};
  if (a.preguntas.length === 0) return { clase: 'movimientos', filtro: base };
  const contexto = contextoInterprete(ctx);
  for (const p of a.preguntas) {
    const i = interpretarReglas(p, contexto);
    if (i?.intencion !== 'consultar') continue;
    const c = i.consulta;
    if (c.tipo !== 'gasto_total' && c.tipo !== 'gasto_por_categoria') continue;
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
  // Un filtro que no se entendió no se adivina: la frase sigue su camino.
  return null;
}
