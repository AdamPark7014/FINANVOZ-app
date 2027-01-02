import {
  diaSemana,
  ErrorDominio,
  partes,
  sumarDias,
  type PlainDate,
  type TipoTransaccion,
} from '@cartera/core';
import { cifraEnPalabras, etiquetaHablada, formatearCentavos } from '../../ui/formato';
import {
  MENSAJE_LIMITE_DIARIO,
  MENSAJE_LIMITE_MENSUAL_GRATIS,
  MENSAJE_LIMITE_MENSUAL_PLUS,
} from '../plan/textos';
import {
  etiquetaDiaMes,
  etiquetaFecha,
  MENSAJE_CORRECCION_NO_SOPORTADA,
  MENSAJE_ERROR_GENERAL,
  MENSAJE_LIMITE_NUBE,
  MENSAJE_MESES_SIN_TARJETA,
  MENSAJE_MOVIMIENTO_COMPARTIDO,
  MENSAJE_NO_ENTENDI,
  mensajeError,
  type AccionElegir,
  type CompromisoConfigurado,
  type CuentaPorElegir,
  type EntradaMovimiento,
  type FiltroMovimientos,
  type MotivoNoSoportado,
  type MotivoPorInterpretar,
  type ResultadoTexto,
  type ResumenMovimiento,
  type ResumenTransaccion,
} from '../../servicios';

/**
 * Redacción de las pantallas principales (02-UX §14): solo presentación de datos que ya calculó `servicios/`.
 */

export type TipoMovimiento = EntradaMovimiento['tipo'];

/** Nombres llanos de los movimientos que origina el usuario (sin términos contables). */
export const NOMBRE_TIPO: Record<TipoMovimiento, string> = {
  gasto: 'Gasto',
  ingreso: 'Ingreso',
  transferencia: 'Pasar entre mis cuentas',
  retiro_efectivo: 'Sacar efectivo',
  pago_tarjeta: 'Pagar tarjeta',
  prestamo_otorgado: 'Le presté a alguien',
  prestamo_recibido: 'Me prestaron',
  cobro_prestamo: 'Me pagaron lo que me debían',
  pago_prestamo: 'Pagué lo que debía',
};

/**
 * Nombre llano de cada tipo del libro (incluye los que no origina el usuario). Completo a propósito: `satisfies`
 * obliga a nombrar cada `TipoTransaccion`, así ningún «compra_msi» o «saldo_inicial» llega a la pantalla.
 */
export const NOMBRE_TIPO_LIBRO = {
  ...NOMBRE_TIPO,
  transferencia_pendiente: 'Pasar entre mis cuentas',
  compra_msi: 'Compra a meses',
  reclasificacion_msi: 'Pasar a meses',
  liquidacion_msi: 'Liquidar meses',
  ajuste_arqueo: 'Ajuste de efectivo',
  aportacion_tanda: 'Tanda',
  cobro_tanda: 'Cobro de tanda',
  cuenta_dividida: 'Cuenta dividida',
  reembolso: 'Reembolso',
  saldo_inicial: 'Saldo con el que empezaste',
  conciliacion: 'Corrección de saldo',
  reversa: 'Movimiento borrado',
  venta_credito: 'Venta fiada',
  cobro_cliente: 'Cobro a un cliente',
  retiro_dueno: 'Retiro del negocio',
  aportacion_dueno: 'Dinero que pusiste al negocio',
  pago_impuestos: 'Pago de impuestos',
} satisfies Record<TipoTransaccion, string>;

/** Nombre llano de un tipo del libro; si llegara uno desconocido, «Movimiento» (nunca el nombre interno). */
export function nombreTipoLibro(tipo: string): string {
  return (NOMBRE_TIPO_LIBRO as Record<string, string>)[tipo] ?? 'Movimiento';
}

export const NOMBRE_ORIGEN: Record<string, string> = {
  voz: 'Registrado por voz',
  texto: 'Registrado escribiendo',
  manual: 'Registrado a mano',
  notificacion: 'Capturado de una notificación',
  correo: 'Capturado de un correo',
  estado_cuenta: 'Leído de tu estado de cuenta',
  ticket: 'Leído de un ticket',
  arqueo: 'Registrado al contar tu efectivo',
  sistema: 'Registrado por la app',
};

export { MENSAJE_ERROR_GENERAL, MENSAJE_NO_ENTENDI, mensajeError };

/** Placeholder del campo «Escribir» en el panel (`02 §5.9`). */
export const EJEMPLO_CAMPO_REGISTRAR = 'tacos 80 en efectivo';

/** CTAs en tarjetas de consulta y explicar (`06 §6`, RF-CON-01 / RF-CON-02). */
export const BTN_VER_PLUS = 'Ver Plus';
/** Acceso a Ajustes en la cabecera de Cuentas (`02 §11`) y de Hoy; sin emoji (VoiceOver lo leía en voz alta). */
export const BTN_AJUSTES = 'Ajustes';
export const BTN_AJUSTES_CUENTAS = BTN_AJUSTES;
/** TalkBack y VoiceOver. */
export const BTN_AJUSTES_CUENTAS_ACCESIBLE = BTN_AJUSTES;
export const PISTA_ABRIR_AJUSTES = 'Abre la pantalla de Ajustes';
/** Sección Debes en Cuentas (`02 §11`). */
export const BTN_AGREGAR_TARJETA_CREDITO = 'Agregar tarjeta de crédito';
/** TalkBack en Debes (`02 §11`, `02 §15`). */
export const PISTA_AGREGAR_TARJETA_CREDITO = 'Abre el formulario para registrar una tarjeta de crédito';
/** Sin ningún movimiento todavía: cómo se dicta el primero (#29; lo usa el estado vacío del asistente, Ola 7). */
export const TITULO_PRIMER_USO = 'Dime tu primer gasto';
export const TEXTO_PRIMER_USO =
  'Toca el botón del micrófono y di algo como «tacos 80 en efectivo». Lo anoto al momento y la cifra de arriba se ajusta.';
/** Te deben en Cuentas: abre la ficha (`02 §17`, `02 §15`). */
export const PISTA_COBRAR_DESDE_CUENTAS = 'Abre su ficha para cobrarle';
export const BTN_VER_MOVIMIENTOS = 'Ver movimientos';
export const BTN_LISTO = 'Listo';

/** Sin internet y fuera del nivel de reglas (`02 §5`, punto 8): se interpreta al volver la conexión. */
export const MENSAJE_POR_INTERPRETAR =
  'Lo guardé; lo interpreto cuando tengas internet. Lo encuentras en Movimientos, en Por revisar.';

/**
 * Build sin intérprete en internet (`sin_nube`): aunque haya conexión, la frase no se va a interpretar sola. No
 * prometer «cuando tengas internet» (`02 §14`: qué pasó y qué hacer).
 */
export const MENSAJE_SIN_NUBE =
  'Lo guardé en Por revisar. Por ahora entiendo frases sencillas, como «tacos 80 en efectivo». Esta la puedes registrar con el formulario.';

/** Por qué quedó guardada la frase (`02 §5`, punto 8). */
export const MENSAJE_GUARDADA: Record<MotivoPorInterpretar, string> = {
  sin_nube: MENSAJE_SIN_NUBE,
  sin_red: MENSAJE_POR_INTERPRETAR,
  limite: MENSAJE_LIMITE_NUBE,
  error: 'No pude interpretarla en este momento. La guardé y lo intento de nuevo más tarde.',
};

export const MENSAJE_NO_SOPORTADO: Record<MotivoNoSoportado, string> = {
  sin_tanda:
    'Todavía no tengo tu tanda. Dime, por ejemplo: «entré a una tanda de 1,000 cada quincena, somos 10 y me toca el 4».',
  intencion: 'Eso todavía no lo hago. Llega pronto.',
  ajuste:
    'No encontré esa cuenta, o eso todavía no lo configuro hablando. Tus cuentas y tarjetas están en Cuentas; tu ingreso y tu colchón, en Ajustes.',
  consulta: 'Todavía no sé responder esa pregunta.',
  meses_sin_tarjeta: MENSAJE_MESES_SIN_TARJETA,
  correccion: MENSAJE_CORRECCION_NO_SOPORTADA,
  movimiento_compartido: MENSAJE_MOVIMIENTO_COMPARTIDO,
};

type FueraDeAlcance = Extract<ResultadoTexto, { resultado: 'fuera_de_alcance' }>['motivo'];

export function mensajeFueraDeAlcance(motivo: FueraDeAlcance): string {
  if (motivo === 'mueve_dinero') return 'No muevo dinero por ti: solo llevo la cuenta de lo que pasa.';
  if (motivo === 'asesoria_inversion') return 'No doy recomendaciones de inversión.';
  return 'Eso no lo puedo hacer. Te ayudo con tus gastos, ingresos y pagos.';
}

/** Títulos de la tarjeta de confirmación de tanda por voz (TK02, `06 §7`). */
export const TITULO_CONFIRMAR_TANDA: Record<
  Extract<ResultadoTexto, { resultado: 'confirmar_tanda' }>['motivo'],
  string
> = {
  monto_alto: 'Es un monto alto. Revísalo antes de guardar.',
  tanda: '¿De cuál tanda hablas?',
  cuenta: 'Confirma la tanda y la cuenta.',
  aproximado: 'Confírmame la cuenta.',
};

export const PREGUNTA_CUENTA_TANDA = {
  aportacion: '¿De qué cuenta salió?',
  cobro: '¿A qué cuenta llegó?',
} as const;

/** Títulos de la tarjeta de confirmación al registrar (02-UX §5.3). */
export const TITULO_CONFIRMAR_REGISTRO: Record<
  Extract<ResultadoTexto, { resultado: 'confirmar' }>['motivo'],
  string
> = {
  monto_alto: 'Es un monto alto. Revísalo antes de guardar.',
  cuenta: 'Confirma la cuenta.',
  aproximado: 'Confírmame la cuenta.',
  impuestos: 'Es un gasto de impuestos. Revísalo antes de guardar.',
  persona: 'Revisa con quién fue antes de guardar.',
  platicado: 'Revisa que te haya entendido bien.',
};

/** Leyenda de chips cuando falta elegir cuenta en la confirmación de registro. */
export function preguntaCuentaConfirmacionRegistro(f: CuentaPorElegir): string {
  if (f.campo === 'personaId') return f.alias ? `¿Cuál ${f.alias}?` : '¿Con quién fue?';
  if (f.motivo === 'no_encontrada' && f.alias) {
    return `No tengo una cuenta «${f.alias}». ¿Cuál fue?`;
  }
  if (f.motivo === 'aproximado' && f.alias) return `¿Con «${f.alias}» te refieres a esta?`;
  return f.campo === 'origenId' ? PREGUNTA_CUENTA_TANDA.aportacion : PREGUNTA_CUENTA_TANDA.cobro;
}

/** Qué cambia con una persona nueva o una deuda que no estaba anotada (`02 §5.3`). */
export function efectoPersona(
  p: { readonly nombre: string; readonly nueva: boolean },
  tipo: TipoMovimiento,
  sinAnotar: number,
): string | null {
  const partes: string[] = [];
  if (p.nueva) partes.push(`Agrego a ${p.nombre} a tus personas.`);
  if (sinAnotar > 0) {
    const deuda = tipo === 'cobro_prestamo' ? 'que te debía' : 'que le debías';
    partes.push(`No tenía anotado ${deuda} ${formatearCentavos(sinAnotar)}; queda saldado.`);
  }
  return partes.length > 0 ? partes.join(' ') : null;
}

export const ETIQUETA_GUARDAR = 'Guardar';
export const ETIQUETA_CANCELAR = 'Cancelar';
export const ETIQUETA_BORRAR = 'Borrar';

/** Elegir movimiento, duplicados o aclarar (`06 §7`, `TarjetasInterpretacion`). */
export const TITULO_ELEGIR_MOVIMIENTO: Record<AccionElegir, string> = {
  corregir: '¿Cuál quieres corregir?',
  anular: '¿Cuál quieres borrar?',
  pasar_a_meses: '¿Cuál pasaste a meses?',
};

export function preguntaCuentaElegirMovimiento(falta: { motivo: string; alias?: string | null }): string {
  if (falta.motivo === 'no_encontrada' && falta.alias) {
    return `No tengo una cuenta «${falta.alias}». ¿Cuál fue?`;
  }
  return '¿Con qué cuenta fue?';
}

export function etiquetaBotonElegirMovimiento(accion: AccionElegir): string {
  return accion === 'anular' ? ETIQUETA_BORRAR : ETIQUETA_GUARDAR;
}

export const TITULO_DUPLICADOS = 'Estos se parecen. ¿Alguno está repetido?';
export const BTN_BORRAR_DUPLICADO = 'Borrar este';
export const BTN_DUPLICADOS_OK = 'Están bien';
export const TEXTO_ACLARAR_SIN_OPCIONES = 'Dímelo otra vez con ese dato.';
export const MOVIMIENTO_SIN_NOMBRE = 'Movimiento';

export const MENSAJE_NO_ENCONTRE = 'No encontré ese movimiento.';
export const MENSAJE_SIN_DUPLICADOS = 'No vi movimientos repetidos.';

/** El indicador discreto del panel. No culpa al internet: también espera si el intérprete no contestó. */
export function mensajeEsperandoConexion(n: number): string {
  return n === 1 ? 'Guardé 1 frase. La leo en cuanto pueda.' : `Guardé ${n} frases. Las leo en cuanto pueda.`;
}

/** "Corregí: Tacos $80 · Comida fuera · Cartera. Antes: Nu." */
export function mensajeCorregido(antes: ResumenTransaccion, despues: ResumenTransaccion): string {
  const cambios: string[] = [];
  if (antes.cuenta !== despues.cuenta) cambios.push(antes.porAsignar ? 'por asignar' : antes.cuenta);
  if (antes.monto !== despues.monto) cambios.push(formatearCentavos(antes.monto));
  if (antes.categoria !== despues.categoria && antes.categoria) cambios.push(antes.categoria);
  if (antes.fecha !== despues.fecha) cambios.push(etiquetaDiaMes(antes.fecha));
  const previo = cambios.length > 0 ? `. Antes: ${cambios.join(', ')}` : '';
  return `Corregí: ${resumenMovimiento(despues)}${previo}`;
}

export function mensajeAnulado(m: ResumenTransaccion): string {
  return `Borré: ${resumenMovimiento(m)}`;
}

/** "Listo: Renta $6,500. El próximo es el 1 nov." */
export function mensajeConfigurado(c: CompromisoConfigurado): string {
  const proximo = c.proxima ? `. El próximo es el ${etiquetaDiaMes(c.proxima)}` : '';
  return `Listo: ${c.concepto} ${formatearCentavos(c.monto)}${proximo}.`;
}

/** «Mi colchón es de 2 mil» ya aplicado (con Deshacer). */
export function mensajeColchonDicho(monto: number): string {
  return monto === 0
    ? 'Listo: ya no aparto colchón.'
    : `Listo: tu colchón ahora es ${formatearCentavos(monto)}. Ese dinero no lo cuento como libre.`;
}

/** Tarjeta de «me pagan 8 mil cada quincena»: cambia el ingreso, así que se confirma. */
export const TITULO_CONFIRMAR_INGRESO = '¿Cambio tu ingreso?';
export const TEXTO_INGRESO_ANTES = 'Hoy tienes';
export const TEXTO_INGRESO_DESPUES = 'Quedaría';
export const BTN_GUARDAR_INGRESO = 'Cambiar mi ingreso';

/** Tarjeta de «tengo 4,200 en BBVA»: el saldo se ajusta con un movimiento de ajuste, así que se confirma. */
export const TITULO_CONFIRMAR_SALDO = '¿Ajusto el saldo?';
export const TITULO_ELEGIR_CUENTA_SALDO = '¿De qué cuenta?';
export const TEXTO_SALDO_APP = 'Yo tengo';
export const TEXTO_SALDO_TU = 'Tú dices';
export const BTN_GUARDAR_SALDO = 'Ajustar el saldo';

export function mensajeSaldoDicho(cuenta: string, saldo: number, ajustado: boolean): string {
  return ajustado
    ? `Listo: ${cuenta} queda en ${formatearCentavos(saldo)}. Registré la diferencia como un ajuste.`
    : `Ya coincidía: ${cuenta} tiene ${formatearCentavos(saldo)}.`;
}

export function mensajeIngresoDicho(monto: number, cuando: string, proximo: string | null): string {
  const siguiente = proximo ? ` Tu próximo pago es el ${proximo}.` : '';
  return `Listo: tu ingreso es ${formatearCentavos(monto)}, ${cuando}.${siguiente}`;
}

/** «Tengo 4,200 en BBVA»: el ajuste no cuenta como gasto ni ingreso (#30). */
export const AYUDA_SALDO_DICHO =
  'Si falta algún movimiento, mejor regístralo. Si no, ajusto la diferencia y no la cuento como gasto ni ingreso.';

export function mensajePasarAMeses(m: ResumenTransaccion, meses: number): string {
  return `Anoté que ${(m.descripcion ?? 'la compra').toLowerCase()} va a ${meses} meses. Lo verás en tu tarjeta pronto.`;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "Coca $25 · Antojos · Efectivo" (02-UX §5). */
export function resumenMovimiento(m: ResumenMovimiento | ResumenTransaccion): string {
  const nombre = nombreTipoLibro(m.tipo);
  const partes = [`${capitalizar(m.descripcion ?? nombre.toLowerCase())} ${formatearCentavos(m.monto)}`];
  if (m.categoria) partes.push(m.categoria);
  partes.push(m.porAsignar ? 'por asignar' : m.cuenta);
  return partes.join(' · ');
}

/** "Registré: Coca $25 · Antojos · Efectivo". */
export function mensajeRegistrado(movimientos: readonly ResumenMovimiento[]): string {
  return `Registré: ${movimientos.map(resumenMovimiento).join('; ')}`;
}

/**
 * Segunda línea del aviso de registro (causa y efecto): "Tu día pasa de $214 a $194." Las dos cifras son las que
 * muestra Hoy, leídas de `obtenerHoy` antes y después (regla 4: aquí no se calcula nada).
 */
export function lineaCambioDia(antes: string, despues: string): string {
  return `Tu día pasa de ${antes} a ${despues}.`;
}

/** Código de un error de dominio, o `null` si es otro error. */
export function codigoError(e: unknown): string | null {
  return e instanceof ErrorDominio ? e.codigo : null;
}

/** "dom 11" + "11 oct" → "Dom 11 oct". */
export function encabezadoFecha(diaSemana: string, diaMes: string): string {
  const mes = diaMes.split(' ')[1] ?? '';
  return capitalizar(`${diaSemana} ${mes}`.trim());
}

/** Héroe de Hoy (`02 §4`, `02 §4.2`): título, subtítulo y contexto de TalkBack de la cifra. */
export const TITULO_HOY_PUEDES_GASTAR = 'Hoy puedes gastar';
export const TITULO_HOY_LIBRE_NEGATIVO = 'Hoy:';
export const CONTEXTO_CIFRA_HOY_PUEDES = TITULO_HOY_PUEDES_GASTAR;
/** "Hoy: $0" en libre negativo; no decir "puedes gastar" cuando la cifra es cero por faltante. */
export const CONTEXTO_CIFRA_LIBRE_NEGATIVO = 'Hoy';
export const TITULO_SIN_INGRESO = 'Dime cada cuándo te pagan';
export const SUBTITULO_SIN_INGRESO = 'Así reparto tu dinero libre hasta el próximo pago.';
/** Botón del estado sin ingreso (`02 §4.2`): verbo primero (`02 §14`). */
export const BTN_CONFIGURAR_INGRESO_HOY = 'Configurar mi ingreso';

/** Plus: tip del día en Hoy (`02 §4`). */
export const TITULO_TARJETA_DEL_DIA = 'Tarjeta del día';

/** TalkBack de la tarjeta del día: título + tip en una sola frase. */
export function etiquetaTarjetaDelDia(texto: string): string {
  return `${TITULO_TARJETA_DEL_DIA}. ${texto}`;
}

/** Indicador mientras se calcula la probabilidad en Hoy (`02 §15`). */
export const ETIQUETA_PROBABILIDAD_CALCULANDO = 'Calculando si llegas…';

/** TalkBack en la barra de probabilidad: la marca vertical es P = 50 % (`02 §13`). */
export const FRASE_MARCA_PROBABILIDAD = 'La marca es el 50 %.';

/** Aviso bajo la probabilidad cuando P < 50 % (`02 §13`): sin cifras nuevas. */
export const TEXTO_AVISO_RIESGO_HOY =
  'Con lo que sueles gastar, es probable que tengas que tocar tu colchón antes de tu próximo ingreso. Revisa qué viene.';

/** Alias usado en pruebas de pantalla y servicios de aviso. */
export const TEXTO_RIESGO = TEXTO_AVISO_RIESGO_HOY;

/** Prefijo TalkBack del aviso bajo la probabilidad cuando P < 50 % (`02 §13`, `02 §15`). */
export const ETIQUETA_AVISO_RIESGO = 'Aviso de riesgo';

export function etiquetaAvisoRiesgo(cuerpo: string = TEXTO_AVISO_RIESGO_HOY): string {
  return `${ETIQUETA_AVISO_RIESGO}. ${cuerpo}`;
}

export { PISTA_CONFIGURAR_INGRESO as PISTA_CONFIGURAR_INGRESO_HOY } from '../ajustes/ingreso-textos';

/** TalkBack en CTAs de Hoy (`02 §15`). */
export const PISTA_VER_DESGLOSE = 'Muestra efectivo, reservado, colchón y libre';
export const PISTA_OCULTAR_DESGLOSE = 'Oculta el desglose de tu dinero';
export const PISTA_VER_QUE_VIENE = 'Muestra todo lo que aparto';
export const PISTA_CONTAR_EFECTIVO = 'Abre el arqueo para contar el efectivo que traes';
export const PISTA_AVISO_ENTENDIDO = 'Oculta este aviso';
export const PISTA_ME_ALCANZA_HOY = 'Calcula si te alcanza para una compra';

/** Respuestas de "¿Ya pagaste…?" y "¿Ya te pagaron?" (`02 §4.1`), como chips en fila. */
export const RESPUESTAS_OCURRENCIA = {
  compromiso: {
    si: { etiqueta: 'Ya la pagué', pista: 'Registra el pago y deja de apartarlo' },
    todaviaNo: { etiqueta: 'Todavía no', pista: 'Lo sigo apartando y te pregunto mañana' },
    omitir: { etiqueta: 'Ya no aplica', pista: 'Deja de apartarlo en este periodo' },
  },
  ingreso: {
    si: { etiqueta: 'Sí, ya llegó', pista: 'Registra el ingreso y recalcula tu día' },
    todaviaNo: { etiqueta: 'Todavía no', pista: 'Te pregunto mañana' },
    omitir: { etiqueta: 'Este periodo no me pagan', pista: 'No cuento con ese pago en este periodo' },
  },
} as const;

// ——— Modo explicar (`02 §22`) ———

export const MENSAJE_EXPLICANDO = 'Revisando tus datos…';
export const MENSAJE_EXPLICAR_SIN_RED =
  'Necesito internet para responderte eso. Pregúntame de nuevo cuando tengas conexión.';
export const MENSAJE_EXPLICAR_ERROR = 'No pude responderte ahora. Pregúntame de nuevo en un rato.';
export const MENSAJE_EXPLICAR_PLUS_POR_CONFIRMAR =
  'Todavía no puedo confirmar tu Plus. Si lo acabas de comprar, espera un minuto y pregúntame otra vez.';
export const MENSAJE_EXPLICAR_SOLO_PLUS =
  'Preguntarme lo que quieras sobre tu dinero es parte de Plus. Tu «hoy puedes» sigue en tu plan.';

/** TalkBack: errores de explicar y cupo del intérprete en el panel (`CA-M7-02`). */
const MENSAJES_REGISTRO_ALERTA = new Set([
  MENSAJE_EXPLICAR_ERROR,
  MENSAJE_EXPLICAR_SIN_RED,
  MENSAJE_LIMITE_NUBE,
  MENSAJE_LIMITE_MENSUAL_GRATIS,
  MENSAJE_LIMITE_MENSUAL_PLUS,
  MENSAJE_LIMITE_DIARIO,
]);

export function esMensajeRegistroAlerta(mensaje: string): boolean {
  return MENSAJES_REGISTRO_ALERTA.has(mensaje);
}

// ——— Movimientos (`02 §10`) ———

/** Lista vacía (sin filtro); debajo va el botón para registrar. */
export const TEXTO_MOVIMIENTOS_VACIO =
  'Todavía no hay movimientos. Dime uno, por ejemplo «tacos 80 en efectivo».';
export const BTN_REGISTRAR_PRIMER_MOVIMIENTO = 'Registrar un movimiento';
/** TalkBack del vacío: señala el botón de abajo (`EstadoVacio`, `02 §15`). */
export const PISTA_VACIO_MOVIMIENTOS = 'Más abajo, botón Registrar un movimiento';

/** Consulta filtrada sin resultados (`06 §6`). */
export const TEXTO_MOVIMIENTOS_FILTRO_VACIO = 'No hay movimientos que coincidan.';

/** «Buscar» del dock de Movimientos (dirección B). */
export const ETIQUETA_BUSCAR_MOVIMIENTOS = 'Buscar en tus movimientos';
export const EJEMPLO_BUSCAR_MOVIMIENTOS = 'Por ejemplo: tacos, BBVA o 250';
export const TEXTO_BUSQUEDA_VACIA = 'No encontré movimientos con eso.';

/** Chips de Movimientos (maqueta aprobada de la Ola 7, «Pestañas y vacíos»). */
export const CHIPS_MOVIMIENTOS = ['todos', 'gastos', 'ingresos', 'efectivo', 'tarjetas'] as const;
export type ChipMovimientos = (typeof CHIPS_MOVIMIENTOS)[number];
export const ETIQUETA_CHIP_MOVIMIENTOS: Record<ChipMovimientos, string> = {
  todos: 'Todos',
  gastos: 'Gastos',
  ingresos: 'Ingresos',
  efectivo: 'Efectivo',
  tarjetas: 'Tarjetas',
};
export const ETIQUETA_FILTRAR_MOVIMIENTOS = 'Mostrar';
export const FILTRO_DE_CHIP: Record<ChipMovimientos, FiltroMovimientos> = {
  todos: {},
  gastos: { sentido: 'salida' },
  ingresos: { sentido: 'entrada' },
  efectivo: { medio: 'efectivo' },
  tarjetas: { medio: 'tarjeta' },
};

export const TITULO_POR_REVISAR = 'Por revisar';
/** Sin prometer internet: en la build sin nube estas frases no se interpretan solas. */
export const TEXTO_POR_REVISAR =
  'Estas frases todavía no son movimientos. Si ya registraste alguna a mano, descártala.';
export const TEXTO_MOVIMIENTOS_FILTRO_ACTIVO = 'Solo los movimientos de tu pregunta.';

/** CTA «Registrar» en la pestaña Movimientos (`02 §15`). */
export const PISTA_REGISTRAR_MOVIMIENTO = 'Abre el formulario para registrar un gasto o ingreso';

/** Quita el filtro de una consulta en Movimientos (`06 §6`, TalkBack). */
export const PISTA_VER_TODOS_MOVIMIENTOS = 'Quita el filtro y muestra todos tus movimientos';

/** TalkBack: título de sección + intro cuando hay frases pendientes (`02 §10`, `02 §15`). */
export function etiquetaIntroPorRevisar(): string {
  return `${TITULO_POR_REVISAR}. ${TEXTO_POR_REVISAR}`;
}

/** Frase en cola «Por revisar» (`02 §10`, TalkBack). */
export const PISTA_REVISAR_FRASE = 'Abre el formulario para confirmar este registro';

/** Descartar frase en «Por revisar» (`02 §10`, TalkBack). */
export const PISTA_DESCARTAR_FRASE = 'Elimina esta frase de la cola por revisar';

/** Filtro de consulta activo en Movimientos (`06 §6`, TalkBack). */
export function etiquetaFiltroMovimientosActivo(): string {
  return `Movimientos. ${TEXTO_MOVIMIENTOS_FILTRO_ACTIVO}`;
}

/** Encabezado de día en la lista de movimientos (`02 §10`, TalkBack). */
export function etiquetaEncabezadoDiaMovimientos(etiquetaVisible: string): string {
  return etiquetaHablada(`Movimientos del ${etiquetaVisible}`);
}

/**
 * Totales del día bajo el encabezado (PLAN-UX-VOZ §3.7): salidas y entradas en lenguaje llano.
 * `null` si ese día solo tiene movimientos neutros (transferencias, conciliaciones).
 */
export function resumenDiaMovimientos(salieronFmt: string | null, entraronFmt: string | null): string | null {
  if (salieronFmt && entraronFmt) return `Salieron ${salieronFmt} · entraron ${entraronFmt}`;
  if (salieronFmt) return `Salieron ${salieronFmt}`;
  if (entraronFmt) return `Entraron ${entraronFmt}`;
  return null;
}

/** TalkBack del encabezado + totales del día. */
export function etiquetaEncabezadoDiaConTotales(etiquetaVisible: string, resumen: string | null): string {
  return etiquetaHablada(
    resumen ? `Movimientos del ${etiquetaVisible}. ${resumen}` : `Movimientos del ${etiquetaVisible}`,
  );
}

/** Lista vacía en Movimientos: pestaña + copy para TalkBack (`02 §15`). */
export function etiquetaVacioMovimientos(conFiltro: boolean): string {
  const copy = conFiltro ? TEXTO_MOVIMIENTOS_FILTRO_VACIO : TEXTO_MOVIMIENTOS_VACIO;
  return `Movimientos. ${copy}`;
}

export const PREGUNTA_PASAR_A_MESES = '¿A cuántos meses sin intereses fue?';
export const PISTA_ELEGIR_CUENTA_CONFIRMACION = 'Elige una cuenta en los chips de arriba.';
/**
 * En la UI se dice «Borrar», como en la voz («borra lo del cine»); por dentro el servicio anula con la transacción
 * espejo (regla 2) y los nombres de servicios no cambian.
 */
export const MENSAJE_ANULADO_MOVIMIENTO = 'Borré el movimiento.';

/** Fila de movimiento expandible (`02 §10`, TalkBack). */
export const PISTA_MOSTRAR_DETALLE_MOVIMIENTO = 'Muestra el detalle';
export const PISTA_OCULTAR_DETALLE_MOVIMIENTO = 'Oculta el detalle';
/** Cerrar el detalle abierto (tocar el texto del detalle no lo cerraba). */
export const BTN_CERRAR_DETALLE = 'Cerrar';
export const ETIQUETA_CERRAR_DETALLE = 'Cerrar detalle';

/** Corregir desde el detalle (`02 §5`: "Tocar el aviso abre la edición"; regla 2: se reemplaza, no se edita). */
export const BTN_CORREGIR_MOVIMIENTO = 'Corregir';
export const PISTA_CORREGIR_MOVIMIENTO = 'Abre el formulario con este movimiento para cambiar sus datos';

/** Borrar desde el detalle (`02 §10`, TalkBack). */
export const BTN_BORRAR_MOVIMIENTO = ETIQUETA_BORRAR;
export const BTN_CONFIRMAR_BORRAR_MOVIMIENTO = 'Sí, borrar';
export const TEXTO_CONFIRMAR_ANULAR_MOVIMIENTO = '¿Borrar este movimiento? Sus montos vuelven a tus cuentas.';
export const PISTA_ANULAR_MOVIMIENTO = 'Pide confirmación para borrar este movimiento';
export const PISTA_CONFIRMAR_ANULAR_MOVIMIENTO = 'Borra el movimiento y devuelve los montos a tus cuentas';

export function etiquetaConfirmarAnularMovimiento(): string {
  return etiquetaHablada(TEXTO_CONFIRMAR_ANULAR_MOVIMIENTO);
}

// ——— Cuentas (`02 §11`) ———

/** Tienes: sin efectivo, débito, billetera ni ahorro (se agregan con «Agregar» del dock, dirección B). */
export const TEXTO_CUENTAS_TIENES_VACIO =
  'Todavía no tienes cuentas de efectivo, débito ni ahorro. Toca «Agregar», abajo, para sumar una.';

/** Debes: sin tarjetas ni deudas con personas. */
export const TEXTO_CUENTAS_DEBES_VACIO = 'No debes nada en tarjetas ni préstamos con personas.';

/** Compromisos: nada en los próximos 30 días. */
export const TEXTO_CUENTAS_COMPROMISOS_VACIO = 'No tienes pagos en los próximos 30 días.';

export const SUBTITULO_CUENTAS_COMPROMISOS = 'Próximos 30 días';

/** Vacíos de Cuentas: sección + copy para TalkBack (`02 §15`). */
export function etiquetaVacioCuentasTienes(): string {
  return `Tienes. ${TEXTO_CUENTAS_TIENES_VACIO}`;
}

export function etiquetaVacioCuentasDebes(): string {
  return `Debes. ${TEXTO_CUENTAS_DEBES_VACIO}`;
}

export function etiquetaVacioCuentasCompromisos(): string {
  return `Compromisos, ${SUBTITULO_CUENTAS_COMPROMISOS.toLowerCase()}. ${TEXTO_CUENTAS_COMPROMISOS_VACIO}`;
}

/** Contexto TalkBack de cada saldo en Cuentas (`02 §15`). */
export function contextoSaldoTienes(nombre: string): string {
  return `En ${nombre} tienes`;
}

export function contextoSaldoTeDebe(nombre: string): string {
  return `${nombre} te debe`;
}

export function contextoSaldoTarjeta(nombre: string, aFavor: boolean): string {
  return aFavor ? `Saldo a favor en ${nombre}` : `Debes en ${nombre}`;
}

export function contextoSaldoLeDebes(nombre: string): string {
  return `Le debes a ${nombre}`;
}

export function contextoSaldoCompromiso(concepto: string, fechaEtiqueta: string): string {
  return `Pago de ${concepto} el ${fechaEtiqueta}`;
}

// ——— Movimientos de la dirección B (tablero B4) ———

/**
 * «En octubre salieron $8,742 y entraron $13,000.» en partes: las pares van normales y las nones (las cifras) en
 * negritas. Sin movimientos en el mes: «En octubre todavía no hay movimientos.».
 */
export function partesTotalesMes(t: {
  mes: string;
  salieron: number;
  entraron: number;
  hayMovimientos: boolean;
}): string[] {
  if (!t.hayMovimientos) return [`En ${t.mes} todavía no hay movimientos.`];
  if (t.entraron === 0) return [`En ${t.mes} salieron `, formatearCentavos(t.salieron), '.'];
  if (t.salieron === 0) return [`En ${t.mes} entraron `, formatearCentavos(t.entraron), '.'];
  return [
    `En ${t.mes} salieron `,
    formatearCentavos(t.salieron),
    ' y entraron ',
    formatearCentavos(t.entraron),
    '.',
  ];
}

const DIAS_SEMANA_LARGOS = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

/** «Hoy, lunes 26» · «Ayer, domingo 25» · «Sábado 24». */
export function etiquetaDiaLista(fecha: PlainDate, hoy: PlainDate): string {
  const dia = `${DIAS_SEMANA_LARGOS[diaSemana(fecha) - 1]} ${partes(fecha).dia}`;
  if (fecha === hoy) return `Hoy, ${dia}`;
  if (fecha === sumarDias(hoy, -1)) return `Ayer, ${dia}`;
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}`;
}

/** Lo que movió el día, a la derecha de su encabezado: «−$505», «+$13,000» o los dos. */
export function totalDiaVisible(salieronFmt: string | null, entraronFmt: string | null): string | null {
  const partesDia = [salieronFmt ? `−${salieronFmt}` : null, entraronFmt ? `+${entraronFmt}` : null].filter(
    (x): x is string => x !== null,
  );
  return partesDia.length > 0 ? partesDia.join(' · ') : null;
}

/** «1 frase por revisar» · «3 frases por revisar». */
export function textoPorRevisarResumen(n: number): string {
  return n === 1 ? '1 frase por revisar' : `${n} frases por revisar`;
}

export function etiquetaPorRevisarResumen(n: number, primera: string): string {
  return etiquetaHablada(`${textoPorRevisarResumen(n)}: «${primera}»`);
}

export const PISTA_ABRIR_POR_REVISAR = 'Muestra las frases para revisarlas, llenar los datos o descartarlas';
export const PISTA_CERRAR_POR_REVISAR = 'Oculta las frases por revisar';

// ——— Cuentas de la dirección B (tablero B5) ———

/** «Tienes $5,224 y debes $1,850.» en partes (las nones, las cifras, en negritas). */
export function partesTotalesCuentas(t: { tienes: number; debes: number }): string[] {
  if (t.debes === 0) return ['Tienes ', formatearCentavos(t.tienes), ' y no debes nada.'];
  return ['Tienes ', formatearCentavos(t.tienes), ' y debes ', formatearCentavos(t.debes), '.'];
}

// ——— Dirección B+ «Viva»: Cuentas como tarjetas y «Lo que viene» (`docs/diseno/direccion-b-plus/D6-cuentas.png`) ———

/** Bajo el efectivo: «Lo contaste el vie 23» o, si nunca, «Toca para contarlo». */
export function textoContasteEl(fecha: PlainDate | null): string {
  return fecha ? `Lo contaste el ${etiquetaFecha(fecha)}` : 'Toca para contarlo';
}

/** Bajo una tarjeta de crédito: «Debes · usas 12 %» o «Saldo a favor». */
export function textoAbajoCredito(aFavor: boolean, usoPorcentaje: number | null): string {
  if (aFavor) return 'Saldo a favor';
  return usoPorcentaje === null ? 'Debes' : `Debes · usas ${usoPorcentaje} %`;
}

/** Lo que oye el lector del indicador de páginas: «Cuenta 1 de 3». */
export function etiquetaPaginaCarrusel(actual: number, total: number): string {
  return `Cuenta ${actual} de ${total}`;
}

/** «Tu quincena» en «Lo que viene». */
export function tituloIngresoQueViene(concepto: string): string {
  return `Tu ${concepto}`;
}

/** Lo que oye el lector de un ingreso que viene: «Tu quincena, vie 30: trece mil pesos». */
export function etiquetaIngresoQueViene(concepto: string, fecha: string, centavos: number): string {
  return `${tituloIngresoQueViene(concepto)}, ${fecha}: ${cifraEnPalabras(centavos)}`;
}

/** «En qué se fue» (B+, D5): lo que salió en el mes por categoría. */
export const TITULO_EN_QUE_SE_FUE = 'En qué se fue';
/** Centro de la rueda de «En qué se fue», bajo la cifra. */
export const LEYENDA_RUEDA_SALIO = 'salieron';
export const TITULO_PARTE_MAYOR = 'Lo más fuerte';
/** «87 % de lo que salió»: cuánto pesa la categoría mayor. Menos de 1 % se dice así, sin cero. */
export function textoParteMayor(monto: number, total: number): string {
  const pct = total > 0 ? Math.round((monto / total) * 100) : 0;
  return `${pct < 1 ? 'Menos de 1' : pct} % de lo que salió`;
}

/** Lo que viene en los próximos 30 días (antes «Compromisos»). */
export const TITULO_TARJETAS_CREDITO = 'Tarjetas de crédito';
export const TITULO_LO_QUE_VIENE = 'Lo que viene';

/** Cuentas › «Más»: tandas, gastos con tu pareja, suscripciones y deducciones en una lista (pase de pulido, 22-11). */
export const TITULO_MAS_CUENTAS = 'Más de tu dinero';
export const APOYO_TANDAS_CUENTAS = 'Tu turno y tus aportaciones';
export const APOYO_COMPARTIDOS_CUENTAS = 'Quién le debe a quién';
export const APOYO_SUSCRIPCIONES_CUENTAS = 'Lo que se cobra solo';
export const APOYO_DEDUCCIONES_CUENTAS = 'Tus facturas del año';
