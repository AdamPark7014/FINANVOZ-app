import type { Centavos } from '@cartera/core';
import {
  listarApartados,
  listarCuentas,
  listarMovimientos,
  listarPagosFijos,
  listarPersonas,
  listarPresupuestos,
  type Contexto,
  type DiaMovimientos,
} from '../../servicios';
import { normalizarBusqueda } from '../../servicios/movimientos';
import type { FamiliaCategoria, NombreIcono } from '../../ui';

/** A dónde lleva un resultado; solo ids, nunca montos ni nombres (regla 9). */
export type Destino = string | { readonly pathname: string; readonly params: Record<string, string> };

export interface Hallazgo {
  readonly clave: string;
  readonly titulo: string;
  readonly apoyo?: string;
  /** Saldo o monto, ya calculado por `servicios/`. */
  readonly monto?: Centavos;
  readonly icono: NombreIcono;
  readonly familia: FamiliaCategoria;
  readonly destino: Destino;
}

export interface Resultados {
  readonly pantallas: readonly Hallazgo[];
  readonly dinero: readonly Hallazgo[];
  readonly personas: readonly Hallazgo[];
  readonly plan: readonly Hallazgo[];
  readonly movimientos: readonly DiaMovimientos[];
  /** Hay más movimientos de los que se enseñan. */
  readonly hayMas: boolean;
  readonly total: number;
}

/** Lo que esta build puede abrir: ninguna entrada termina en una pantalla sin salida. */
export interface Disponibles {
  readonly compartidos: boolean;
  readonly deducciones: boolean;
  readonly meAlcanza: boolean;
  /** Captura y widget son solo de Android. */
  readonly android: boolean;
}

export const LIMITE_MOVIMIENTOS = 20;

interface Pantalla extends Hallazgo {
  /** Otras formas de pedirla. */
  readonly tambien: string;
  /** Sale antes de escribir. */
  readonly comun?: boolean;
  readonly solo?: keyof Disponibles;
}

const p = (
  destino: string,
  titulo: string,
  icono: NombreIcono,
  familia: FamiliaCategoria,
  tambien: string,
  extra: Pick<Pantalla, 'comun' | 'solo'> = {},
): Pantalla => ({ clave: destino, titulo, icono, familia, destino, tambien, ...extra });

/** Las pantallas y ajustes que se pueden abrir por su nombre o por cómo se les dice. */
const PANTALLAS: readonly Pantalla[] = [
  p('/me-alcanza', '¿Me alcanza?', 'pregunta', 'super', 'puedo comprar simular compra meses', {
    comun: true,
    solo: 'meAlcanza',
  }),
  p('/arqueo', 'Contar mi efectivo', 'billete', 'super', 'arqueo cartera monedas billetes', { comun: true }),
  p('/pagos-fijos', 'Pagos fijos', 'calendario', 'casa', 'renta luz agua internet recibos compromisos', {
    comun: true,
  }),
  p('/suscripciones', 'Suscripciones', 'repetir', 'salidas', 'streaming cargos cada mes', { comun: true }),
  p('/personas', 'Personas', 'personas', 'transporte', 'me deben les debo prestamos deudas', { comun: true }),
  p(
    '/importar',
    'Importar del banco',
    'descargar',
    'transporte',
    'csv excel archivo movimientos subir banco',
  ),
  p('/reporte', 'Reporte', 'documento', 'transporte', 'pdf excel exportar compartir resumen mes periodo'),
  p(
    '/memoria',
    'Lo que recuerdo de ti',
    'destello',
    'super',
    'memoria aprendido olvidar historial asistente',
  ),
  p('/simulador', '¿Qué pasa si…?', 'tendencia', 'transporte', 'simular simulador credito prestamo aumento'),
  p(
    '/calendario',
    'Calendario',
    'calendario',
    'casa',
    'saldo proyectado pronostico mes que viene dias pagos',
  ),
  p(
    '/deudas',
    'Salir de deudas',
    'flechaAbajo',
    'salidas',
    'pagar deudas avalancha bola de nieve intereses tasa',
  ),
  p(
    '/bienes/nuevo',
    'Agregar un bien o un crédito',
    'casa',
    'casa',
    'patrimonio inversion hipoteca coche prestamo terreno negocio infonavit',
  ),
  p(
    '/automatizaciones',
    'Automatizaciones',
    'campana',
    'antojos',
    'recordatorios recuerdame apartar solo reglas',
  ),
  p('/tandas', 'Tandas', 'repetir', 'antojos', 'ahorro grupo turno'),
  p('/compartido', 'Gastos compartidos', 'personas', 'antojos', 'dividir cuenta grupo roomies viaje', {
    solo: 'compartidos',
  }),
  p('/deducciones', 'Deducciones', 'documento', 'otros', 'impuestos sat factura', { solo: 'deducciones' }),
  p('/estado-cuenta', 'Leer un estado de cuenta', 'documento', 'transporte', 'pdf banco importar tarjeta'),
  p('/cuentas/nueva', 'Agregar una cuenta', 'mas', 'super', 'debito billetera ahorro banco nueva'),
  p('/tarjetas/nueva', 'Agregar una tarjeta de crédito', 'tarjeta', 'salidas', 'nueva corte'),
  p('/pagos-fijos/nuevo', 'Agregar un pago fijo', 'mas', 'casa', 'nuevo recibo renta'),
  p('/metas/nueva', 'Nueva meta', 'diana', 'super', 'ahorrar juntar sobre apartar'),
  p('/presupuestos/nuevo', 'Nuevo presupuesto', 'grafica', 'antojos', 'limite tope gastar'),
  p('/ajustes/ingreso', 'Mi ingreso', 'moneda', 'super', 'sueldo quincena cuanto me pagan'),
  p('/ajustes/voz', 'Voz', 'microfono', 'super', 'hablar escuchar contestar velocidad'),
  p('/ajustes/avisos', 'Avisos', 'campana', 'antojos', 'notificaciones recordatorios hora silencio'),
  p('/ajustes/captura', 'Captura automática', 'destello', 'salidas', 'notificaciones banco leer', {
    solo: 'android',
  }),
  p('/ajustes/widget', 'Widget', 'celular', 'transporte', 'pantalla de inicio montos', { solo: 'android' }),
  p('/ajustes/bloqueo', 'Bloqueo', 'candado', 'casa', 'huella pin face id seguridad ocultar'),
  p('/ajustes', 'Ajustes', 'cuadricula', 'otros', 'configuracion tema oscuro claro colchon apariencia'),
  p('/respaldo', 'Respaldo', 'nube', 'transporte', 'copia nube guardar exportar cambiar de telefono', {
    comun: true,
  }),
  p('/privacidad', 'Privacidad y tus datos', 'escudo', 'casa', 'borrar datos permisos descargar'),
  p('/plan', 'Finanvoz Plus', 'destello', 'antojos', 'suscripcion precio pagar plan gratis'),
  p('/ayuda', 'Ayuda', 'pregunta', 'salidas', 'dudas contacto correo soporte'),
];

function pantallasDe(d: Disponibles): readonly Pantalla[] {
  return PANTALLAS.filter((x) => x.solo === undefined || d[x.solo]);
}

/** Lo que se ofrece antes de escribir. */
export function pantallasComunes(d: Disponibles): readonly Hallazgo[] {
  return pantallasDe(d).filter((x) => x.comun);
}

/** Todas las palabras buscadas empiezan alguna palabra de lo que se compara. */
function coincide(buscado: string, ...campos: readonly (string | null | undefined)[]): boolean {
  const palabras = campos
    .filter(Boolean)
    .map((c) => normalizarBusqueda(c as string))
    .join(' ')
    .split(/[^a-z0-9ñ]+/);
  const partes = buscado.split(/[^a-z0-9ñ]+/).filter(Boolean);
  return partes.length > 0 && partes.every((b) => palabras.some((w) => w.startsWith(b)));
}

const de = (pathname: string, id: string): Destino => ({ pathname, params: { id } });

/** Busca en toda la app. Los datos y las cifras vienen de `servicios/`; aquí solo se filtran y se acomodan. */
export function buscarTodo(ctx: Contexto, texto: string, d: Disponibles): Resultados | null {
  const buscado = normalizarBusqueda(texto);
  if (buscado === '') return null;
  const si = (...campos: readonly (string | null | undefined)[]) => coincide(buscado, ...campos);

  const pantallas = pantallasDe(d).filter((x) => si(x.titulo, x.tambien));
  const cuentas = listarCuentas(ctx);
  const dinero: Hallazgo[] = [
    ...cuentas.tienes
      .filter((x) => si(x.nombre, x.ultimos4))
      .map((x) => ({
        clave: x.id,
        titulo: x.nombre,
        ...(x.ultimos4 ? { apoyo: `••${x.ultimos4}` } : {}),
        monto: x.saldo,
        icono: x.subtipo === 'efectivo' ? ('billete' as const) : ('banco' as const),
        familia: 'super' as const,
        destino: de('/cuentas/[id]', x.id),
      })),
    ...cuentas.debes
      .filter((x) => x.tipo === 'tarjeta' && si(x.nombre, x.ultimos4))
      .map((x) => ({
        clave: x.id,
        titulo: x.nombre,
        apoyo: x.ultimos4 ? `Tarjeta de crédito · ••${x.ultimos4}` : 'Tarjeta de crédito',
        monto: x.saldo,
        icono: 'tarjeta' as const,
        familia: 'salidas' as const,
        destino: de('/tarjetas/[id]', x.id),
      })),
  ];
  const personas: Hallazgo[] = listarPersonas(ctx)
    .filter((x) => si(x.nombre))
    .map((x) => ({
      clave: x.cuentaId,
      titulo: x.nombre,
      apoyo: x.saldo > 0 ? 'Te debe' : x.saldo < 0 ? 'Le debes' : 'Están a mano',
      ...(x.saldo !== 0 ? { monto: Math.abs(x.saldo) } : {}),
      icono: 'persona' as const,
      familia: 'transporte' as const,
      destino: de('/persona/[id]', x.cuentaId),
    }));
  const plan: Hallazgo[] = [
    ...listarApartados(ctx)
      .apartados.filter((x) => si(x.nombre))
      .map((x) => ({
        clave: x.id,
        titulo: x.nombre,
        apoyo: x.tipo === 'meta' ? 'Meta' : 'Sobre',
        monto: x.saldo,
        icono: 'diana' as const,
        familia: 'super' as const,
        destino: de('/metas/[id]', x.id),
      })),
    ...listarPresupuestos(ctx)
      .filter((x) => si(x.nombre))
      .map((x) => ({
        clave: x.id,
        titulo: x.nombre.charAt(0).toUpperCase() + x.nombre.slice(1),
        apoyo: 'Presupuesto',
        monto: x.tope,
        icono: 'grafica' as const,
        familia: 'antojos' as const,
        destino: de('/presupuestos/[id]', x.id),
      })),
    ...listarPagosFijos(ctx)
      .filter((x) => x.tarjetaId === null && x.tandaId === null && si(x.concepto))
      .map((x) => ({
        clave: x.id,
        titulo: x.concepto,
        apoyo: 'Pago fijo',
        monto: x.monto,
        icono: 'calendario' as const,
        familia: 'casa' as const,
        destino: de('/pagos-fijos/[id]', x.id),
      })),
  ];
  const encontrados = listarMovimientos(ctx, { texto, limite: LIMITE_MOVIMIENTOS + 1 });
  const cuantos = encontrados.reduce((s, x) => s + x.movimientos.length, 0);
  const hayMas = cuantos > LIMITE_MOVIMIENTOS;
  const movimientos = hayMas ? quitarUltimo(encontrados) : encontrados;
  return {
    pantallas,
    dinero,
    personas,
    plan,
    movimientos,
    hayMas,
    total:
      pantallas.length +
      dinero.length +
      personas.length +
      plan.length +
      Math.min(cuantos, LIMITE_MOVIMIENTOS),
  };
}

function quitarUltimo(dias: readonly DiaMovimientos[]): readonly DiaMovimientos[] {
  const ultimo = dias.at(-1);
  if (!ultimo) return dias;
  const resto = dias.slice(0, -1);
  return ultimo.movimientos.length > 1
    ? [...resto, { ...ultimo, movimientos: ultimo.movimientos.slice(0, -1) }]
    : resto;
}
