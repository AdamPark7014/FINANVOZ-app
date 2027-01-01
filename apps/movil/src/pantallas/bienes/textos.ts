import { partes, type Centavos, type PlainDate } from '@cartera/core';
import { TIPOS_ACTIVO, TIPOS_DEUDA, type PartidaDeclarada } from '../../servicios';
import { formatearCentavos, type FamiliaCategoria, type NombreIcono } from '../../ui';
import { fechaLarga } from '../analisis/textos';

/** Redacción de bienes, inversiones y créditos (`02 §14`): lo que tienes y debes fuera de tus cuentas. */
export type Clase = PartidaDeclarada['clase'];
export type TipoBien = (typeof TIPOS_ACTIVO)[number];
export type TipoDeuda = (typeof TIPOS_DEUDA)[number];
export type TipoPartida = TipoBien | TipoDeuda;

interface Cara {
  readonly etiqueta: string;
  /** El nombre con que se guarda si no escribes otro; el mismo que usa la voz («mi coche vale…»). */
  readonly nombre: string;
  readonly icono: NombreIcono;
  readonly familia: FamiliaCategoria;
}

const CARAS: Readonly<Record<TipoPartida, Cara>> = {
  inmueble: { etiqueta: 'Casa o terreno', nombre: 'Casa', icono: 'casa', familia: 'casa' },
  vehiculo: { etiqueta: 'Coche o moto', nombre: 'Coche', icono: 'coche', familia: 'transporte' },
  inversion: { etiqueta: 'Inversión', nombre: 'Inversiones', icono: 'tendencia', familia: 'super' },
  negocio: { etiqueta: 'Negocio', nombre: 'Negocio', icono: 'grafica', familia: 'antojos' },
  otro_bien: { etiqueta: 'Otra cosa', nombre: '', icono: 'destello', familia: 'otros' },
  hipoteca: { etiqueta: 'Hipoteca', nombre: 'Hipoteca', icono: 'casa', familia: 'casa' },
  credito_auto: {
    etiqueta: 'Crédito del coche',
    nombre: 'Crédito del coche',
    icono: 'coche',
    familia: 'transporte',
  },
  prestamo: { etiqueta: 'Préstamo', nombre: 'Préstamo', icono: 'banco', familia: 'salidas' },
  otra_deuda: { etiqueta: 'Otra deuda', nombre: '', icono: 'documento', familia: 'otros' },
};
/** Un tipo que esta versión no conoce (un respaldo de otra más nueva) se ve como «otra cosa». */
export const caraDe = (tipo: string): Cara => CARAS[tipo as TipoPartida] ?? CARAS.otro_bien;

const opciones = <T extends TipoPartida>(tipos: readonly T[]) =>
  tipos.map((valor) => ({
    valor,
    etiqueta: CARAS[valor].etiqueta,
    icono: CARAS[valor].icono,
    familia: CARAS[valor].familia,
  }));
export const OPCIONES_BIEN = opciones(TIPOS_ACTIVO);
export const OPCIONES_DEUDA = opciones(TIPOS_DEUDA);

export const OPCIONES_CLASE = [
  { valor: 'activo', etiqueta: 'Algo que tengo' },
  { valor: 'deuda', etiqueta: 'Un crédito que debo' },
] as const;

export const TITULO_SECCION = 'Bienes y créditos';
export const TITULO_TIENES = 'Lo que tienes';
export const TITULO_DEBES = 'Lo que debes';
export const BTN_AGREGAR = 'Agregar un bien o un crédito';
export const APOYO_AGREGAR = 'Tu casa, tu coche, tus inversiones o un préstamo';
export const PISTA_AGREGAR = 'Abre el formulario para agregarlo';

export const TITULO_NUEVO = '¿Qué quieres agregar?';
export const INTRO_NUEVO =
  'Cuenta en lo que tienes y debes, no en tu dinero libre. Tus tarjetas y lo que les debes a personas ya están aparte.';
export const PREGUNTA_CLASE = '¿Lo tienes o lo debes?';
export const PREGUNTA_TIPO = '¿Qué es?';
export const ETIQUETA_NOMBRE = 'Nombre';
export const EJEMPLO_NOMBRE = 'Terreno de Atlixco';
export const etiquetaMonto = (clase: Clase) =>
  clase === 'activo' ? '¿Cuánto vale hoy?' : '¿Cuánto debes hoy?';
export const ayudaMonto = (clase: Clase) =>
  clase === 'activo'
    ? 'Más o menos en cuánto lo venderías hoy.'
    : 'Lo que te falta por pagar. Viene en tu estado de cuenta.';
export const ETIQUETA_TASA = 'Tasa anual (opcional)';
export const AYUDA_TASA = 'En porcentaje, como 11 o 32.5. Sirve para decirte cuánto te cuesta.';
export const ETIQUETA_PAGO = '¿Cuánto pagas al mes? (opcional)';
export const AYUDA_PAGO = 'Para que lo aparte de tu dinero libre, agrégalo también en Pagos fijos.';
export const BTN_GUARDAR = 'Guardar';
export const BTN_GUARDAR_CAMBIOS = 'Guardar cambios';

export const ERROR_NOMBRE = 'Ponle un nombre para reconocerlo.';
export const ERROR_REPETIDO = 'Ya tienes algo con ese nombre. Ponle otro o edita el que ya está.';
export const ERROR_TASA = 'Escribe la tasa anual en porcentaje, como 11 o 32.5.';
export const ERROR_PAGO = 'Escribe cuánto pagas al mes, mayor que cero.';
export const ERROR_GUARDAR = 'No pude guardarlo. Intenta de nuevo.';
export const errorMonto = (clase: Clase) =>
  clase === 'activo' ? 'Escribe cuánto vale, mayor que cero.' : 'Escribe cuánto debes, mayor que cero.';

export const confirmacionAgregado = (nombre: string) => `Listo: agregué ${nombre}.`;
export const confirmacionQuitado = (nombre: string) => `Listo: quité ${nombre}.`;
export const LISTO_CAMBIOS = 'Listo: guardé los cambios.';
export const LISTO_DESHECHO = 'Listo: quedó como antes.';

export const TITULO_NO_ENCONTRADO = 'Bienes y créditos';
export const TEXTO_NO_ENCONTRADO = 'Esto ya no está. Quizá lo quitaste.';
export const BTN_QUITAR = 'Quitar';
export const BTN_QUITAR_SI = 'Sí, quitar';
export const BTN_CANCELAR = 'Cancelar';
export const textoQuitar = (clase: Clase) =>
  clase === 'activo'
    ? 'Deja de contar en lo que tienes. No mueve dinero de tus cuentas.'
    : 'Deja de contar en lo que debes. No mueve dinero de tus cuentas ni quita su pago fijo.';
export const BTN_COMPARAR = 'Comparar cómo pagar mis deudas';
export const AVISO_VIEJO = 'Este valor ya tiene más de seis meses; conviene actualizarlo.';

/** Puntos base a texto: 1150 → «11.5 %». */
export const porciento = (bp: number) => `${bp / 100}\u00a0%`;
/** Lo que va escrito en el campo de la tasa. */
export const tasaEscrita = (bp: number | null) => (bp === null ? '' : String(bp / 100));

/** «Al 11 % anual, pagas $8,000 al mes»; `null` si no se dijo nada. */
export function condiciones(p: Pick<PartidaDeclarada, 'tasaAnualBp' | 'pagoMensual'>): string | null {
  const t = p.tasaAnualBp === null ? null : `al ${porciento(p.tasaAnualBp)} anual`;
  const m = p.pagoMensual === null ? null : `pagas ${formatearCentavos(p.pagoMensual)} al mes`;
  const texto = [t, m].filter((x) => x !== null).join(', ');
  return texto === '' ? null : texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El renglón bajo el nombre en la lista. */
export function apoyoPartida(p: PartidaDeclarada): string {
  if (p.porActualizar) return 'Conviene actualizarlo';
  const { etiqueta } = caraDe(p.tipo);
  return condiciones(p) ?? (etiqueta === p.nombre ? `Al ${fechaLarga(p.fecha)}` : etiqueta);
}

/** «Valor que dijiste el 3 de octubre»; con el año si no es el de hoy. */
export function cuandoSeDijo(p: Pick<PartidaDeclarada, 'clase' | 'fecha'>, hoy: PlainDate): string {
  const anio = partes(p.fecha).anio === partes(hoy).anio ? '' : ` de ${partes(p.fecha).anio}`;
  return `${p.clase === 'activo' ? 'Lo que vale' : 'Lo que debes'}, dicho el ${fechaLarga(p.fecha)}${anio}`;
}

export const cifra = (monto: Centavos) => formatearCentavos(monto);
