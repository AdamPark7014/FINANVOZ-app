/**
 * «Abre mis tarjetas», «llévame a ajustes», «muéstrame mis gastos de comida de esta semana» (docs/06-NLU.md §9.7).
 * Se lee en el teléfono después del nivel 0 y nunca va a la nube si coincide. Solo frases completas: lo que sobra da
 * `null`. No abre nada: dice qué se pidió y la app decide la ruta.
 */

export const PANTALLAS_VOZ = [
  'movimientos',
  'cuentas',
  'cuenta_nueva',
  'tarjeta_nueva',
  'pagos_fijos',
  'pago_fijo_nuevo',
  'personas',
  'tandas',
  'suscripciones',
  'deducciones',
  'estado_cuenta',
  'calendario',
  'arqueo',
  'me_alcanza',
  'ingreso',
  'formulario',
  'tu',
  'ajustes',
  'plan',
  'respaldo',
  'privacidad',
  'ayuda',
] as const;
export type PantallaVoz = (typeof PANTALLAS_VOZ)[number];

export type Abrir =
  | { readonly clase: 'pantalla'; readonly pantalla: PantallaVoz }
  /** Movimientos con filtro; `periodo` es una pregunta que el nivel 0 lee para sacar fechas y categoría. */
  | {
      readonly clase: 'movimientos';
      readonly que: 'gastos' | 'ingresos' | 'todo';
      readonly preguntas: readonly string[];
    }
  /** Reporte de un periodo; sin `preguntas`, el mes en curso. */
  | { readonly clase: 'reporte'; readonly preguntas: readonly string[] }
  /** Lo que se contesta en la plática: se interpreta como si se hubiera preguntado. */
  | { readonly clase: 'pregunta'; readonly frase: string };

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const CORTESIA = /^(?:(?:oye|por favor|puedes|podrias|me puedes) )+| (?:por favor|porfa|gracias)$/g;
const VERBO =
  /^(?:abre|abreme|abrir|muestrame|muestra|mostrar|mostrarme|ensename|ensenarme|llevame a|llevarme a|ve a|vamos a|ir a|vete a|entra a|entra en|metete a|mandame a|pasame a|regresame a|pasame|ponme|checar|checa|revisar|revisa|quiero ver|quisiera ver|dejame ver|dejame checar|quiero ir a|ver) (.+)$/;
const ARTICULO =
  /^(?:(?:la|el) (?:pantalla|seccion|apartado|pestana) (?:de|del) )?(?:(?:mis|mi|las|los|la|el) )?/;

const PANTALLAS: Readonly<Record<string, PantallaVoz>> = {
  movimientos: 'movimientos',
  historial: 'movimientos',
  cuentas: 'cuentas',
  tarjetas: 'cuentas',
  'cuenta nueva': 'cuenta_nueva',
  'nueva cuenta': 'cuenta_nueva',
  'tarjeta nueva': 'tarjeta_nueva',
  'nueva tarjeta': 'tarjeta_nueva',
  'pagos fijos': 'pagos_fijos',
  'pago fijo nuevo': 'pago_fijo_nuevo',
  'nuevo pago fijo': 'pago_fijo_nuevo',
  personas: 'personas',
  tandas: 'tandas',
  tanda: 'tandas',
  suscripciones: 'suscripciones',
  deducciones: 'deducciones',
  'deducciones de impuestos': 'deducciones',
  'mis datos': 'tu',
  opciones: 'ajustes',
  avisos: 'ajustes',
  'recibos y pagos fijos': 'pagos_fijos',
  'estado de cuenta': 'estado_cuenta',
  'estados de cuenta': 'estado_cuenta',
  calendario: 'calendario',
  'calendario de pagos': 'calendario',
  arqueo: 'arqueo',
  'conteo de efectivo': 'arqueo',
  'me alcanza': 'me_alcanza',
  simulador: 'me_alcanza',
  ingreso: 'ingreso',
  sueldo: 'ingreso',
  formulario: 'formulario',
  perfil: 'tu',
  ajustes: 'ajustes',
  configuracion: 'ajustes',
  plan: 'plan',
  planes: 'plan',
  respaldo: 'respaldo',
  respaldos: 'respaldo',
  privacidad: 'privacidad',
  ayuda: 'ayuda',
};

const PREGUNTAS: Readonly<Record<string, string>> = {
  metas: '¿cómo van mis metas?',
  sobres: '¿cómo van mis metas?',
  presupuestos: '¿cómo van mis presupuestos?',
  presupuesto: '¿cómo van mis presupuestos?',
  patrimonio: '¿cuál es mi patrimonio?',
  deudas: '¿qué deuda pago primero?',
  pronostico: '¿cómo voy a cerrar el mes?',
};

const LISTA = /^(gastos|compras|ingresos|movimientos)(?: (.+))?$/;

const REPORTE =
  /^(?:genera|generame|hazme|haz|dame|prepara|preparame|crea|creame|exporta|quiero|necesito|muestrame) (?:un |el |mi )?(?:reporte|informe)(?: (?:financiero|completo))?(?: (?:(?:de|con) )?(?:mis |los )?(?:gastos|movimientos|finanzas))?(?: (.+))?$/;

/** «de octubre», «del mes pasado», «ayer»: las formas en que la gramática de consultas lee un periodo. */
function formas(resto: string): string[] {
  const sin = resto.replace(/^(?:de|del|en) /, '');
  return [...new Set([`cuanto gaste ${resto}`, `cuanto gaste ${sin}`, `cuanto gaste en ${sin}`])];
}

export function leerAbrir(texto: string): Abrir | null {
  const frase = normalizar(texto).replace(CORTESIA, '');
  const r = REPORTE.exec(frase.replace(/ en (?:pdf|excel)\b/, ''));
  if (r) return { clase: 'reporte', preguntas: r[1] ? formas(r[1]) : [] };
  const m = VERBO.exec(frase);
  if (!m?.[1]) return null;
  // «lo que gasté ayer» son los gastos de ayer.
  const cosa = m[1]
    .replace(/^(?:todo )?(?:lo que|en que) (?:he gastado|gaste|llevo gastado)\b/, 'gastos')
    .replace(ARTICULO, '');
  if (Object.hasOwn(PANTALLAS, cosa)) return { clase: 'pantalla', pantalla: PANTALLAS[cosa] as PantallaVoz };
  if (Object.hasOwn(PREGUNTAS, cosa)) return { clase: 'pregunta', frase: PREGUNTAS[cosa] as string };
  const l = LISTA.exec(cosa);
  if (!l) return null;
  const que = l[1] === 'ingresos' ? 'ingresos' : l[1] === 'movimientos' ? 'todo' : 'gastos';
  const resto = l[2];
  if (!resto) return { clase: 'movimientos', que, preguntas: [] };
  // «de ayer» y «de comida» se dicen igual; el nivel 0 lee una de las formas.
  return { clase: 'movimientos', que, preguntas: formas(resto) };
}
