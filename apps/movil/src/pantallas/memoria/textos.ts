import type { AccionHecha, Recuerdo } from '../../servicios';

/** Redacción de «Lo que recuerdo de ti» (`02 §14`). */
export const TITULO = 'Lo que recuerdo de ti';
export const BAJADA = 'Lo aprendí de lo que me dices y corriges. Vive solo en este teléfono.';
export const VALOR_AJUSTES = 'Tus palabras y lo último que hice';
export const PISTA_AJUSTES = 'Abre lo que Finanvoz aprendió de ti y lo que ha hecho';
export const SECCION_NOMBRES = 'Cómo le dices a tus cuentas';
export const SECCION_CATEGORIAS = 'En qué categoría pones las cosas';
export const VACIO_MEMORIA =
  'Todavía no aprendo nada de ti. Corrígeme cuando ponga algo en la categoría equivocada y lo recuerdo.';
export const BTN_OLVIDAR = 'Olvidar';
export const BTN_OLVIDAR_TODO = 'Olvidar todo';
export const PREGUNTA_OLVIDAR_TODO = '¿Olvido todo lo que aprendí?';
export const TEXTO_OLVIDAR_TODO =
  'No se puede deshacer. Tus movimientos no cambian y tus cuentas conservan su nombre.';
export const BTN_SI_OLVIDAR = 'Sí, olvidar todo';
export const BTN_NO_OLVIDAR = 'No, conservarlo';
export const MENSAJE_OLVIDADO = 'Listo, ya no uso eso. Tus movimientos no cambian.';
export const MENSAJE_OLVIDE_TODO = 'Listo, olvidé todo lo que había aprendido.';
export const SECCION_HICE = 'Lo último que hice';
export const VACIO_HICE = 'Todavía no registro ni cambio nada por ti. Dime «tacos 80» y queda anotado.';
export const NOTA_HICE = 'No guardo lo que dijiste ni los montos: solo qué hice y cuándo.';

/** «Cuando dices «la morada», es Nu.» */
export const fraseRecuerdo = (r: Recuerdo) =>
  r.tipo === 'alias'
    ? `Cuando dices «${r.dicho}», es ${r.cuenta}.`
    : `Lo de «${r.dicho}» va en ${r.categoria}.`;

export const usosDe = (n: number) => (n === 1 ? 'Lo he usado 1 vez' : `Lo he usado ${n} veces`);

export const FRASE_ACCION: Readonly<Record<AccionHecha['accion'], string>> = {
  consultar: 'Contesté una pregunta',
  simular: 'Hice una simulación',
  aclarar: 'Te pedí un dato',
  fuera_de_alcance: 'Te dije que eso no lo hago',
  registrar: 'Registré un movimiento',
  corregir: 'Corregí un movimiento',
  anular: 'Borré un movimiento',
  repartir: 'Repartí un gasto en varias categorías',
  anotar: 'Guardé una nota o etiqueta',
  recordar: 'Cambié un recordatorio',
  patrimonio: 'Anoté algo que tienes o debes',
  declarar: 'Anoté una deuda, una cuenta o una persona',
  revisar_duplicados: 'Revisé movimientos repetidos',
  arqueo: 'Conté tu efectivo',
  gasto_compartido: 'Anoté un gasto compartido',
  tarjeta_ciclo: 'Cambié las fechas de una tarjeta',
  colchon: 'Cambié tu colchón',
  ingreso_recurrente: 'Cambié tu ingreso',
  saldo_cuenta: 'Ajusté el saldo de una cuenta',
  compromiso: 'Cambié un pago fijo',
  tanda: 'Cambié una tanda',
  apartar: 'Aparté dinero',
  sacar_apartado: 'Saqué dinero de un apartado',
  meta: 'Cambié una meta',
  regla_apartado: 'Cambié lo que aparto cuando te pagan',
  presupuesto: 'Cambié un presupuesto',
  mover_presupuesto: 'Moví dinero entre presupuestos',
  aviso_presupuesto: 'Cambié el aviso de un presupuesto',
};
