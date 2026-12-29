import {
  compraDeHerramienta,
  consultaDeHerramienta,
  HERRAMIENTAS_EXPLICAR,
  LLAMADAS_HERRAMIENTA_MAX,
  validarCifras,
  type CodigoLimite,
  type ConsultaHerramienta,
  type LlamadaHerramienta,
  type MensajeTurno,
} from '@cartera/nlu';
import type { OpcionesBloques } from './bloques';
import {
  responderConsulta,
  type LineaConsulta,
  type PlantillaConsulta,
  type RespuestaConsulta,
} from './consultas';
import { resolverPeriodos } from './explicar-periodos';
import { meAlcanza, type VistaMeAlcanza } from './me-alcanza';
import type { EventoAnalitica } from '../analitica/eventos';
import type { Contexto } from './contexto';
import type { FiltroMovimientos } from './movimientos';
import type { NivelNube } from './nube';
import { funcionesPlan, INTERPRETACIONES_NUBE_MES, obtenerPlan, type Plan } from './plan';

/**
 * Modo explicar (`06 §6`, `02 §22`, RF-CON-02, Plus): preguntas abiertas ("¿por qué no me alcanzó la quincena
 * pasada?") resueltas con un bucle de herramientas. El modelo (vía `POST /llm/turno`) pide consultas de solo
 * lectura; el teléfono las ejecuta contra su libro con las mismas plantillas de `consultas` y le devuelve solo el
 * resultado agregado. La respuesta del modelo se muestra solo si cada cifra que escribe aparece en algún resultado
 * (regla 4); si no, se muestra la respuesta en plantilla con "No pude explicarlo mejor". Solo sale el evento
 * `modo_explicar` de la lista blanca (resultado y vueltas); nada más se registra (regla 9) y nada escribe en el
 * libro.
 */

/** Llamadas a herramientas por pregunta (`06 §6`); fuente: `@cartera/nlu` · `explicar/cupo.ts`. */
export const LLAMADAS_MAXIMAS_EXPLICAR = LLAMADAS_HERRAMIENTA_MAX;
/** Pie fijo de la respuesta (`02 §22`). */
export const PIE_EXPLICAR = 'Responde con tus datos; no es asesoría financiera.';
/** Aviso cuando la respuesta del modelo no pasó la validación de cifras (`02 §22`). */
export const AVISO_SIN_EXPLICACION = 'No pude explicarlo mejor';

/** Cupo de interpretaciones agotado en modo explicar (`02 §22`, M7): tuteo es-MX, sin «Por revisar». */
export const MENSAJE_LIMITE_EXPLICAR_MENSUAL_GRATIS = `Ya usaste las ${INTERPRETACIONES_NUBE_MES.gratis} frases que interpreto en internet este mes. No pude responderte esta pregunta. Las frases sencillas («tacos 80 en efectivo») siguen funcionando, y con Plus tienes ${INTERPRETACIONES_NUBE_MES.plus} al mes.`;
export const MENSAJE_LIMITE_EXPLICAR_MENSUAL_PLUS = `Ya usaste las ${INTERPRETACIONES_NUBE_MES.plus} frases que interpreto en internet este mes. No pude responderte esta pregunta. Las frases sencillas («tacos 80 en efectivo») siguen funcionando.`;
export const MENSAJE_LIMITE_EXPLICAR_DIARIO =
  'Ya usaste las frases que interpreto en internet por hoy. No pude responderte esta pregunta. Pregúntame de nuevo mañana. Las frases sencillas («tacos 80 en efectivo») siguen funcionando.';
export const MENSAJE_LIMITE_EXPLICAR_TOPE =
  'Por ahora no pude responderte esta pregunta en internet. Pregúntame de nuevo más tarde.';

/** Mensaje al agotar el cupo durante el bucle explicar; siempre texto listo para la UI. */
export function mensajeLimiteExplicar(codigo: CodigoLimite, plan: Plan): string {
  if (codigo === 'limite_mensual')
    return plan === 'plus' ? MENSAJE_LIMITE_EXPLICAR_MENSUAL_PLUS : MENSAJE_LIMITE_EXPLICAR_MENSUAL_GRATIS;
  if (codigo === 'limite_diario') return MENSAJE_LIMITE_EXPLICAR_DIARIO;
  return MENSAJE_LIMITE_EXPLICAR_TOPE;
}

const PREGUNTA_MAXIMA = 500;
const NOMBRES: ReadonlySet<string> = new Set(HERRAMIENTAS_EXPLICAR.map((h) => h.nombre));
const RESULTADO_MAXIMO = 4000;

/** Respuesta de plantilla cuando el modelo no consultó nada: el gasto contra el mes pasado y lo que más pesa. */
const PLANTILLA_POR_OMISION: readonly ConsultaHerramienta[] = [
  { tipo: 'comparar_periodos' },
  { tipo: 'mayores_gastos' },
];

/**
 * Lo que devolvió una herramienta, en la forma de una respuesta de consulta (`texto` + `lineas`). `me_alcanza`
 * no es una consulta tipada: su resultado sale de "¿Me alcanza?" (`02 §9`).
 */
export type RespuestaHerramienta = Omit<RespuestaConsulta, 'plantilla' | 'soloPlus'> & {
  readonly plantilla: PlantillaConsulta | 'me_alcanza';
};

export type RespuestaExplicar =
  /** La explicación del modelo, con todas sus cifras verificadas. */
  | {
      readonly tipo: 'explicacion';
      readonly texto: string;
      readonly filtro: FiltroMovimientos;
      readonly vueltas: number;
    }
  /** La validación falló (o el modelo no terminó): respuestas en plantilla de lo que se consultó. */
  | {
      readonly tipo: 'plantilla';
      readonly aviso: typeof AVISO_SIN_EXPLICACION;
      readonly respuestas: readonly RespuestaHerramienta[];
      readonly filtro: FiltroMovimientos;
      readonly vueltas: number;
    }
  /**
   * En Gratis no se pregunta nada. `porConfirmar`: el teléfono dice Plus y el servidor todavía no (la compra
   * acaba de hacerse y su aviso no ha llegado, o Plus venció): no se le vende Plus a quien ya lo pagó.
   */
  | { readonly tipo: 'solo_plus'; readonly porConfirmar?: true }
  | { readonly tipo: 'sin_red' }
  | { readonly tipo: 'limite'; readonly codigo: CodigoLimite; readonly mensaje: string }
  | { readonly tipo: 'error' };

export interface OpcionesExplicar {
  readonly nube?: NivelNube | null;
  readonly registrarEvento?: (evento: EventoAnalitica) => void;
  /** Cómo cede el hilo la simulación de `me_alcanza` (las pruebas no esperan). */
  readonly bloques?: OpcionesBloques;
}

/** Resultado que viaja al modelo: la frase y las filas de la plantilla, sin ids ni filtros. */
function serializar(r: RespuestaHerramienta): string {
  const lineas: LineaConsulta[] = [...r.lineas];
  let texto = JSON.stringify({ texto: r.texto, lineas });
  while (texto.length > RESULTADO_MAXIMO && lineas.length > 0) {
    lineas.pop();
    texto = JSON.stringify({ texto: r.texto, lineas, recortado: true });
  }
  return texto.slice(0, RESULTADO_MAXIMO);
}

const filtroDe = (respuestas: readonly RespuestaHerramienta[]): FiltroMovimientos =>
  respuestas.find((r) => Object.keys(r.filtro).length > 0)?.filtro ?? {};

function emitirModoExplicar(
  opciones: OpcionesExplicar,
  resultado: 'explicacion' | 'plantilla',
  vueltas: number,
) {
  opciones.registrarEvento?.({
    nombre: 'modo_explicar',
    propiedades: { resultado, vueltas },
  });
}

function plantilla(
  ctx: Contexto,
  respuestas: readonly RespuestaHerramienta[],
  vueltas: number,
  opciones: OpcionesExplicar,
): RespuestaExplicar {
  const lista: readonly RespuestaHerramienta[] =
    respuestas.length > 0 ? respuestas : PLANTILLA_POR_OMISION.map((c) => responderConsulta(ctx, c));
  emitirModoExplicar(opciones, 'plantilla', vueltas);
  return {
    tipo: 'plantilla',
    aviso: AVISO_SIN_EXPLICACION,
    respuestas: lista,
    filtro: filtroDe(lista),
    vueltas,
  };
}

/**
 * Resultado de `me_alcanza` para el modelo: el precio que dijo (en el título), el nivel y la probabilidad de no
 * quedarse corto de cada opción, ya redactados por la vista de "¿Me alcanza?" (ninguna cifra se calcula aquí).
 */
export function respuestaMeAlcanza(v: VistaMeAlcanza): RespuestaHerramienta {
  if (v.estado !== 'ok') {
    return { plantilla: 'me_alcanza', texto: `${v.titulo}: ${v.mensaje}`, lineas: [], filtro: {} };
  }
  const etiqueta = v.etiqueta ? ` (${v.etiqueta})` : '';
  const notas = v.notas.map((n) => ` ${n.texto}`).join('');
  return {
    plantilla: 'me_alcanza',
    texto: `${v.titulo}: ${v.fraseCompleta}${etiqueta}.${notas}`,
    lineas: v.escenarios
      .filter((e) => e.tipo !== 'base')
      .map((e) => ({
        etiqueta: e.etiqueta,
        valor: `${e.porcentaje} de no quedarte corto${e.detalle ? ` · ${e.detalle}` : ''}`,
      })),
    filtro: {},
  };
}

/** Ejecuta una llamada del modelo. Argumentos inválidos o una herramienta desconocida no ejecutan nada. */
async function ejecutar(
  ctx: Contexto,
  l: LlamadaHerramienta,
  opciones: OpcionesExplicar,
): Promise<{ resultado: string; respuesta: RespuestaHerramienta | null }> {
  const invalidos = { resultado: '{"error":"argumentos_invalidos"}', respuesta: null };
  try {
    if (l.nombre === 'me_alcanza') {
      const compra = compraDeHerramienta(l.nombre, l.argumentos);
      if (!compra) return invalidos;
      const respuesta = respuestaMeAlcanza(await meAlcanza(ctx, compra, opciones.bloques));
      return { resultado: serializar(respuesta), respuesta };
    }
    const consulta = consultaDeHerramienta(l.nombre, l.argumentos, resolverPeriodos(ctx));
    if (!consulta) return invalidos;
    const respuesta = responderConsulta(ctx, consulta);
    return { resultado: serializar(respuesta), respuesta };
  } catch {
    return { resultado: '{"error":"no_disponible"}', respuesta: null };
  }
}

/**
 * Responde una pregunta abierta. Máximo 3 llamadas a herramientas: si el modelo pide más en una vuelta, se
 * ejecutan las que caben; con 3 resultados el proxy ya no le ofrece herramientas y debe responder.
 */
export async function explicar(
  ctx: Contexto,
  pregunta: string,
  opciones: OpcionesExplicar = {},
): Promise<RespuestaExplicar> {
  if (!funcionesPlan(ctx).explicar) return { tipo: 'solo_plus' };
  const cliente = opciones.nube?.turno;
  if (!opciones.nube || !cliente) return { tipo: 'sin_red' };
  try {
    if (!(await opciones.nube.conectividad.enLinea())) return { tipo: 'sin_red' };
  } catch {
    return { tipo: 'sin_red' };
  }

  const texto = pregunta.trim().slice(0, PREGUNTA_MAXIMA);
  const mensajes: MensajeTurno[] = [{ rol: 'usuario', texto }];
  const resultados: string[] = [];
  const respuestas: RespuestaHerramienta[] = [];
  let vueltas = 0;

  // Una vuelta por llamada como máximo, más la respuesta final.
  for (let vuelta = 0; vuelta <= LLAMADAS_MAXIMAS_EXPLICAR; vuelta++) {
    vueltas += 1;
    const r = await cliente.turno(mensajes, HERRAMIENTAS_EXPLICAR);
    if (r.tipo === 'solo_plus') return { tipo: 'solo_plus', porConfirmar: true };
    if (r.tipo === 'limite') {
      // El cupo se acabó a media pregunta: lo ya consultado se muestra, no se tira.
      if (respuestas.length > 0) return plantilla(ctx, respuestas, vueltas, opciones);
      const plan = obtenerPlan(ctx).plan;
      return { tipo: 'limite', codigo: r.codigo, mensaje: mensajeLimiteExplicar(r.codigo, plan) };
    }
    if (r.tipo !== 'ok') {
      // A media pregunta, lo ya consultado se muestra en plantilla.
      if (respuestas.length > 0) return plantilla(ctx, respuestas, vueltas, opciones);
      return r.tipo === 'sin_red' ? { tipo: 'sin_red' } : { tipo: 'error' };
    }

    if (r.salida.tipo === 'respuesta') {
      // Las cifras salen de los resultados o de la pregunta (el monto que dijo la persona no lo calculó nadie).
      const v = validarCifras(r.salida.texto, [...resultados, texto]);
      if (v.ok) {
        emitirModoExplicar(opciones, 'explicacion', vueltas);
        return {
          tipo: 'explicacion',
          texto: r.salida.texto,
          filtro: filtroDe(respuestas),
          vueltas,
        };
      }
      return plantilla(ctx, respuestas, vueltas, opciones);
    }

    // Solo herramientas que existen (el proxy rechaza una conversación con otras) y las que caben.
    const llamadas = r.salida.llamadas
      .filter((l) => NOMBRES.has(l.nombre))
      .slice(0, LLAMADAS_MAXIMAS_EXPLICAR - resultados.length);
    if (llamadas.length === 0) break;
    mensajes.push({ rol: 'asistente', llamadas });
    for (const l of llamadas) {
      const e = await ejecutar(ctx, l, opciones);
      resultados.push(e.resultado);
      if (e.respuesta) respuestas.push(e.respuesta);
      mensajes.push({ rol: 'herramienta', id: l.id, nombre: l.nombre, resultado: e.resultado });
    }
  }
  return plantilla(ctx, respuestas, vueltas, opciones);
}
