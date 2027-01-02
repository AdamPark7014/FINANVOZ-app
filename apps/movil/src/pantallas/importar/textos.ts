import type { PlainDate } from '@cartera/core';
import { etiquetaDiaMes, type AnalisisCsv } from '../../servicios';
import { formatearCentavos } from '../../ui';

/** Redacción de importar el archivo del banco (`07 §8.1`, `02 §14`). */
export const TITULO = 'Importar del banco';
export const APOYO_FILA = 'Con el archivo CSV o Excel que descargas de tu banco';
export const FRASE_INICIO = ['Trae los movimientos de tu banco en un archivo.'];
export const FRASE_COLUMNAS = ['No reconocí las columnas. Dime qué trae cada una.'];
export const FRASE_NADA = ['No hay nada nuevo que agregar.'];
export const SECCION_PASOS = 'Así funciona';
export const PASOS = [
  'Descarga tus movimientos en CSV o Excel (.xlsx) desde la página de tu banco.',
  'Elige aquí ese archivo.',
  'Revisa la lista. Nada se agrega hasta que tú lo digas.',
] as const;
export const NOTA_PRIVADA = 'El archivo se lee en tu teléfono, no se guarda y no sale de aquí.';
export const ETIQUETA_CUENTA = '¿De qué cuenta es?';
export const SIN_CUENTAS = 'Primero agrega la cuenta de banco o la tarjeta de ese archivo.';
export const BTN_AGREGAR_CUENTA = 'Agregar una cuenta';
export const BTN_ELEGIR = 'Elegir archivo';
export const BTN_OTRO_ARCHIVO = 'Elegir otro archivo';
export const LEYENDO = 'Leyendo el archivo…';
export const ERROR_LEER = 'No pude abrir ese archivo. Inténtalo otra vez.';
export const ARCHIVO_VACIO = 'Ese archivo no trae movimientos que pueda leer.';
export const BTN_CONTINUAR = 'Continuar';

export const PAPELES = [
  { valor: 'fecha', etiqueta: 'Fecha' },
  { valor: 'descripcion', etiqueta: 'Descripción' },
  { valor: 'monto', etiqueta: 'Monto' },
  { valor: 'cargo', etiqueta: 'Lo que salió' },
  { valor: 'abono', etiqueta: 'Lo que entró' },
  { valor: 'nada', etiqueta: 'No la uses' },
] as const;
export type Papel = (typeof PAPELES)[number]['valor'];
export const tituloColumna = (n: number) => `Columna ${n}`;
export const FALTA_COLUMNAS =
  'Marca la fecha, la descripción y el monto. Si vienen aparte, marca lo que salió y lo que entró.';

export const SECCION_DUDOSOS = '¿Son los mismos?';
export const SECCION_NUEVOS = 'Se van a agregar';
export const NOTA_NUEVOS = 'Quita los que no quieras. Los que quites no vuelven a salir.';
export const RESPUESTAS = [
  { valor: 'mismo', etiqueta: 'Es el mismo' },
  { valor: 'otro', etiqueta: 'Es otro' },
] as const;
export type Respuesta = (typeof RESPUESTAS)[number]['valor'];

const varios = (n: number, uno: string, muchos: string) => (n === 1 ? uno : muchos.replace('#', String(n)));

/** La frase de la placa; las partes impares son cifras. */
export const fraseLista = (n: number) =>
  n === 0
    ? ['Revisa los que se parecen a otros que ya tienes.']
    : ['Encontré ', varios(n, '1 movimiento nuevo', '# movimientos nuevos'), '.'];

/** Lo que no se va a agregar y por qué. */
export function notasDe(a: AnalisisCsv): string[] {
  return [
    a.yaLosTenias > 0 ? varios(a.yaLosTenias, '1 ya lo tenías.', '# ya los tenías.') : null,
    a.anteriores > 0
      ? varios(
          a.anteriores,
          '1 es de antes de que agregaras la cuenta: ya está en su saldo.',
          '# son de antes de que agregaras la cuenta: ya están en su saldo.',
        )
      : null,
    a.sinLeer > 0 ? varios(a.sinLeer, '1 renglón no lo entendí.', '# renglones no los entendí.') : null,
  ].filter((t) => t !== null);
}

export const avisoFechas = (primera: PlainDate) =>
  `Leí las fechas como día y luego mes: el primero es del ${etiquetaDiaMes(primera)}. Si no es así, no lo agregues.`;
export const AVISO_SIGNO =
  'El archivo no dice qué entró y qué salió, así que todos cuentan como gastos. Quita los que no lo sean.';

export const yaTienes = (e: { fecha: PlainDate; descripcion: string | null; monto: number }) =>
  `Ya tienes: ${[e.descripcion, formatearCentavos(e.monto), etiquetaDiaMes(e.fecha)].filter(Boolean).join(' · ')}`;
export const textoFaltan = (n: number) =>
  varios(n, 'Falta decirme si 1 es el mismo.', 'Falta decirme si # son los mismos.');
export const textoGuardar = (n: number) =>
  n === 0 ? 'Guardar' : varios(n, 'Agregar 1 movimiento', 'Agregar # movimientos');

/** `acomodo`: sin agregar nada, el archivo sí cambió algo (pasó un movimiento a esta cuenta o unió un pago de tarjeta). */
export const fraseHecho = (n: number, acomodo = false) =>
  n > 0
    ? ['Agregué ', varios(n, '1 movimiento', '# movimientos'), '.']
    : acomodo
      ? ['Listo. No agregué ninguno nuevo; acomodé los que ya tenías.']
      : ['Listo, no agregué ninguno.'];
export const FRASE_DESHECHO = ['Los quité. Todo quedó como estaba.'];
export const NOTA_REVISAR = 'Los que no supe de qué eran quedaron por revisar en Análisis.';
export const BTN_VER = 'Ver movimientos';
export const BTN_DESHACER = 'Deshacer';
