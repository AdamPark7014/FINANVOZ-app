import type { Centavos } from '@cartera/core';
import {
  etiquetaDiaMes,
  type CompraMsiRegistrada,
  type CuentaDebes,
  type ResultadoTexto,
  type TarjetaEditada,
  type TarjetaVista,
} from '../../servicios';
import { cifraEnPalabras, formatearCentavos } from '../../ui/formato';
import { contextoSaldoTarjeta } from '../principal/textos';

/** Redacción de Tarjetas (`02 §8`, `02 §14`): solo presenta lo que ya calculó `servicios/`. */

/** `'2026-11'` → "nov 2026". */
export function etiquetaMes(mes: string): string {
  const abreviado = etiquetaDiaMes(`${mes}-01`).split(' ')[1] ?? mes;
  return `${abreviado} ${mes.slice(0, 4)}`;
}

/** "12 meses de $1,000" (o "11 de $1,000 y 1 de $1,000.50" si la última cuota absorbe el residuo). */
export function lineaCuotas(c: Pick<CompraMsiRegistrada, 'meses' | 'cuotas'>): string {
  const grupos = new Map<number, number>();
  for (const q of c.cuotas) grupos.set(q.monto, (grupos.get(q.monto) ?? 0) + 1);
  const partes = [...grupos.entries()].map(([monto, n]) => `${n} de ${formatearCentavos(monto)}`);
  if (partes.length === 1) return `${c.meses} meses de ${formatearCentavos(c.cuotas[0]?.monto ?? 0)}`;
  return `${c.meses} meses: ${partes.join(' y ')}`;
}

/** "Registré: Tele $12,000 a 12 meses sin intereses · Banamex Oro ••8812" + "12 meses de $1,000". */
export function mensajeCompraMsi(c: CompraMsiRegistrada): string {
  const que = c.descripcion.charAt(0).toUpperCase() + c.descripcion.slice(1);
  return `Registré: ${que} ${formatearCentavos(c.monto)} a ${c.meses} meses sin intereses · ${c.tarjeta}\n${lineaCuotas(c)}`;
}

function cicloEnPalabras(ciclo: TarjetaEditada['ciclo']): string {
  const pago =
    ciclo.diaLimitePago !== undefined
      ? `pagas el ${ciclo.diaLimitePago}`
      : `tienes ${ciclo.diasParaPagar ?? 0} días para pagar`;
  return `corta el ${ciclo.diaCorte} y ${pago}`;
}

/** "Listo: tu Nu ••4410 corta el 28 y pagas el 18." */
export function mensajeTarjetaConfigurada(tarjeta: string, editada: TarjetaEditada): string {
  return `Listo: tu ${tarjeta} ${cicloEnPalabras(editada.ciclo)}.`;
}

/** "Registré: pago a tu Nu ••4410 $2,000". */
export function mensajePagoTarjeta(tarjeta: string, monto: number): string {
  return `Registré: pago a tu ${tarjeta} ${formatearCentavos(monto)}`;
}

export const NOMBRE_MODO = {
  totalero: 'La pago completa cada mes',
  plan: 'Voy pagando por partes',
} as const;

export const VACIO_MSI_TARJETA = 'No tienes compras a meses en esta tarjeta.';

/** Vacíos del detalle: sección + copy para TalkBack (`02 §15`). */
export function etiquetaVacioMsiTarjeta(): string {
  return `${TITULO_MESES_SIN_INTERESES}. ${VACIO_MSI_TARJETA}`;
}

export function etiquetaVacioMovimientosTarjeta(tituloSeccion: string): string {
  return `${tituloSeccion}. ${VACIO_MOVIMIENTOS_TARJETA}`;
}

export function etiquetaVacioEstadosTarjeta(mensaje: string): string {
  return `${TITULO_ESTADOS_CUENTA}. ${mensaje}`;
}

export const NOMBRE_ESTADO_PLAN = {
  activo: 'Activo',
  terminado: 'Ya pagaste todas las cuotas',
  liquidado: 'Ya lo terminaste de pagar',
} as const;

/** Detalle `/tarjetas/[id]` (`02 §8`): navegación, resumen, movimientos, estados y configuración. */

export const BTN_VOLVER = 'Volver';
export const PISTA_VOLVER = 'Regresa a Cuentas';
/** Cuentas → Debes: fila de tarjeta abre el detalle (`02 §11`, `02 §15`). */
export const PISTA_ABRIR_DETALLE_TARJETA = 'Abre el detalle de la tarjeta';
export const TEXTO_TARJETA_NO_ENCONTRADA = 'No encontré esa tarjeta.';
export const ACCESIBILIDAD_TARJETA_NO_ENCONTRADA =
  'No encontré esa tarjeta. Usa Volver para regresar a Cuentas.';
export const TITULO_PAGAR_TARJETA = 'Registrar un pago a tu tarjeta';
/** Abre el formulario: el pago ya lo hiciste en tu banco; aquí solo se anota (`02 §14`, verbo primero). */
export const BTN_PAGAR = 'Registrar pago';
/** TalkBack: abre el formulario de pago en el detalle (`02 §15`). */
export const PISTA_PAGAR_TARJETA = 'Registra cuánto pagaste y de qué cuenta salió';
/** TalkBack: guarda el pago desde el detalle (`02 §15`). */
export const PISTA_GUARDAR_PAGO_TARJETA = 'Guarda el pago en tu libro';
export const CANDADO_COMPROMISO_12_MESES = 'Ver tus meses de los próximos 12 meses';
export const TITULO_DESDE_ULTIMO_CORTE = 'Desde tu último corte';
export const TITULO_DESDE_ALTA = 'Desde que la agregaste';
export const VACIO_MOVIMIENTOS_TARJETA = 'Todavía no hay compras ni pagos en esta tarjeta.';
export const MOVIMIENTO_SIN_TITULO = 'Movimiento';
export const TITULO_ESTADOS_CUENTA = 'Estados de cuenta';
export const BTN_LEER_PDF_BANCO = 'Leer el PDF de tu banco';
export const TITULO_CONFIGURACION = 'Configuración';
export const BTN_EDITAR_TARJETA = 'Editar tarjeta';
export const BTN_CORREGIR_SALDO = 'Corregir saldo';
/** Confirma la corrección (el que abre el panel dice "Corregir saldo"). */
export const BTN_GUARDAR_SALDO = 'Guardar saldo';
export const MENSAJE_SALDO_SIN_CAMBIO = 'Ese ya era el saldo. No cambié nada.';

/** Editar tarjeta y corregir saldo (`02 §8`). */
export const BTN_GUARDAR_CAMBIOS = 'Guardar cambios';
export const ETIQUETA_NOMBRE_TARJETA = 'Nombre';
export const ETIQUETA_ULTIMOS4 = 'Últimos 4 números (opcional)';
export const ETIQUETA_DIA_CORTE = 'Día de corte';
export const PREGUNTA_MODO_LIMITE = '¿Cómo sabes cuándo pagar?';
export const OPCION_LIMITE_DIA_MES = 'Un día del mes';
export const OPCION_LIMITE_DIAS_DESPUES = 'Días después del corte';
export const ETIQUETA_DIA_LIMITE_PAGO = 'Día límite de pago';
export const ETIQUETA_DIAS_PARA_PAGAR = 'Días para pagar después del corte';
export const ETIQUETA_LIMITE_CREDITO = 'Límite de crédito';
export const PREGUNTA_MODO_PAGO = '¿Cómo la pagas?';
export const ETIQUETA_TASA_ANUAL = 'Tasa anual (opcional)';
export const AYUDA_TASA_ANUAL = 'Solo la uso para decirte qué tarjeta conviene pagar primero.';
export const EJEMPLO_TASA_ANUAL = '45.5';
export const ERROR_NOMBRE_TARJETA = 'Escribe el nombre de la tarjeta.';
export const ERROR_ULTIMOS4_TARJETA = 'Los últimos 4 son cuatro números, o déjalo vacío.';
export const ERROR_DIA_CORTE = 'Escribe el día de corte, del 1 al 31.';
export const ERROR_DIA_LIMITE_PAGO = 'Escribe el día límite de pago, del 1 al 31.';
export const ERROR_DIAS_PARA_PAGAR = 'Escribe cuántos días tienes para pagar después del corte.';
export const ERROR_LIMITE_CREDITO = 'Escribe tu límite de crédito.';
export const ERROR_TASA_ANUAL = 'Escribe la tasa así: 45.5';
export const ERROR_GUARDAR_TARJETA = 'No pude guardar la tarjeta. Revisa el día de corte y el día límite.';
export const ETIQUETA_SENTIDO_DEBO = 'Debo';
export const ETIQUETA_SENTIDO_A_FAVOR = 'Tengo saldo a favor';
export const ETIQUETA_SALDO_SEGUN_BANCO = 'Saldo según tu banco';
export const ERROR_SALDO_SEGUN_BANCO = 'Escribe el saldo que dice tu banco.';
export const ERROR_CORREGIR_SALDO = 'No pude corregir el saldo. Intenta de nuevo.';

export function textoIntroCorregirSaldo(aFavor: boolean, monto: string): string {
  return aFavor
    ? `Según lo que llevo, tienes ${monto} a favor. Escribe lo que dice tu banco, sin contar meses sin intereses.`
    : `Según lo que llevo, debes ${monto}. Escribe lo que dice tu banco, sin contar meses sin intereses.`;
}

export function textoPrimerCorteEnApp(etiquetaProximoCorte: string): string {
  return `Tu primer corte con la app es el ${etiquetaProximoCorte}.`;
}

export const ETIQUETA_DEBES = 'Debes';
export function textoDeudaMeses(monto: string): string {
  return `De eso, ${monto} son meses sin intereses.`;
}
export const ETIQUETA_SALDO_A_FAVOR = 'Saldo a favor';
export const AYUDA_SALDO_A_FAVOR =
  'No se suma a tu dinero libre: se usa en tus próximas compras con esta tarjeta.';

/** TalkBack: saldo a favor en el resumen del detalle (E4-07). */
export function etiquetaAccesibleSaldoAFavorDetalle(monto: Centavos): string {
  return `${ETIQUETA_SALDO_A_FAVOR}: ${cifraEnPalabras(monto)}. ${AYUDA_SALDO_A_FAVOR}`;
}

export const ETIQUETA_PNGI = 'Para no generar intereses';
export function textoPagarPngiAntesDe(fechaLimite: string): string {
  return `Págalo a más tardar el ${fechaLimite}.`;
}
export const TEXTO_PNGI_CUBIERTO = 'Ya cubriste el pago de tu último corte.';
export function textoSinCorteDesdeAlta(etiquetaProximoCorte: string): string {
  return `Todavía no cierra ningún corte desde que la agregaste. El primero es el ${etiquetaProximoCorte}.`;
}
export const ETIQUETA_FECHA_LIMITE = 'Fecha límite';
export const ETIQUETA_PROXIMO_CORTE = 'Próximo corte';
export const ETIQUETA_DISPONIBLE = 'Disponible';

export function etiquetaAccesibleUsoTarjeta(porcentaje: number): string {
  return `Usas ${porcentaje} % de tu límite`;
}

/** TalkBack en la barra de uso: incluye límite y la marca del 30 % (el pie visual queda oculto). */
export function etiquetaAccesibleBarraUsoTarjeta(porcentaje: number, limite: Centavos): string {
  return `Usas ${porcentaje} % de tu límite de ${cifraEnPalabras(limite)}. La marca es el 30 %.`;
}

const TEXTO_TARJETA_CREDITO_LISTA = 'Tarjeta de crédito';
const TEXTO_MSI_FALTAN_LISTA = 'Meses sin intereses que faltan';
const TEXTO_NO_SUMA_DINERO_LIBRE = 'No se suma a tu dinero libre.';

/** TalkBack: fila de tarjeta en Cuentas → Debes (el detalle ya tiene filas propias). */
export function etiquetaAccesibleTarjetaEnLista(d: CuentaDebes, t: TarjetaVista | null): string {
  const aFavor = d.saldo < 0;
  const saldo = (aFavor ? -d.saldo : d.saldo) as Centavos;
  const partes = [
    d.nombre,
    aFavor ? ETIQUETA_SALDO_A_FAVOR : TEXTO_TARJETA_CREDITO_LISTA,
    `${contextoSaldoTarjeta(d.nombre, aFavor)} ${cifraEnPalabras(saldo)}`,
  ];
  if (d.meses > 0) {
    partes.push(`${TEXTO_MSI_FALTAN_LISTA}: ${cifraEnPalabras(d.meses)}`);
  }
  if (aFavor) {
    partes.push(TEXTO_NO_SUMA_DINERO_LIBRE);
  }
  if (t && t.pngi > 0) {
    partes.push(`${ETIQUETA_PNGI}: ${cifraEnPalabras(t.pngi)} antes del ${t.etiquetaFechaLimite}`);
  } else if (t) {
    partes.push(etiquetaAccesibleDato(ETIQUETA_FECHA_LIMITE, t.etiquetaFechaLimite));
    partes.push(etiquetaAccesibleDato(ETIQUETA_PROXIMO_CORTE, t.etiquetaProximoCorte));
  }
  if (t) {
    partes.push(etiquetaAccesibleBarraUsoTarjeta(t.usoPorcentaje, t.limiteCredito));
  } else if (d.limiteCredito !== null) {
    partes.push(`Límite: ${cifraEnPalabras(d.limiteCredito)}`);
  }
  return partes.join('. ');
}

export function textoUsoLimiteTarjeta(porcentaje: number, limite: string): string {
  return `Usas ${porcentaje} % de tu límite de ${limite}. La marca es el 30\u00a0%.`;
}

/** "Corta el 10 y pagas el 20." — resumen en configuración (no el formulario de edición). */
export function textoCicloTarjeta(ciclo: TarjetaEditada['ciclo']): string {
  const pago =
    ciclo.diaLimitePago !== undefined
      ? `pagas el ${ciclo.diaLimitePago}`
      : `tienes ${ciclo.diasParaPagar ?? 0} días para pagar`;
  return `Corta el ${ciclo.diaCorte} y ${pago}.`;
}

export function tituloEstadoCuenta(fechaCorte: string): string {
  return `Corte del ${fechaCorte}`;
}
export const ETIQUETA_SALDO_FAVOR_AL_CORTE = 'Saldo a favor al corte';
export const ETIQUETA_DEBIAS_DIA_CORTE = 'Lo que debías el día de corte';
export const ETIQUETA_PAGADO_DESDE_CORTE = 'Lo que ya pagaste desde entonces';
export function etiquetaSaldoAlCorte(saldoCorte: number): string {
  return saldoCorte < 0 ? ETIQUETA_SALDO_FAVOR_AL_CORTE : ETIQUETA_DEBIAS_DIA_CORTE;
}
export function textoFechaLimiteEstado(fechaLimite: string): string {
  return `Fecha límite: ${fechaLimite}`;
}

/** TalkBack: tarjeta de un corte cerrado en el historial del detalle. */
export function etiquetaAccesibleEstadoCuentaTarjeta(
  fechaCorte: string,
  saldoCorte: Centavos,
  pagosPosteriores: Centavos,
  pngi: Centavos,
  fechaLimite: string,
): string {
  const saldoEtiqueta = etiquetaSaldoAlCorte(saldoCorte);
  return [
    tituloEstadoCuenta(fechaCorte),
    `${saldoEtiqueta}: ${cifraEnPalabras(Math.abs(saldoCorte) as Centavos)}`,
    `${ETIQUETA_PAGADO_DESDE_CORTE}: ${cifraEnPalabras(pagosPosteriores)}`,
    `${ETIQUETA_PNGI}: ${cifraEnPalabras(pngi)}`,
    textoFechaLimiteEstado(fechaLimite),
  ].join('. ');
}

/** Meses sin intereses y pagos planeados (`02 §8`). */
export const TITULO_MESES_SIN_INTERESES = 'Meses sin intereses';
export const TITULO_COMPROMISO_MSI = 'Lo que pagarás en meses sin intereses';
export const SUBTITULO_COMPROMISO_MSI = 'Próximos 12 meses, por mes de fecha límite';
export const TITULO_PAGOS_PLANEADOS = 'Pagos planeados';

/** Confirmación de compra a meses por voz (CA-M4-06). */
export const TITULO_CONFIRMAR_MSI: Record<
  Extract<ResultadoTexto, { resultado: 'confirmar_msi' }>['motivo'],
  string
> = {
  monto_alto: 'Es un monto alto. Revísalo antes de guardar.',
  cuenta: '¿Con qué tarjeta fue?',
  aproximado: 'Confírmame la tarjeta.',
};

export function tituloCompraMsiMeses(meses: number): string {
  return `Compra a ${meses} meses sin intereses`;
}

export const APOYO_CONFIRMAR_MSI =
  'La compra cuenta completa como gasto hoy; cada mes aparto solo la mensualidad.';

export function preguntaTarjetaConfirmarMsi(falta: { motivo: string; alias?: string | null }): string {
  if (falta.motivo === 'no_encontrada' && falta.alias) {
    return `No tengo una tarjeta «${falta.alias}». ¿Con cuál fue?`;
  }
  return TITULO_CONFIRMAR_MSI.cuenta;
}

export const PREGUNTA_CATEGORIA_MSI = '¿En qué categoría va?';
export const ETIQUETA_DESCRIPCION_MSI = '¿Qué compraste? (opcional)';
export const EJEMPLO_DESCRIPCION_MSI = 'tele';
export const BTN_GUARDAR_MSI = 'Guardar';
/** Compra a meses dictada sin ninguna tarjeta registrada (antes salía la pregunta sin opciones). */
export const TEXTO_SIN_TARJETAS_MSI =
  'Aún no tienes tarjetas. Agrégala y vuelve aquí para guardar la compra.';
export const BTN_AGREGAR_TARJETA = 'Agregar tarjeta';
export const PISTA_AGREGAR_TARJETA_MSI = 'Abre el formulario de tarjeta nueva; la compra te espera aquí';
/** "Volver" en tarjeta nueva cuando se abrió desde la compra a meses. */
export const PISTA_VOLVER_COMPRA_MSI = 'Regresa a la compra a meses sin guardar la tarjeta';
/** Por qué "Guardar" sigue apagado. */
export const FALTA_TARJETA_MSI = 'Elige con qué tarjeta fue.';
export const FALTA_CATEGORIA_MSI = 'Elige en qué categoría va.';

export function subtituloPagosPlaneados(conPagos: boolean): string {
  return conPagos
    ? 'Aparto solo los pagos que vencen antes de tu próximo ingreso.'
    : 'Sin pagos planeados aparto lo que debes completo.';
}

export function textoConfirmarLiquidar(descripcion: string, restante: string): string {
  return `¿Liquidar ${descripcion}? Lo que falta, ${restante}, pasa a tu próximo pago de la tarjeta.`;
}

export function mensajeLiquidacionPlan(descripcion: string, monto: string): string {
  return `Listo: liquidaste ${descripcion} (${monto}).`;
}

export const BTN_SI_LIQUIDAR = 'Sí, liquidar';
export const BTN_LIQUIDAR_MESES = 'Liquidar meses';
export const BTN_GUARDAR_PAGO_PLANEADO = 'Guardar pago planeado';
export const BTN_AGREGAR_PAGO_PLANEADO = 'Agregar pago planeado';
export const BTN_QUITAR_PAGO_PLANEADO = 'Quitar';
export const BTN_SI_QUITAR_PAGO_PLANEADO = 'Sí, quitar';
/** Confirmación en línea: quitar un pago planeado no se puede deshacer. */
export const TEXTO_CONFIRMAR_QUITAR_PAGO_PLANEADO =
  '¿Quitar este pago planeado? Dejo de apartarlo y vuelvo a apartar lo que debes completo.';
export const MENSAJE_PAGO_PLANEADO_QUITADO = 'Quité ese pago. Ahora aparto lo que debes completo.';

export function mensajePagoPlaneadoApartado(monto: Centavos): string {
  return `Listo: aparto ${formatearCentavos(monto)} para cada pago planeado.`;
}
export const ERROR_MONTO_PAGO_PLANEADO = 'Escribe cuánto vas a pagar cada vez.';
export const ERROR_DIA_PAGO_PLANEADO = 'Escribe el día del mes, del 1 al 31.';

/** Formulario "Pagar tarjeta" y pregunta de liquidar meses. */
export const ETIQUETA_MONTO_PAGO = '¿Cuánto pagaste?';
export const PREGUNTA_CUENTA_PAGO = '¿De qué cuenta salió?';
export const ERROR_MONTO_PAGO = 'Escribe cuánto pagaste.';
export const ERROR_ORIGEN_PAGO = 'Elige de qué cuenta salió el pago.';
export const BTN_GUARDAR_PAGO = 'Guardar pago';
export const BTN_CANCELAR = 'Cancelar';
export const BTN_NO = 'No';

export function textoSaldoAFavorTrasPago(tarjeta: string, monto: string): string {
  return `Tu ${tarjeta} quedó con saldo a favor de ${monto}. No lo sumo a tu dinero libre.`;
}

export const AVISO_SALDO_A_FAVOR_EN_TARJETA = 'Va. El saldo a favor se queda en tu tarjeta.';

export function etiquetaSiLiquidar(descripcion: string): string {
  return `Sí, ${descripcion}`;
}

/** Bajo el campo que falta o está mal; qué hacer va junto al botón Guardar (`02 §14`). */
export const MARCA_CAMPO_CON_ERROR = 'Revisa este dato.';

/** Copy al elegir «No sé» en «¿El saldo ya incluye los meses?» (`02 §3.1`, CA-M2-12). */
export const AVISO_NO_SE_INCLUYE_MSI =
  'No lo resto: puede que cuente de más lo que debes, nunca de menos. Compáralo con tu próximo estado de cuenta.';

/** TalkBack: aviso dinámico tras elegir «No sé» en el formulario de tarjeta nueva. */
export function etiquetaAvisoNoSeIncluyeMsi(): string {
  return `Aviso: ${AVISO_NO_SE_INCLUYE_MSI}`;
}

/** TalkBack: fila etiqueta + valor en el resumen. */
export function etiquetaAccesibleDato(etiqueta: string, valor: string): string {
  return `${etiqueta}: ${valor}`;
}

/** TalkBack: compra o pago en la lista del detalle. */
export function etiquetaAccesibleMovimientoTarjeta(
  titulo: string,
  fecha: string,
  centavos: Centavos,
  esSalida: boolean,
): string {
  const monto = cifraEnPalabras(centavos, 'centavos');
  return `${titulo}, ${fecha}, ${esSalida ? 'gasto' : 'abono'} ${monto}`;
}

/** TalkBack: fila de compra a meses en el detalle. */
export function etiquetaAccesiblePlanMsi(
  descripcion: string,
  cuota: string,
  restantes: number,
  meses: number,
): string {
  return `${descripcion}, ${cuota} al mes, faltan ${restantes} de ${meses}`;
}

// ——— Agregar meses que ya tenía (`02 §8`) ———

export const BTN_AGREGAR_MESES_PREVIOS = 'Agregar meses que ya tenía';
export const BTN_GUARDAR_MESES_PREVIOS = 'Guardar meses';
export const PREGUNTA_SALDO_INCLUYE_MSI =
  '¿Lo que debes en esta tarjeta en la app ya incluye lo que te falta de esos meses?';
export const ERROR_FILAS_MSI = 'En cada compra a meses escribe la mensualidad y cuántas te faltan (1 a 48).';
export const ERROR_INCLUYE_MSI = 'Dime si lo que debes ya incluye esos meses.';

export function mensajeMesesAgregados(n: number): string {
  return n === 1 ? 'Agregué esa compra a meses.' : `Agregué esas ${n} compras a meses.`;
}

// ——— Renglón de la tarjeta en Cuentas (dirección B, tablero B5) ———

export const BTN_PAGAR_LISTA = 'Pagar';
export const PISTA_PAGAR_LISTA = 'Abre la tarjeta con el pago listo para registrarlo';

/** «••4410 · la pagas completa» (sin repetir los últimos 4 si ya van en el nombre). */
export function subtituloTarjetaLista(
  d: Pick<CuentaDebes, 'nombre' | 'ultimos4'>,
  t: Pick<TarjetaVista, 'modo'> | null,
): string {
  const partes = [
    d.ultimos4 && !d.nombre.includes(d.ultimos4) ? `••${d.ultimos4}` : null,
    t ? (t.modo === 'totalero' ? 'la pagas completa' : 'no la pagas completa') : 'Tarjeta de crédito',
  ].filter((x): x is string => x !== null);
  return partes.join(' · ');
}

/** «Usas $1,850 de $15,000 · corte lun 9 nov» (B+, D6). */
export function textoUsasDeLimite(deuda: string, limite: string, corte: string): string {
  return `Usas ${deuda} de ${limite} · corte ${corte}`;
}

/** «12 %» al centro del anillo de uso (D6). */
export function textoPorcentajeUso(porcentaje: number): string {
  return `${porcentaje} %`;
}

/** «Usas 12 % de $15,000 · corte lun 9 nov». */
export function textoUsoCorteLista(porcentaje: number, limite: string, corte: string): string {
  return `Usas ${porcentaje} % de ${limite} · corte ${corte}`;
}

/** «Para no generar intereses, antes del jue 29». */
export function textoPngiLista(fechaLimite: string): string {
  return `Para no generar intereses, antes del ${fechaLimite}`;
}
