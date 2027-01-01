import { z } from 'zod';
import {
  ErrorDominio,
  construirConciliacion,
  type Centavos,
  type PlainDate,
  type Regla,
} from '@cartera/core';
import { CUENTAS_SISTEMA } from '@cartera/datos';
import {
  anteriorParaNube,
  interpretarReglas,
  lecturaTolerante,
  separarAnotaciones,
  sinTropiezos,
  normalizarAlias,
  type Ajuste,
  type CodigoLimite,
  resolverCuenta,
  type ContextoInterprete,
  type CuentaResolutor,
  type GastoCompartido,
  type Interpretacion,
  type LecturaDe,
  type Movimiento,
  type RefCuenta,
  type ResultadoNube,
  type ResultadoResolutor,
  type TurnoAnterior,
} from '@cartera/nlu';
/** Escritura bloqueada en solo lectura vía `exigirConsentimiento` (captura, arqueo y demás servicios igual). */
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { fijarColchon, obtenerColchon } from './ajustes';
import { aprenderAlias, categoriaAprendida } from './aprendizaje';
import { cuentaPorId, cuentasPropias, idCategoriaDe, type CuentaPropia } from './catalogo';
import { enTransaccion, type Contexto } from './contexto';
import type { CoberturaAutomatica } from './cobertura';
import { gruposAbiertosConNombre } from './compartido';
import {
  CONSULTAS_GRATIS,
  respuestaSoloPlus,
  responderConsulta,
  tienePlantilla,
  type RespuestaConsulta,
} from './consultas';
import { funcionesPlan } from './plan';
import { politicaDe, vigilar } from './acciones';
import {
  buscarPersonas,
  crearPersona,
  deudaSinAnotar,
  listarPersonas,
  registrarDeudaAnterior,
} from './personas';
import { anotarMovimiento, normalizarEtiqueta } from './notas';
import { proponerCuentasNuevas, type PropuestaDicha } from './declarar-voz';
import type { AplicacionRegla } from './apartados';
import { aplicarPlan, esAjustePlan, type ResultadoPlan } from './planear-voz';
import { configurarCicloPorVoz, type TarjetaEditada, type TarjetaPorAgregar } from './config-tarjetas';
import {
  anularPorVoz,
  aplicaDirecto,
  aplicarCorreccion,
  buscarDuplicados,
  buscarMovimientos,
  configurarCompromiso,
  resumenTransaccion,
  type CambiosResueltos,
  type CompromisoConfigurado,
  type ResumenTransaccion,
} from './correcciones';
import {
  registrarCuentaDividida,
  resolverParticipantes,
  type CuentaDivididaRegistrada,
  type EntradaCuentaDividida,
} from './cuenta-dividida';
import { registrarMovimiento, type EntradaMovimiento } from './formulario';
import {
  pasarAMeses,
  registrarCompraMsi,
  type CompraMsiRegistrada,
  type EntradaCompraMsi,
  type PreguntaLiquidar,
} from './msi';
import type { ConsultaMeAlcanza } from './me-alcanza';
import type { MovimientoVista } from './movimientos';
import { esSaludEnEfectivo } from './deducciones';
import { contextoNube, fechasDelIngreso, type NivelNube } from './nube';
import { configurarIngreso, proximoPago } from './onboarding';
import { contactosInterprete } from './personas';
import { borrarAjuste, escribirAjuste, leerAjuste, listarAjustes } from './preferencias';
import { ingresoPrincipal, validarRegla } from './programados';
import {
  aportarTanda,
  cobrarTanda,
  listarTandas,
  proponerTandaPorVoz,
  type MovimientoTanda,
  type PropuestaTanda,
} from './tandas';

/** Tope del registro optimista (`06 §7`): suma de montos ≤ $5,000. */
export const TOPE_OPTIMISTA: Centavos = 500_000;

export type OrigenDictado = 'voz' | 'texto';

/** Lo que muestra el aviso "Registré: Coca $25 · Antojos · Efectivo — Deshacer". */
export interface ResumenMovimiento {
  readonly transaccionId: string;
  readonly tipo: EntradaMovimiento['tipo'];
  readonly descripcion: string | null;
  readonly monto: Centavos;
  readonly categoria: string | null;
  readonly cuenta: string;
  readonly porAsignar: boolean;
  /** Pago fijo o ingreso que este movimiento cubrió solo (E3.5), o la pregunta si el monto no coincide. */
  readonly cobertura: CoberturaAutomatica | null;
  /** Un pago que dejó saldo a favor con meses activos (CA-M4-10). */
  readonly preguntaLiquidar: PreguntaLiquidar | null;
  /** Gasto de salud en efectivo: Hoy muestra el aviso preventivo de deducciones (`02 §24`, CA-M12-04). */
  readonly avisoDeducible: boolean;
  /** Lo que apartaron las reglas de ingreso al registrarlo (E23); no viene si ninguna corrió. */
  readonly apartado?: readonly AplicacionRegla[];
}

/** Compra a meses dictada que necesita confirmación (monto alto, tarjeta ambigua o aproximada). */
export interface PropuestaCompraMsi {
  readonly entrada: Omit<EntradaCompraMsi, 'tarjetaId'> & { readonly tarjetaId?: string };
  /** Si falta, las tarjetas de crédito candidatas. */
  readonly faltaTarjeta: Omit<CuentaPorElegir, 'campo'> | null;
}

/**
 * Cuenta dividida dictada (`02 §17`): siempre se confirma, con chips de contactos para cada parte ("¿Con
 * quién?"). Los nombres dichos que coinciden con un contacto ya vienen elegidos.
 */
export interface PropuestaCuentaDividida {
  readonly total: Centavos;
  /** Partes contándote a ti; `null` si no lo dijo. */
  readonly partes: number | null;
  readonly categoria: string;
  readonly fecha: PlainDate;
  readonly descripcion: string | null;
  /** Con qué pagaste (o la cuenta puente "por asignar"); `null` si falta elegirla. */
  readonly origenId: string | null;
  readonly faltaOrigen: Omit<CuentaPorElegir, 'campo'> | null;
  /** Contactos reconocidos entre los nombres dichos. */
  readonly personaIds: readonly string[];
  /** Nombres dichos que no son de ningún contacto (o de varios): "¿Lo agrego?". */
  readonly sinResolver: readonly string[];
}

/**
 * Gasto compartido dictado (`02 §27`): siempre se confirma antes de compartirlo; "Guardar" llama
 * `agregarGastoCompartido`. Lo que no se dijo (quién pagó, con quién si hay varios grupos) lo pregunta la tarjeta.
 */
/** Aportación o cobro de tanda dictado que necesita confirmación (varias tandas, cuenta ambigua, aproximado o monto alto). */
export interface PropuestaTandaConfirmar {
  readonly tipo: 'aportacion_tanda' | 'cobro_tanda';
  readonly monto: Centavos;
  readonly fecha: PlainDate;
  /** Si solo hay una tanda activa, ya viene elegida. */
  readonly tandaId: string | null;
  readonly tandas: readonly { readonly id: string; readonly nombre: string }[];
  readonly cuentaId: string | null;
  readonly faltaCuenta: Omit<CuentaPorElegir, 'campo'> | null;
  readonly claveIdempotencia?: string;
}

export interface PropuestaGastoCompartido {
  readonly total: Centavos;
  readonly descripcion: string | null;
  readonly categoria: string;
  readonly fecha: PlainDate;
  /** `null` si no dijo quién pagó. */
  readonly pagueYo: boolean | null;
  /** Tu parte en puntos base: 5000 = mitad y mitad; 6000 = pones 60 %. */
  readonly miParteBp: number;
  /** `null` si hay varios grupos abiertos y no quedó claro con quién. */
  readonly grupoId: string | null;
  readonly grupos: readonly { readonly id: string; readonly nombre: string }[];
}

/** Cuenta que falta elegir en la tarjeta de confirmación. */
export interface CuentaPorElegir {
  /** `personaId`: hay dos personas con ese nombre («¿Cuál Juan?»). */
  readonly campo: 'origenId' | 'destinoId' | 'personaId';
  readonly motivo: 'ambigua' | 'no_encontrada' | 'aproximado';
  /** Alias dicho (para "No tengo una cuenta «azul». ¿La agrego?"). */
  readonly alias: string | null;
  readonly candidatas: readonly { readonly id: string; readonly nombre: string }[];
}

/**
 * Colchón, ingreso o saldo de una cuenta dictados en Hoy (K02, K03, K04 del golden set): nada se guarda hasta
 * "Guardar" (`confirmarAjuste`), porque cambian lo que la app aparta o cuánto dice que tienes.
 */
export type PropuestaAjuste =
  | {
      readonly tipo: 'colchon';
      readonly monto: Centavos;
      /** El colchón de hoy ("Cambia tu colchón de $500 a $3,000"). */
      readonly actual: Centavos;
    }
  | {
      readonly tipo: 'ingreso';
      readonly concepto: string;
      readonly monto: Centavos;
      readonly regla: Regla;
      readonly proximoPago: PlainDate | null;
      /** El ingreso que reemplaza, si ya había uno. */
      readonly anterior: { readonly concepto: string; readonly monto: Centavos } | null;
    }
  | {
      readonly tipo: 'saldo_cuenta';
      /** Lo que dice la persona que hay en la cuenta (conciliación, `04 §4` caso 22). */
      readonly monto: Centavos;
      /** `null` si falta elegirla. */
      readonly cuentaId: string | null;
      /** Lo que dice la app hoy de esa cuenta; `null` si falta elegirla. */
      readonly saldoActual: Centavos | null;
      readonly faltaCuenta: Omit<CuentaPorElegir, 'campo'> | null;
    };

/** Lo que guardó "Guardar" de una `PropuestaAjuste`. */
export type AjusteGuardado =
  | { readonly tipo: 'colchon'; readonly monto: Centavos; readonly anterior: Centavos }
  | { readonly tipo: 'ingreso'; readonly programadoId: string }
  | {
      readonly tipo: 'saldo_cuenta';
      readonly cuentaId: string;
      readonly saldo: Centavos;
      /** La conciliación; `null` si el saldo ya coincidía. */
      readonly transaccionId: string | null;
    };

/** Movimiento interpretado que necesita confirmación (`02 §5`, `06 §7`). */
export interface PropuestaMovimiento {
  /** Lo que ya se sabe, con las cuentas que sí se resolvieron. */
  readonly entrada: Partial<EntradaMovimiento> & {
    readonly tipo: EntradaMovimiento['tipo'];
    readonly monto: Centavos;
  };
  readonly faltan: readonly CuentaPorElegir[];
  /** Con quién fue un préstamo o un pago entre personas. */
  readonly persona?: PersonaDicha;
}

/** Nota y etiquetas dichas junto con el movimiento. */
export interface AnotacionDicha {
  readonly nota: string | null;
  readonly etiquetas: readonly string[];
}

export interface PersonaDicha {
  readonly nombre: string;
  /** Todavía no está en la lista: se agrega al guardar. */
  readonly nueva: boolean;
}

/** Por qué una frase quedó "por interpretar". */
export type MotivoPorInterpretar = 'sin_nube' | 'sin_red' | 'limite' | 'error';

/**
 * Lo que el intérprete entendió pero esta versión todavía no hace por voz. `movimiento_compartido`: anular o
 * corregir un gasto compartido se hace desde Gastos compartidos, para que el cambio le llegue a tu pareja (M16).
 */
export type MotivoNoSoportado =
  /** Aportación o cobro de tanda sin ninguna tanda dada de alta: el mensaje dice cómo agregarla hablando. */
  | 'sin_tanda'
  | 'intencion'
  | 'ajuste'
  | 'consulta'
  | 'meses_sin_tarjeta'
  | 'correccion'
  | 'movimiento_compartido';

export type AccionElegir = 'corregir' | 'anular' | 'pasar_a_meses';

export type ResultadoTexto =
  | {
      readonly resultado: 'registrado';
      /** Token de "Deshacer" (5 s). */
      readonly deshacer: string;
      readonly movimientos: readonly ResumenMovimiento[];
    }
  | {
      readonly resultado: 'confirmar';
      readonly motivo: 'monto_alto' | 'cuenta' | 'aproximado' | 'impuestos' | 'persona' | 'platicado';
      readonly propuestas: readonly PropuestaMovimiento[];
      /** Nota y etiquetas dichas en la misma frase: se ponen al guardar (`06 §9.18`). */
      readonly anotar?: AnotacionDicha;
    }
  /** Una frase con varias cosas que se guardan distinto («tenis a 6 meses y 80 de tacos»): cada una, su tarjeta. */
  | { readonly resultado: 'varios'; readonly resultados: readonly ResultadoTexto[] }
  /** Deuda que ya existía, cuenta o persona nueva, o cambio de tipo (`servicios/declarar-voz`): siempre se confirma. */
  | { readonly resultado: 'confirmar_dicho'; readonly propuesta: PropuestaDicha }
  /** Alta de una tanda dicha con datos por completar: el flujo pregunta lo que falte. */
  | { readonly resultado: 'tanda_dicha'; readonly lectura: LecturaDe<'tanda'> }
  /** "Lo guardé; lo interpreto cuando tengas internet." */
  | {
      readonly resultado: 'por_interpretar';
      readonly id: string;
      readonly motivo: MotivoPorInterpretar;
      /** Con `motivo: 'limite'`: cuál se agotó (CA-M7-02: el mensaje del mes es distinto al del día). */
      readonly limite?: CodigoLimite;
    }
  /** Consulta tipada (`06 §6`): respuesta en plantilla y el filtro de "Ver movimientos". */
  | { readonly resultado: 'consulta'; readonly respuesta: RespuestaConsulta }
  /** "¿Me alcanza para unos tenis de 1,500?": la pantalla abre "¿Me alcanza?" y llama `meAlcanza(ctx, consulta)`. */
  | { readonly resultado: 'me_alcanza'; readonly consulta: ConsultaMeAlcanza }
  /** Pregunta abierta (Q13, `06 §6`): la pantalla llama `explicar(ctx, pregunta, { nube })` (Plus). */
  | { readonly resultado: 'explicar'; readonly pregunta: string }
  /** "Traigo 300": abre el arqueo con lo que dijo (`02 §7`); nada se registra sin confirmar (E7). */
  | { readonly resultado: 'arqueo'; readonly efectivoReal: Centavos }
  | {
      readonly resultado: 'corregido';
      readonly antes: ResumenTransaccion;
      readonly despues: ResumenTransaccion;
      readonly deshacer: string;
    }
  | { readonly resultado: 'anulado'; readonly movimiento: ResumenTransaccion; readonly deshacer: string }
  | {
      readonly resultado: 'pasar_a_meses';
      /** La compra a meses que reemplazó al cargo (CA-M4-09). */
      readonly movimiento: ResumenTransaccion;
      readonly meses: number;
      readonly planId: string;
      readonly deshacer: string;
    }
  /** Compra a meses registrada (CA-M4-06): plan, calendario y compromiso por mes. */
  | { readonly resultado: 'registrado_msi'; readonly compra: CompraMsiRegistrada; readonly deshacer: string }
  /** Compra a meses que necesita confirmación; "Guardar" llama `confirmarCompraMsi`. */
  | {
      readonly resultado: 'confirmar_msi';
      readonly motivo: 'monto_alto' | 'cuenta' | 'aproximado';
      readonly propuesta: PropuestaCompraMsi;
    }
  /** Cuenta dividida dictada: "Guardar" llama `confirmarCuentaDividida` (CA-M8-01). */
  | { readonly resultado: 'confirmar_division'; readonly propuesta: PropuestaCuentaDividida }
  /** Gasto compartido con la pareja dictado: "Guardar" llama `agregarGastoCompartido` (`02 §27`). */
  | { readonly resultado: 'confirmar_compartido'; readonly propuesta: PropuestaGastoCompartido }
  /** Gasto compartido dictado sin ningún grupo abierto: primero hay que vincularse. */
  | { readonly resultado: 'sin_pareja' }
  | {
      readonly resultado: 'registrado_division';
      readonly registro: CuentaDivididaRegistrada;
      readonly total: Centavos;
      readonly descripcion: string | null;
      readonly deshacer: string;
    }
  /** "Mi Nu corta el 28 y pago el 18" sobre una tarjeta existente. */
  | {
      readonly resultado: 'tarjeta_configurada';
      readonly tarjeta: string;
      readonly editada: TarjetaEditada;
      readonly deshacer: string | null;
    }
  /** La tarjeta dictada no existe: abrir el formulario prellenado (el saldo es obligatorio). */
  | {
      readonly resultado: 'tarjeta_por_agregar';
      readonly prellenado: TarjetaPorAgregar;
      readonly candidatas: readonly { readonly id: string; readonly nombre: string }[];
    }
  /** Varias coincidencias, una de hace más de 48 h, o falta la cuenta nueva: chips para elegir (`06 §7`). */
  | {
      readonly resultado: 'elegir';
      readonly accion: AccionElegir;
      readonly candidatos: readonly MovimientoVista[];
      readonly cambios?: CambiosResueltos;
      readonly meses?: number;
      readonly faltaCuenta?: CuentaPorElegir;
    }
  | { readonly resultado: 'no_encontrado'; readonly accion: AccionElegir | 'duplicados' }
  | { readonly resultado: 'duplicados'; readonly grupos: readonly (readonly MovimientoVista[])[] }
  | { readonly resultado: 'configurado'; readonly compromiso: CompromisoConfigurado }
  /** K03–K04 ("me pagan 8 mil cada quincena", "tengo 4,200 en BBVA"): "Guardar" llama `confirmarAjuste`. */
  | { readonly resultado: 'confirmar_ajuste'; readonly propuesta: PropuestaAjuste }
  /** K02 ("quiero 500 de colchón"): ya aplicado, con Deshacer (`k:<anterior>`) que regresa al anterior. */
  | {
      readonly resultado: 'colchon_configurado';
      readonly monto: Centavos;
      readonly anterior: Centavos;
      readonly deshacer: string;
    }
  /** Apartar, metas, reglas y presupuestos (E18, E19, E23): hecho, o por qué no se hizo (`deshacer: null`). */
  | Extract<ResultadoPlan, { resultado: 'plan' }>
  /** TK01 "entré a una tanda…": formulario prellenado con el calendario de E11; "Guardar" llama `crearTanda`. */
  | { readonly resultado: 'tanda_por_crear'; readonly propuesta: PropuestaTanda }
  /** "Di mi tanda" / "me tocó la tanda" (TK02) que necesita confirmación; "Guardar" llama `confirmarTanda`. */
  | {
      readonly resultado: 'confirmar_tanda';
      readonly motivo: 'monto_alto' | 'cuenta' | 'aproximado' | 'tanda';
      readonly propuesta: PropuestaTandaConfirmar;
    }
  /** "Di mi tanda" / "me tocó la tanda" (TK02) con una sola tanda activa: ni gasto ni ingreso. */
  | {
      readonly resultado: 'registrado_tanda';
      readonly tipo: 'aportacion_tanda' | 'cobro_tanda';
      readonly movimiento: MovimientoTanda;
    }
  | {
      readonly resultado: 'aclarar';
      readonly motivo: Extract<Interpretacion, { intencion: 'aclarar' }>['motivo'];
      readonly pregunta: string;
      readonly opciones: readonly string[];
      /** La frase original, para volver a mandarla con la opción elegida. */
      readonly texto: string;
    }
  /** `texto_largo`: la frase pasa de 500 caracteres y no viaja a la nube ("Dilo más corto"). */
  | { readonly resultado: 'no_entendi'; readonly motivo?: 'texto_largo' }
  | { readonly resultado: 'no_soportado'; readonly motivo: MotivoNoSoportado }
  | {
      readonly resultado: 'fuera_de_alcance';
      readonly motivo: Extract<Interpretacion, { intencion: 'fuera_de_alcance' }>['motivo'] | null;
    };

/** Resultados que ya escribieron algo (o que no necesitan a la persona): la cola los da por terminados. */
const AUTOMATICOS = new Set<ResultadoTexto['resultado']>([
  'registrado',
  'registrado_msi',
  'registrado_division',
  'registrado_tanda',
  'tarjeta_configurada',
  'corregido',
  'anulado',
  'pasar_a_meses',
  'configurado',
  'colchon_configurado',
  'plan',
  'consulta',
  'me_alcanza',
  'explicar',
]);

/** Intenciones que tocan movimientos ya registrados (el nivel 0 las aplica solo si la cola está vacía). */
const CAMBIAN_LO_REGISTRADO = new Set<Interpretacion['intencion']>([
  'anular',
  'corregir',
  'revisar_duplicados',
]);

/** Texto máximo de `POST /nlu/interpretar` (`TEXTO_MAXIMO_NUBE` de `@cartera/nlu`): más largo es un 400. */
const TEXTO_MAXIMO_NUBE = 500;

function tipoResolutor(c: CuentaPropia): CuentaResolutor['tipo'] | null {
  switch (c.subtipo) {
    case 'efectivo':
      return 'efectivo';
    case 'debito':
      return 'debito';
    case 'billetera':
      return 'billetera';
    case 'tarjeta_credito':
      return 'credito';
    default:
      return null; // ahorro: solo si se nombra (`cuentasAhorro`)
  }
}

/** Las cuentas propias como las ve el resolutor (también «Voy entendiendo», `servicios/entendiendo`). */
export function cuentasResolutor(ctx: Contexto): CuentaResolutor[] {
  const salida: CuentaResolutor[] = [];
  for (const c of cuentasPropias(ctx)) {
    const tipo = tipoResolutor(c);
    if (tipo) salida.push({ id: c.id, tipo, nombre: c.nombre, alias: c.alias, espacio: 'personal' });
  }
  return salida;
}

const PALABRAS_AHORRO = ['ahorro', 'ahorros'];

/**
 * Las cuentas de ahorro: solo cuentan cuando se nombran («pasé 500 a mi ahorro»). Nunca son «la tarjeta» ni la cuenta
 * que se supone cuando no se dijo ninguna.
 */
function cuentasAhorro(ctx: Contexto): CuentaResolutor[] {
  return cuentasPropias(ctx)
    .filter((c) => c.subtipo === 'ahorro')
    .map((c) => ({
      id: c.id,
      tipo: 'debito' as const,
      nombre: c.nombre,
      alias: [...new Set([...c.alias, ...PALABRAS_AHORRO])],
      espacio: 'personal' as const,
    }));
}

/** Contexto mínimo del nivel 0 (`06 §4`): tipos y alias de cuentas, alias de contactos, fecha. */
export function contextoInterprete(
  ctx: Contexto,
  cuentas: readonly CuentaResolutor[] = cuentasResolutor(ctx),
  fecha: PlainDate = ctx.reloj.hoy(),
): ContextoInterprete {
  // Las fechas del ingreso dan «esta quincena», «hasta la quincena» y «¿y si espero a la quincena?» sin nube.
  const { ultimoIngreso, proximoIngreso } = fechasDelIngreso(ctx, fecha);
  return {
    fecha_referencia: fecha,
    espacios: ['personal'],
    cuentas: [...cuentas, ...cuentasAhorro(ctx)].map((c) => ({
      tipo: c.tipo,
      alias: c.alias,
      espacio: 'personal',
    })),
    contactos: contactosInterprete(ctx),
    ...(ultimoIngreso ? { ultimo_ingreso: ultimoIngreso } : {}),
    ...(proximoIngreso ? { proximo_ingreso: proximoIngreso } : {}),
  };
}

type Resuelta = { id: string } | { falta: Omit<CuentaPorElegir, 'campo'> };

function resolverRef(
  ref: RefCuenta | undefined,
  sentido: 'sale' | 'entra',
  cuentas: readonly CuentaResolutor[],
  permitePuente: boolean,
): Resuelta {
  const r: ResultadoResolutor = resolverCuenta(
    ref
      ? { tipo: ref.tipo, ...(ref.alias !== undefined ? { alias: ref.alias } : {}) }
      : { tipo: 'desconocido' },
    cuentas,
  );
  const nombre = (id: string) => cuentas.find((c) => c.id === id)?.nombre ?? '';
  const todas = cuentas.map((c) => ({ id: c.id, nombre: c.nombre }));
  switch (r.resultado) {
    case 'cuenta':
      return r.aproximado
        ? {
            falta: {
              motivo: 'aproximado',
              alias: ref?.alias ?? null,
              candidatas: [{ id: r.cuenta, nombre: nombre(r.cuenta) }],
            },
          }
        : { id: r.cuenta };
    case 'por_asignar':
      if (permitePuente) {
        return { id: sentido === 'sale' ? CUENTAS_SISTEMA.porAsignar : CUENTAS_SISTEMA.porAsignarEntradas };
      }
      return { falta: { motivo: 'ambigua', alias: null, candidatas: todas } };
    case 'ambigua':
      return {
        falta: {
          motivo: 'ambigua',
          alias: ref?.alias ?? null,
          candidatas: r.candidatas.map((id) => ({ id, nombre: nombre(id) })),
        },
      };
    case 'no_encontrada':
      return { falta: { motivo: 'no_encontrada', alias: ref?.alias ?? null, candidatas: todas } };
  }
}

const DESCRIPCION_PRESTAMO = {
  prestamo_otorgado: (n: string) => `Préstamo a ${n}`,
  pago_prestamo: (n: string) => `Pago a ${n}`,
  prestamo_recibido: (n: string) => `Préstamo de ${n}`,
  cobro_prestamo: (n: string) => `${n} te pagó`,
} as const;

/** «mi hermana lety» dicho en minúsculas → «Hermana Lety», como lo escribiría la persona en su lista. */
export function nombrePropio(dicho: string): string {
  return dicho
    .trim()
    .replace(/^(?:mi|a mi|el|la) (?=\S)/iu, '')
    .replace(/(^|\s)(\p{Ll})/gu, (todo, antes: string, letra: string, i: number) =>
      i > 0 && /^\s(?:de|del|la|las|los|y)(?:\s|$)/u.test(dicho.trim().slice(i))
        ? todo
        : `${antes}${letra.toLocaleUpperCase('es-MX')}`,
    )
    .slice(0, 80);
}

/** La misma propuesta de préstamo con otra persona («no, fue a mi hermano»); `null` si hay dos con ese nombre. */
export function conOtraPersona(
  ctx: Contexto,
  p: PropuestaMovimiento,
  dicha: string,
): PropuestaMovimiento | null {
  const { tipo } = p.entrada;
  if (!p.persona || !(tipo in DESCRIPCION_PRESTAMO)) return null;
  const [unica, otra] = buscarPersonas(ctx, dicha);
  if (otra) return null;
  const nombre = unica?.nombre ?? nombrePropio(dicha);
  const describir = DESCRIPCION_PRESTAMO[tipo as keyof typeof DESCRIPCION_PRESTAMO];
  const { personaId: _personaId, ...entrada } = p.entrada as typeof p.entrada & { personaId?: string };
  void _personaId;
  return {
    ...p,
    entrada: {
      ...entrada,
      ...(unica ? { personaId: unica.cuentaId } : {}),
      descripcion: (p.entrada.descripcion ?? '').replace(describir(p.persona.nombre), () =>
        describir(nombre),
      ),
    } as PropuestaMovimiento['entrada'],
    faltan: p.faltan.filter((f) => f.campo !== 'personaId'),
    persona: { nombre, nueva: !unica },
  };
}

/** Convierte un movimiento interpretado en una entrada del formulario, o `null` si su tipo aún no se registra. */
function aPropuesta(
  ctx: Contexto,
  dicho: Movimiento,
  sinAhorro: readonly CuentaResolutor[],
): PropuestaMovimiento | null {
  const alias = normalizarAlias(dicho.origen?.alias ?? '');
  // «Saqué 500 de mi ahorro»: en el libro es pasar dinero del ahorro al efectivo.
  const delAhorro =
    dicho.tipo === 'retiro_efectivo' &&
    cuentasAhorro(ctx).some((c) => c.alias.some((a) => normalizarAlias(a) === alias));
  const m: Movimiento = delAhorro
    ? { ...dicho, tipo: 'transferencia', destino: dicho.destino ?? { tipo: 'efectivo' } }
    : dicho;
  // Del ahorro solo se pasa a otra cuenta o se paga una tarjeta (`04 §3.1`); un gasto pregunta de cuál salió.
  const ahorros = m.tipo === 'transferencia' || m.tipo === 'pago_tarjeta' ? cuentasAhorro(ctx) : [];
  // Una cuenta de ahorro solo entra si se nombró.
  const resolver = (
    ref: RefCuenta | undefined,
    sentido: 'sale' | 'entra',
    entre: readonly CuentaResolutor[],
    puente: boolean,
  ): Resuelta => {
    const nombrada = ref?.alias === undefined ? [] : [normalizarAlias(ref.alias)];
    const suyas = ahorros.filter((c) => c.alias.some((a) => nombrada.includes(normalizarAlias(a))));
    return resolverRef(ref, sentido, suyas.length > 0 ? suyas : entre, puente);
  };
  const cuentas = sinAhorro;
  const base = { monto: m.monto, fecha: m.fecha, ...(m.descripcion ? { descripcion: m.descripcion } : {}) };
  const faltan: CuentaPorElegir[] = [];
  const cuenta = (campo: CuentaPorElegir['campo'], r: Resuelta): Record<string, string> => {
    if ('id' in r) return { [campo]: r.id };
    faltan.push({ campo, ...r.falta });
    return {};
  };
  // Lo que la persona enseñó al corregir (`06 §12`) gana sobre lo que dijo el intérprete.
  const categoria = (slug: string | undefined, naturaleza: 'gasto' | 'ingreso', porOmision: string) => {
    const aprendida = categoriaAprendida(ctx, null, m.descripcion, naturaleza);
    if (aprendida) return aprendida;
    if (!slug) return porOmision;
    try {
      idCategoriaDe(ctx, slug, naturaleza);
      return slug;
    } catch {
      return porOmision;
    }
  };
  const quien = m.contraparte === undefined ? null : nombrePropio(m.contraparte);
  // Préstamos entre personas (`04 §4`, casos 7a–7d).
  const conPersona = (): { nombre: string; campos: Record<string, string> } | null => {
    if (quien === null || m.contraparte === undefined) return null;
    const personas = buscarPersonas(ctx, m.contraparte);
    const [unica, otra] = personas;
    if (unica && otra) {
      faltan.push({
        campo: 'personaId',
        motivo: 'ambigua',
        alias: quien,
        candidatas: personas.map((p) => ({ id: p.cuentaId, nombre: p.nombre })),
      });
      return { nombre: quien, campos: {} };
    }
    return { nombre: unica?.nombre ?? quien, campos: unica ? { personaId: unica.cuentaId } : {} };
  };
  const nota = m.descripcion ? ` · ${m.descripcion}` : '';
  switch (m.tipo) {
    case 'prestamo_otorgado':
    case 'pago_prestamo':
    case 'prestamo_recibido':
    case 'cobro_prestamo': {
      const p = conPersona();
      if (!p) return null; // `registrarInterpretado` ya preguntó con quién
      const sale = m.tipo === 'prestamo_otorgado' || m.tipo === 'pago_prestamo';
      const nueva = !('personaId' in p.campos) && faltan.length === 0;
      return {
        entrada: {
          tipo: m.tipo,
          ...base,
          descripcion: `${DESCRIPCION_PRESTAMO[m.tipo](p.nombre)}${nota}`.slice(0, 200),
          ...p.campos,
          ...(sale
            ? cuenta('origenId', resolver(m.origen, 'sale', cuentas, true))
            : cuenta('destinoId', resolver(m.destino, 'entra', cuentas, true))),
        },
        faltan,
        persona: { nombre: p.nombre, nueva },
      };
    }
    case 'gasto':
      return {
        entrada: {
          tipo: 'gasto',
          ...base,
          ...(quien !== null ? { descripcion: `Para ${quien}${nota}`.slice(0, 200) } : {}),
          categoria: categoria(m.categoria, 'gasto', 'otros_gastos'),
          ...cuenta('origenId', resolver(m.origen, 'sale', cuentas, true)),
        },
        faltan,
      };
    case 'ingreso':
      return {
        entrada: {
          tipo: 'ingreso',
          ...base,
          ...(quien !== null && !m.descripcion ? { descripcion: `De ${quien}` } : {}),
          categoria: categoria(m.categoria, 'ingreso', 'otros_ingresos'),
          ...cuenta('destinoId', resolver(m.destino, 'entra', cuentas, true)),
        },
        faltan,
      };
    case 'retiro_efectivo':
      return {
        entrada: {
          tipo: 'retiro_efectivo',
          ...base,
          ...cuenta('origenId', resolver(m.origen, 'sale', cuentas, false)),
          ...cuenta('destinoId', resolver(m.destino ?? { tipo: 'efectivo' }, 'entra', cuentas, false)),
        },
        faltan,
      };
    case 'transferencia': {
      // La cuenta que ya se dijo no se ofrece del otro lado («pasé 500 a mi ahorro»: ¿de cuál salió?).
      const origen = resolver(m.origen, 'sale', cuentas, false);
      const destino = resolver(m.destino, 'entra', cuentas, false);
      const sinLaOtra = (r: Resuelta, otra: Resuelta): Resuelta =>
        'falta' in r && 'id' in otra
          ? { falta: { ...r.falta, candidatas: r.falta.candidatas.filter((c) => c.id !== otra.id) } }
          : r;
      return {
        entrada: {
          tipo: 'transferencia',
          ...base,
          ...cuenta('origenId', sinLaOtra(origen, destino)),
          ...cuenta('destinoId', sinLaOtra(destino, origen)),
        },
        faltan,
      };
    }
    case 'pago_tarjeta':
      return {
        entrada: {
          tipo: 'pago_tarjeta',
          ...base,
          ...cuenta('origenId', resolver(m.origen, 'sale', cuentas, true)),
          ...cuenta('destinoId', resolver(m.destino, 'entra', cuentas, false)),
        },
        faltan,
      };
    default:
      return null;
  }
}

function resumir(
  ctx: Contexto,
  r: {
    transaccionId: string;
    cobertura: CoberturaAutomatica | null;
    preguntaLiquidar: PreguntaLiquidar | null;
    apartado?: readonly AplicacionRegla[];
  },
  e: EntradaMovimiento,
): ResumenMovimiento {
  const cuentaId = 'origenId' in e ? e.origenId : e.destinoId;
  return {
    transaccionId: r.transaccionId,
    cobertura: r.cobertura,
    preguntaLiquidar: r.preguntaLiquidar,
    tipo: e.tipo,
    descripcion: e.descripcion ?? null,
    monto: e.monto,
    categoria:
      'categoria' in e
        ? cuentaPorId(ctx, idCategoriaDe(ctx, e.categoria, e.tipo === 'gasto' ? 'gasto' : 'ingreso')).nombre
        : null,
    cuenta: cuentaPorId(ctx, cuentaId).nombre,
    porAsignar: cuentaId === CUENTAS_SISTEMA.porAsignar || cuentaId === CUENTAS_SISTEMA.porAsignarEntradas,
    avisoDeducible: esSaludEnEfectivo(ctx, e),
    ...(r.apartado && r.apartado.length > 0 ? { apartado: r.apartado } : {}),
  };
}

/** Datos de la frase que se está interpretando. */
interface Frase {
  readonly texto: string;
  readonly origen: OrigenDictado;
  /** Fecha en que se dijo: la de hoy, o la guardada si viene de "por interpretar". */
  readonly fecha: PlainDate;
  /** Id en "por interpretar": hace idempotente el registro al procesar la cola. */
  readonly fraseId?: string;
  /** La leyó la lectura tolerante (`06 §9.16`): siempre se confirma antes de guardar. */
  readonly platicada?: boolean;
  /** El turno anterior de la conversación (`06 §15`): solo desde el asistente, nunca en la cola. */
  readonly anterior?: TurnoAnterior;
}

/** Lo que no estaba anotado de la deuda que salda este movimiento (0 si no salda ninguna o si alcanza). */
export function faltaAnotar(
  ctx: Contexto,
  e: { readonly tipo: string; readonly monto: Centavos; readonly personaId?: string },
): Centavos {
  const saldo = e.personaId === undefined ? 0 : ctx.libro.saldo(e.personaId);
  return deudaSinAnotar(e.tipo, saldo, e.monto);
}

/**
 * La nube no contestó: lo que el teléfono entienda de la frase completa (`06 §9.16`), siempre en una tarjeta para
 * confirmar. `null` si no hay una lectura clara (la frase se guarda, como siempre).
 */
function leerPlaticada(
  ctx: Contexto,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): { resultado: ResultadoTexto; interpretacion: Interpretacion } | null {
  const contexto = contextoInterprete(ctx, cuentas, frase.fecha);
  const i = lecturaTolerante(sinTropiezos(frase.texto) ?? frase.texto, contexto);
  if (i?.intencion !== 'registrar') return null;
  // `aproximado` obliga a confirmar también en las tandas y las compras a meses.
  const movimientos = i.movimientos.map((m) => ({ ...m, aproximado: true as const }));
  const r = registrarInterpretado(ctx, movimientos, cuentas, { ...frase, platicada: true });
  return AUTOMATICOS.has(r.resultado) || r.resultado === 'no_entendi'
    ? null
    : { resultado: r, interpretacion: i };
}

const ESPECIAL = (m: Movimiento): boolean =>
  m.tipo === 'cuenta_dividida' ||
  m.division !== undefined ||
  m.tipo === 'aportacion_tanda' ||
  m.tipo === 'cobro_tanda' ||
  m.tipo === 'compra_msi' ||
  (m.tipo === 'gasto' && m.msi !== undefined);

const PRESTAMOS: Readonly<Partial<Record<Movimiento['tipo'], string>>> = {
  prestamo_otorgado: '¿A quién le prestaste?',
  cobro_prestamo: '¿Quién te pagó?',
  prestamo_recibido: '¿Quién te prestó?',
  pago_prestamo: '¿A quién le pagaste?',
};

const conDetalle = (m: Movimiento, detalle: string): string =>
  (m.descripcion ? `${m.descripcion} · ${detalle}` : detalle).slice(0, 120);

/**
 * Lleva lo entendido a lo que la app sí guarda (`06 §9.18`), sin perder nada de lo dicho: lo del negocio se anota como
 * tuyo y lo dice en la descripción (se confirma siempre), y un dato que no cabe pasa a la descripción.
 */
function acomodar(m: Movimiento): Movimiento {
  let r: Movimiento = m;
  if (
    m.tipo === 'retiro_dueno' ||
    m.tipo === 'aportacion_dueno' ||
    (m.espacio ?? 'personal') !== 'personal'
  ) {
    const { espacio: _espacio, categoria, ...resto } = m;
    void _espacio;
    const tipo = m.tipo === 'retiro_dueno' ? 'ingreso' : m.tipo === 'aportacion_dueno' ? 'gasto' : m.tipo;
    r = {
      ...resto,
      ...(categoria && m.tipo === tipo ? { categoria } : {}),
      tipo,
      descripcion: conDetalle(m, m.tipo === 'aportacion_dueno' ? 'para el negocio' : 'del negocio'),
      aproximado: true,
    };
  }
  if (r.msi && r.msi.meses < 2) {
    const { msi: _msi, ...resto } = r;
    void _msi;
    r = { ...resto, tipo: r.tipo === 'compra_msi' ? 'gasto' : r.tipo };
  }
  if (r.division && r.msi) {
    const { msi, ...resto } = r;
    r = { ...resto, tipo: 'cuenta_dividida', descripcion: conDetalle(r, `a ${msi.meses} meses`) };
  }
  if (ESPECIAL(r) && r.contraparte !== undefined) {
    const { contraparte, ...resto } = r;
    r = { ...resto, descripcion: conDetalle(r, nombrePropio(contraparte)) };
  }
  return r;
}

function registrarInterpretado(
  ctx: Contexto,
  dichos: readonly Movimiento[],
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  const movimientos = dichos.map(acomodar);
  const especiales = movimientos.filter(ESPECIAL);
  if (especiales.length > 0 && movimientos.length > 1) {
    // Varias cosas que se guardan distinto: cada una con su tarjeta. Ninguna se guarda sola (todas `aproximado`), así
    // nada queda a medias si la persona solo confirma una.
    const sueltos = movimientos.filter((m) => !ESPECIAL(m));
    const grupos = [...(sueltos.length > 0 ? [sueltos] : []), ...especiales.map((m) => [m])];
    return {
      resultado: 'varios',
      resultados: grupos.map((g) =>
        registrarInterpretado(
          ctx,
          g.map((m) => ({ ...m, aproximado: true })),
          cuentas,
          { ...frase, platicada: true },
        ),
      ),
    };
  }
  const aclarar = (pregunta: string, opciones: readonly string[]): ResultadoTexto => ({
    resultado: 'aclarar',
    motivo: 'no_entendi',
    pregunta,
    opciones,
    texto: frase.texto,
  });
  const [especial] = especiales;
  if (especial) {
    if (especial.tipo === 'cuenta_dividida' || especial.division !== undefined)
      return proponerCuentaDividida(ctx, especial, cuentas);
    if (especial.tipo === 'aportacion_tanda' || especial.tipo === 'cobro_tanda')
      return registrarTandaInterpretada(ctx, especial, especial.tipo, cuentas, frase);
    if (!especial.msi) return aclarar('¿A cuántos meses?', ['3 meses', '6 meses', '12 meses', '18 meses']);
    return registrarMsiInterpretado(ctx, especial, especial.msi.meses, cuentas, frase);
  }
  const sinPersona = movimientos.find((m) => PRESTAMOS[m.tipo] !== undefined && !m.contraparte);
  if (sinPersona) {
    return aclarar(
      PRESTAMOS[sinPersona.tipo] ?? '¿Con quién fue?',
      listarPersonas(ctx)
        .slice(0, 4)
        .map((p) => p.nombre),
    );
  }
  const propuestas: PropuestaMovimiento[] = [];
  for (const m of movimientos) {
    const p = aPropuesta(ctx, m, cuentas);
    if (!p) return { resultado: 'no_entendi' };
    propuestas.push(p);
  }
  // Política de confirmación (`06 §7`).
  if (propuestas.some((p) => p.faltan.length > 0)) {
    const soloAproximado = propuestas.every((p) => p.faltan.every((f) => f.motivo === 'aproximado'));
    return { resultado: 'confirmar', motivo: soloAproximado ? 'aproximado' : 'cuenta', propuestas };
  }
  if (frase.platicada) return { resultado: 'confirmar', motivo: 'platicado', propuestas };
  if (movimientos.some((m) => m.aproximado))
    return { resultado: 'confirmar', motivo: 'aproximado', propuestas };
  // Una persona nueva, o una deuda que no estaba anotada: se dice antes de escribirlo.
  if (propuestas.some((p) => p.persona?.nueva || faltaAnotar(ctx, p.entrada) > 0))
    return { resultado: 'confirmar', motivo: 'persona', propuestas };
  if (movimientos.some((m) => m.tipo === 'gasto' && m.categoria === 'impuestos')) {
    return { resultado: 'confirmar', motivo: 'impuestos', propuestas };
  }
  const total = movimientos.reduce((s, m) => s + m.monto, 0);
  if (total > TOPE_OPTIMISTA) return { resultado: 'confirmar', motivo: 'monto_alto', propuestas };
  return confirmarRegistro(
    ctx,
    propuestas.map((p) => p.entrada as EntradaMovimiento),
    frase.origen,
    frase.fraseId ? { claveBase: `frase:${frase.fraseId}` } : {},
  );
}

function proponerCuentaDividida(
  ctx: Contexto,
  m: Movimiento,
  cuentas: readonly CuentaResolutor[],
): ResultadoTexto {
  const r = resolverRef(m.origen, 'sale', cuentas, true);
  const aprendida = categoriaAprendida(ctx, null, m.descripcion, 'gasto');
  let categoria = aprendida ?? m.categoria ?? 'otros_gastos';
  try {
    idCategoriaDe(ctx, categoria, 'gasto');
  } catch {
    categoria = 'otros_gastos';
  }
  const { personaIds, sinResolver } = resolverParticipantes(ctx, m.division?.participantes ?? []);
  return {
    resultado: 'confirmar_division',
    propuesta: {
      total: m.monto,
      partes: m.division?.partes ?? null,
      categoria,
      fecha: m.fecha,
      descripcion: m.descripcion ?? null,
      origenId: 'id' in r ? r.id : null,
      faltaOrigen: 'id' in r ? null : r.falta,
      personaIds,
      sinResolver,
    },
  };
}

/**
 * Gasto compartido dictado (`02 §27`): con un solo grupo abierto (o el que coincide con el nombre dicho) ya va
 * elegido; con varios, la tarjeta pregunta con quién; sin ninguno, primero hay que vincularse. Nada se escribe hasta
 * "Guardar".
 */
function proponerGastoCompartido(ctx: Contexto, g: GastoCompartido): ResultadoTexto {
  const grupos = gruposAbiertosConNombre(ctx);
  if (grupos.length === 0) return { resultado: 'sin_pareja' };
  const dicho = g.grupo === undefined ? '' : normalizarAlias(g.grupo);
  const [unico, otro] = dicho === '' ? grupos : grupos.filter((x) => normalizarAlias(x.nombre) === dicho);
  const aprendida = categoriaAprendida(ctx, null, g.descripcion, 'gasto');
  let categoria = aprendida ?? g.categoria ?? 'otros_gastos';
  try {
    idCategoriaDe(ctx, categoria, 'gasto');
  } catch {
    categoria = 'otros_gastos';
  }
  const descripcion = g.descripcion?.trim() ?? '';
  return {
    resultado: 'confirmar_compartido',
    propuesta: {
      total: g.monto,
      descripcion: descripcion === '' ? null : descripcion.charAt(0).toUpperCase() + descripcion.slice(1),
      categoria,
      fecha: g.fecha,
      pagueYo: g.pagador === undefined ? null : g.pagador === 'yo',
      miParteBp: (g.mi_parte ?? 50) * 100,
      grupoId: unico && !otro ? unico.id : null,
      grupos,
    },
  };
}

/**
 * "Guardar" de la confirmación de una cuenta dividida dictada (o del formulario): tu parte a gasto y cada amigo
 * en "Te deben" (CA-M8-01). Devuelve el token de Deshacer. El alias de una cuenta que no se reconoció se aprende.
 */
export function confirmarCuentaDividida(
  ctx: Contexto,
  entrada: EntradaCuentaDividida,
  origen: OrigenDictado | 'manual',
  opciones: { claveIdempotencia?: string; aprender?: { alias: string } } = {},
): Extract<ResultadoTexto, { resultado: 'registrado_division' }> {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const registro = registrarCuentaDividida(ctx, entrada, {
      origen,
      ...(opciones.claveIdempotencia ? { claveIdempotencia: opciones.claveIdempotencia } : {}),
    });
    if (opciones.aprender) aprenderAlias(ctx, opciones.aprender.alias, entrada.origenId);
    return {
      resultado: 'registrado_division',
      registro,
      total: entrada.total,
      descripcion: entrada.descripcion?.trim() || null,
      deshacer: registro.deshacer,
    };
  });
}

function motivoConfirmarTanda(
  m: Movimiento,
  tandas: number,
): Extract<ResultadoTexto, { resultado: 'confirmar_tanda' }>['motivo'] {
  if (m.monto > TOPE_OPTIMISTA) return 'monto_alto';
  if (m.aproximado) return 'aproximado';
  if (tandas > 1) return 'tanda';
  return 'cuenta';
}

/**
 * Aportación o cobro de tanda dictados (`06 §3`, TK02): con una sola tanda activa, cuenta resuelta y sin
 * confirmación pendiente (`06 §7`) se registra directo; si no, tarjeta `confirmar_tanda` (o cómo agregarla, sin tandas).
 */
function registrarTandaInterpretada(
  ctx: Contexto,
  m: Movimiento,
  tipo: 'aportacion_tanda' | 'cobro_tanda',
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  const esCobro = tipo === 'cobro_tanda';
  const tandas = listarTandas(ctx).map((t) => ({ id: t.id, nombre: t.nombre }));
  const tandaId = tandas.length === 1 ? (tandas[0]?.id ?? null) : null;
  const r = resolverRef(esCobro ? m.destino : m.origen, esCobro ? 'entra' : 'sale', cuentas, true);
  const cuentaId = 'id' in r ? r.id : null;
  const faltaCuenta = 'falta' in r ? r.falta : null;
  const necesitaConfirmar =
    m.aproximado || m.monto > TOPE_OPTIMISTA || tandas.length !== 1 || faltaCuenta !== null;

  if (necesitaConfirmar) {
    if (tandas.length === 0) return { resultado: 'no_soportado', motivo: 'sin_tanda' };
    return {
      resultado: 'confirmar_tanda',
      motivo: motivoConfirmarTanda(m, tandas.length),
      propuesta: {
        tipo,
        monto: m.monto,
        fecha: m.fecha,
        tandaId,
        tandas,
        cuentaId,
        faltaCuenta,
        ...(frase.fraseId ? { claveIdempotencia: `frase:${frase.fraseId}:0` } : {}),
      },
    };
  }

  if (!tandaId || !cuentaId) return { resultado: 'no_soportado', motivo: 'sin_tanda' };
  const comunes = {
    tandaId,
    cuentaId,
    monto: m.monto,
    origen: frase.origen,
    ...(frase.fraseId ? { claveIdempotencia: `frase:${frase.fraseId}:0` } : {}),
  };
  const movimiento = esCobro
    ? cobrarTanda(ctx, { ...comunes, fecha: m.fecha })
    : aportarTanda(ctx, { ...comunes, fechaPago: m.fecha });
  return { resultado: 'registrado_tanda', tipo, movimiento };
}

/**
 * "Guardar" de la confirmación de aportación o cobro de tanda dictado (TK02). Devuelve el token de Deshacer.
 */
export function confirmarTanda(
  ctx: Contexto,
  entrada: {
    readonly tandaId: string;
    readonly cuentaId: string;
    readonly monto: Centavos;
    readonly tipo: 'aportacion_tanda' | 'cobro_tanda';
    readonly fecha: PlainDate;
    readonly claveIdempotencia?: string;
  },
  origen: OrigenDictado,
  opciones: { aprender?: { alias: string } } = {},
): Extract<ResultadoTexto, { resultado: 'registrado_tanda' }> {
  exigirConsentimiento(ctx);
  const esCobro = entrada.tipo === 'cobro_tanda';
  const comunes = {
    tandaId: entrada.tandaId,
    cuentaId: entrada.cuentaId,
    monto: entrada.monto,
    origen,
    ...(entrada.claveIdempotencia ? { claveIdempotencia: entrada.claveIdempotencia } : {}),
  };
  const movimiento = esCobro
    ? cobrarTanda(ctx, { ...comunes, fecha: entrada.fecha })
    : aportarTanda(ctx, { ...comunes, fechaPago: entrada.fecha });
  if (opciones.aprender) aprenderAlias(ctx, opciones.aprender.alias, entrada.cuentaId);
  return { resultado: 'registrado_tanda', tipo: entrada.tipo, movimiento };
}

function registrarMsiInterpretado(
  ctx: Contexto,
  m: Movimiento,
  meses: number,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  const credito = cuentas.filter((c) => c.tipo === 'credito');
  const r = resolverRef(m.origen ?? { tipo: 'credito' }, 'sale', credito, false);
  const aprendida = categoriaAprendida(ctx, null, m.descripcion, 'gasto');
  let categoria = aprendida ?? m.categoria ?? 'otros_gastos';
  try {
    idCategoriaDe(ctx, categoria, 'gasto');
  } catch {
    categoria = 'otros_gastos';
  }
  const entrada = {
    monto: m.monto,
    meses,
    fecha: m.fecha,
    categoria,
    ...(m.descripcion ? { descripcion: m.descripcion } : {}),
  };
  const conTarjeta = 'id' in r ? { ...entrada, tarjetaId: r.id } : entrada;
  if (!('id' in r)) {
    return {
      resultado: 'confirmar_msi',
      motivo: r.falta.motivo === 'aproximado' ? 'aproximado' : 'cuenta',
      propuesta: { entrada: conTarjeta, faltaTarjeta: r.falta },
    };
  }
  if (m.aproximado)
    return {
      resultado: 'confirmar_msi',
      motivo: 'aproximado',
      propuesta: { entrada: conTarjeta, faltaTarjeta: null },
    };
  if (m.monto > TOPE_OPTIMISTA) {
    return {
      resultado: 'confirmar_msi',
      motivo: 'monto_alto',
      propuesta: { entrada: conTarjeta, faltaTarjeta: null },
    };
  }
  return confirmarCompraMsi(
    ctx,
    { ...entrada, tarjetaId: r.id },
    frase.origen,
    frase.fraseId ? { claveIdempotencia: `frase:${frase.fraseId}:0` } : {},
  );
}

/**
 * "Guardar" de la confirmación de una compra a meses (o el registro optimista): gasto completo en su categoría,
 * plan y calendario (CA-M4-06). Devuelve el token de Deshacer.
 */
export function confirmarCompraMsi(
  ctx: Contexto,
  entrada: EntradaCompraMsi,
  origen: OrigenDictado | 'manual',
  opciones: { claveIdempotencia?: string; aprender?: { alias: string } } = {},
): Extract<ResultadoTexto, { resultado: 'registrado_msi' }> {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const compra = registrarCompraMsi(ctx, entrada, {
      origen,
      ...(opciones.claveIdempotencia ? { claveIdempotencia: opciones.claveIdempotencia } : {}),
    });
    if (opciones.aprender) aprenderAlias(ctx, opciones.aprender.alias, compra.tarjetaId);
    return { resultado: 'registrado_msi', compra, deshacer: compra.deshacer };
  });
}

function corregirInterpretado(
  ctx: Contexto,
  i: Extract<Interpretacion, { intencion: 'corregir' }>,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  const { msi, origen, ...resto } = i.cambios;
  const cambios: { -readonly [K in keyof CambiosResueltos]: CambiosResueltos[K] } = { ...resto };
  let faltaCuenta: CuentaPorElegir | undefined;
  if (origen) {
    const r = resolverRef(origen, 'sale', cuentas, false);
    if ('id' in r) {
      cambios.origenId = r.id;
      cambios.aliasDicho = origen.alias ?? null;
    } else {
      faltaCuenta = { campo: 'origenId', ...r.falta };
    }
  }
  const soloMeses = msi !== undefined && Object.keys(i.cambios).length === 1;
  const accion: AccionElegir = soloMeses ? 'pasar_a_meses' : 'corregir';
  const candidatos = buscarMovimientos(ctx, i.objetivo, frase.fecha);
  if (candidatos.length === 0) return { resultado: 'no_encontrado', accion };
  const [unico] = candidatos;
  if (unico && aplicaDirecto(ctx, candidatos) && !faltaCuenta) {
    return aplicarEleccion(
      ctx,
      { accion, transaccionId: unico.id, cambios, ...(msi ? { meses: msi.meses } : {}) },
      frase.origen,
      frase.fraseId,
    );
  }
  return {
    resultado: 'elegir',
    accion,
    candidatos,
    cambios,
    ...(msi ? { meses: msi.meses } : {}),
    ...(faltaCuenta ? { faltaCuenta } : {}),
  };
}

/** Lo que eligió la persona en la tarjeta de "elegir" (o lo que la política aplicó directo). */
export interface Eleccion {
  readonly accion: AccionElegir;
  readonly transaccionId: string;
  readonly cambios?: CambiosResueltos;
  readonly meses?: number;
}

/**
 * Aplica una corrección, anulación o "pasar a meses" sobre el movimiento elegido. Devuelve el resultado con su
 * token de "Deshacer".
 */
export function aplicarEleccion(
  ctx: Contexto,
  e: Eleccion,
  origen: OrigenDictado,
  fraseId?: string,
): ResultadoTexto {
  exigirConsentimiento(ctx);
  try {
    switch (e.accion) {
      case 'anular': {
        const r = anularPorVoz(ctx, e.transaccionId);
        return { resultado: 'anulado', ...r };
      }
      case 'pasar_a_meses': {
        const r = pasarAMeses(ctx, e.transaccionId, e.meses ?? 0, { origen });
        return {
          resultado: 'pasar_a_meses',
          movimiento: resumenTransaccion(ctx, r.transaccionId),
          meses: r.meses,
          planId: r.planId,
          deshacer: r.deshacer,
        };
      }
      case 'corregir': {
        const { ...cambios } = e.cambios ?? {};
        if (Object.keys(cambios).filter((k) => k !== 'aliasDicho').length === 0) {
          if (e.meses) return aplicarEleccion(ctx, { ...e, accion: 'pasar_a_meses' }, origen, fraseId);
          return { resultado: 'no_soportado', motivo: 'correccion' };
        }
        // Todo o nada: si «a 12 meses» no se puede (el cargo no es de tarjeta), el monto tampoco cambia. Antes
        // decía que no se pudo y dejaba el monto nuevo guardado, sin «Deshacer».
        return enTransaccion(ctx, (): ResultadoTexto => {
          const r = aplicarCorreccion(ctx, e.transaccionId, cambios, {
            origen,
            ...(fraseId ? { claveIdempotencia: `corr:frase:${fraseId}` } : {}),
          });
          if (e.meses) {
            const m = pasarAMeses(ctx, r.despues.transaccionId, e.meses, { origen });
            // Deshacer vuelve al cargo de antes de la corrección.
            return {
              resultado: 'corregido',
              antes: r.antes,
              despues: resumenTransaccion(ctx, m.transaccionId),
              deshacer: `m:${m.transaccionId}:${e.transaccionId}`,
            };
          }
          return { resultado: 'corregido', ...r };
        });
      }
    }
  } catch (error) {
    if (error instanceof ErrorDominio) {
      if (error.codigo === 'meses_sin_tarjeta')
        return { resultado: 'no_soportado', motivo: 'meses_sin_tarjeta' };
      if (error.codigo === 'meses_invalidos') return { resultado: 'no_soportado', motivo: 'correccion' };
      if (error.codigo === 'correccion_no_soportada' || error.codigo === 'patron_invalido') {
        return { resultado: 'no_soportado', motivo: 'correccion' };
      }
      if (error.codigo === 'movimiento_compartido') {
        return { resultado: 'no_soportado', motivo: 'movimiento_compartido' };
      }
    }
    throw error;
  }
}

/** "la renta" → "Renta": el concepto dictado sin artículo, como lo escribe el formulario de pagos fijos. */
function conceptoLimpio(concepto: string | undefined): string | undefined {
  const sinArticulo = concepto?.trim().replace(/^(el|la|los|las|mi|mis)\s+/i, '') ?? '';
  return sinArticulo === '' ? undefined : sinArticulo.charAt(0).toUpperCase() + sinArticulo.slice(1);
}

/** Concepto del ingreso, igual que O3: quincena, semana o sueldo. */
function conceptoIngreso(regla: Regla): string {
  if (regla.tipo === 'quincenal_15_ultimo' || regla.tipo === 'quincenal_dias') return 'quincena';
  return regla.tipo === 'semanal' ? 'semana' : 'sueldo';
}

/** Un ajuste que leyó el teléfono fuera del nivel 0 (`servicios/declarar-voz`), con la misma vigilancia. */
export function aplicarAjusteDicho(
  ctx: Contexto,
  ajuste: Ajuste,
  texto: string,
  origen: OrigenDictado,
): ResultadoTexto {
  return aplicarInterpretacion(ctx, { intencion: 'configurar', ajuste }, cuentasResolutor(ctx), {
    texto,
    origen,
    fecha: ctx.reloj.hoy(),
  });
}

/** Cuentas a las que se les puede escribir el saldo por voz: débito, billeteras y ahorro (sin crédito ni efectivo). */
const cuentasConSaldo = (ctx: Contexto, cuentas: readonly CuentaResolutor[]) => [
  ...cuentas.filter((c) => c.tipo === 'debito' || c.tipo === 'billetera'),
  ...cuentasAhorro(ctx),
];

/**
 * `configurar` (nivel 0 o nube). Ciclo de tarjeta y compromisos se aplican con "Deshacer", como antes; la tanda
 * abre su formulario; colchón, ingreso y saldo de cuenta (K02–K04) devuelven una propuesta que se guarda solo con
 * "Guardar" (`confirmarAjuste`).
 */
function aplicarAjuste(
  ctx: Contexto,
  a: Ajuste,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  if (esAjustePlan(a)) {
    return aplicarPlan(ctx, a, { texto: frase.texto, origen: frase.origen });
  }
  const noSoportado = { resultado: 'no_soportado', motivo: 'ajuste' } as const;
  switch (a.tipo) {
    case 'tarjeta_ciclo': {
      const r = configurarCicloPorVoz(ctx, a);
      return r.resultado === 'tarjeta_configurada' ? { ...r, deshacer: r.editada.deshacer } : r;
    }
    case 'tanda': {
      const propuesta = proponerTandaPorVoz(ctx, a, frase.fecha);
      if (propuesta) return { resultado: 'tanda_por_crear', propuesta };
      // No cuadra (el turno pasa de los participantes): el flujo vuelve a preguntar con lo que sí se dijo.
      return {
        resultado: 'tanda_dicha',
        lectura: {
          paso: 'tanda',
          aportacion: { monto: a.aportacion, aproximado: false },
          participantes: a.participantes,
        },
      };
    }
    case 'compromiso': {
      const { espacio, ...personal } = a;
      const delNegocio = (espacio ?? 'personal') !== 'personal';
      const concepto = conceptoLimpio(a.concepto);
      const nombre = delNegocio ? `${concepto ?? 'Pago fijo'} (negocio)` : concepto;
      try {
        return {
          resultado: 'configurado',
          compromiso: configurarCompromiso(
            ctx,
            nombre ? { ...personal, concepto: nombre } : personal,
            frase.fecha,
          ),
        };
      } catch (error) {
        if (error instanceof ErrorDominio && error.codigo === 'espacio_no_disponible') return noSoportado;
        throw error;
      }
    }
    case 'colchon': {
      // Reversible con Deshacer, como el ciclo de tarjeta y los compromisos; ingreso y saldo sí se confirman.
      const g = confirmarAjuste(
        ctx,
        { tipo: 'colchon', monto: a.monto, actual: obtenerColchon(ctx) },
        frase.origen,
      );
      if (g.tipo !== 'colchon') return noSoportado;
      return {
        resultado: 'colchon_configurado',
        monto: g.monto,
        anterior: g.anterior,
        deshacer: `k:${g.anterior}`,
      };
    }
    case 'ingreso_recurrente': {
      const falta = (pregunta: string, opciones: readonly string[]): ResultadoTexto => ({
        resultado: 'aclarar',
        motivo: 'no_entendi',
        pregunta,
        opciones,
        texto: frase.texto,
      });
      if (a.monto === undefined) return falta('¿Cuánto te pagan?', []);
      // Un ingreso anual no es el que marca tus quincenas: se pregunta cada cuándo te pagan.
      if (a.regla === undefined || a.regla.tipo === 'anual')
        return falta('¿Cada cuándo te pagan?', ['cada quincena', 'cada viernes', 'cada mes el 1']);
      let regla: Regla;
      try {
        regla = validarRegla(a.regla);
      } catch (error) {
        if (error instanceof ErrorDominio) return noSoportado;
        throw error;
      }
      const anterior = ingresoPrincipal(ctx);
      return {
        resultado: 'confirmar_ajuste',
        propuesta: {
          tipo: 'ingreso',
          concepto: conceptoIngreso(regla),
          monto: a.monto,
          regla,
          proximoPago: proximoPago(regla, frase.fecha),
          anterior: anterior ? { concepto: anterior.concepto, monto: anterior.monto } : null,
        },
      };
    }
    case 'saldo_cuenta': {
      const candidatas = cuentasConSaldo(ctx, cuentas);
      const r = resolverRef(
        { tipo: 'debito', ...(a.alias !== undefined ? { alias: a.alias } : {}) },
        'entra',
        candidatas,
        false,
      );
      // «Tengo 5,000 en Banorte» y no hay ninguna cuenta Banorte: se ofrece agregarla.
      if ('falta' in r && r.falta.motivo === 'no_encontrada') {
        const nueva = proponerCuentasNuevas(ctx, frase.texto);
        if (nueva) return nueva;
      }
      const cuentaId = 'id' in r ? r.id : null;
      return {
        resultado: 'confirmar_ajuste',
        propuesta: {
          tipo: 'saldo_cuenta',
          monto: a.monto,
          cuentaId,
          saldoActual: cuentaId === null ? null : ctx.libro.saldo(cuentaId),
          faltaCuenta: 'id' in r ? null : r.falta,
        },
      };
    }
  }
}

/**
 * "Guardar" de una `PropuestaAjuste` (K02–K04). En el saldo de una cuenta, `cuentaId` es la que eligió la persona
 * si faltaba; la diferencia se registra como una `conciliacion` (`04 §4` caso 22) y lo anterior queda intacto.
 */
export function confirmarAjuste(
  ctx: Contexto,
  propuesta: PropuestaAjuste,
  origen: OrigenDictado,
  opciones: { cuentaId?: string } = {},
): AjusteGuardado {
  exigirConsentimiento(ctx);
  switch (propuesta.tipo) {
    case 'colchon': {
      const anterior = obtenerColchon(ctx);
      fijarColchon(ctx, propuesta.monto);
      return { tipo: 'colchon', monto: propuesta.monto, anterior };
    }
    case 'ingreso':
      return {
        tipo: 'ingreso',
        programadoId: configurarIngreso(ctx, {
          concepto: propuesta.concepto,
          monto: propuesta.monto,
          regla: propuesta.regla,
        }),
      };
    case 'saldo_cuenta': {
      const cuentaId = opciones.cuentaId ?? propuesta.cuentaId;
      const saldoReal = propuesta.monto;
      if (!Number.isSafeInteger(saldoReal) || saldoReal < 0) {
        throw new ErrorDominio('monto_invalido', 'revisa el saldo');
      }
      if (cuentaId === null || !cuentasConSaldo(ctx, cuentasResolutor(ctx)).some((c) => c.id === cuentaId)) {
        throw new ErrorDominio('cuenta_invalida', 'elige una cuenta de débito o billetera');
      }
      return enTransaccion(ctx, () => {
        const saldoLibro = ctx.libro.saldo(cuentaId);
        if (saldoLibro === saldoReal) {
          return { tipo: 'saldo_cuenta', cuentaId, saldo: saldoReal, transaccionId: null };
        }
        const m = construirConciliacion({
          cuenta: cuentaId,
          capital: CUENTAS_SISTEMA.ajusteConciliacion,
          saldoLibro,
          saldoReal,
        });
        const { transaccion } = ctx.libro.registrar({
          tipo: m.tipo,
          fecha: ctx.reloj.hoy(),
          origen,
          claveIdempotencia: `conciliacion:${ctx.generarId()}`,
          asientos: m.asientos,
        });
        return { tipo: 'saldo_cuenta', cuentaId, saldo: saldoReal, transaccionId: transaccion.id };
      });
    }
  }
}

/**
 * Aplica una `Interpretacion` ya validada (nivel 0 o nube): resolutor → política de confirmación (`06 §7`) →
 * servicios. Síncrono: todo ocurre en la base local.
 */
function aplicarInterpretacion(
  ctx: Contexto,
  i: Interpretacion,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  const aplicar = () => vigilar(ctx, i, resolverInterpretacion(ctx, i, cuentas, frase), frase.origen);
  return politicaDe(i).riesgo === 'lectura' ? aplicar() : enTransaccion(ctx, aplicar);
}

function resolverInterpretacion(
  ctx: Contexto,
  i: Interpretacion,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
): ResultadoTexto {
  switch (i.intencion) {
    case 'registrar':
      return registrarInterpretado(ctx, i.movimientos, cuentas, frase);
    case 'corregir':
      return corregirInterpretado(ctx, i, cuentas, frase);
    case 'anular': {
      const candidatos = buscarMovimientos(ctx, i.objetivo, frase.fecha);
      const [unico] = candidatos;
      if (!unico) return { resultado: 'no_encontrado', accion: 'anular' };
      if (aplicaDirecto(ctx, candidatos)) {
        return aplicarEleccion(ctx, { accion: 'anular', transaccionId: unico.id }, frase.origen);
      }
      return { resultado: 'elegir', accion: 'anular', candidatos };
    }
    case 'revisar_duplicados': {
      const grupos = buscarDuplicados(ctx, i.filtro, frase.fecha);
      return grupos.length > 0
        ? { resultado: 'duplicados', grupos }
        : { resultado: 'no_encontrado', accion: 'duplicados' };
    }
    case 'configurar':
      return aplicarAjuste(ctx, i.ajuste, cuentas, frase);
    case 'consultar':
      // El modo explicar necesita red y varias vueltas: la pantalla lo resuelve con `explicar` (que revisa Plus).
      if (i.consulta.tipo === 'explicar') {
        return { resultado: 'explicar', pregunta: i.consulta.pregunta ?? frase.texto };
      }
      if (!tienePlantilla(i.consulta.tipo)) return { resultado: 'no_soportado', motivo: 'consulta' };
      // "Hoy puedes", cuándo llega el ingreso y su desglose son de Gratis; las demás consultas, de Plus (`01 §11`).
      if (!CONSULTAS_GRATIS.has(i.consulta.tipo) && !funcionesPlan(ctx).consultas)
        return { resultado: 'consulta', respuesta: respuestaSoloPlus(i.consulta.tipo) };
      return { resultado: 'consulta', respuesta: responderConsulta(ctx, i.consulta) };
    case 'aclarar':
      return {
        resultado: 'aclarar',
        motivo: i.motivo,
        pregunta: i.pregunta,
        opciones: i.opciones ?? [],
        texto: frase.texto,
      };
    case 'fuera_de_alcance':
      return { resultado: 'fuera_de_alcance', motivo: i.motivo ?? null };
    case 'gasto_compartido':
      return proponerGastoCompartido(ctx, i.gasto);
    case 'arqueo':
      return { resultado: 'arqueo', efectivoReal: i.efectivo_real };
    case 'simular': {
      const { precio, descripcion, meses, fecha } = i.compra;
      return {
        resultado: 'me_alcanza',
        consulta: {
          precio,
          ...(descripcion !== undefined ? { descripcion } : {}),
          ...(meses !== undefined ? { meses } : {}),
          ...(fecha !== undefined ? { fecha } : {}),
        },
      };
    }
  }
}

/**
 * Nivel 0: lo que el teléfono entiende sin la nube, aplicado igual que si lo hubiera dicho la nube
 * (`aplicarInterpretacion`): registros, correcciones, consultas (con la misma puerta de Plus), simulaciones, ajustes
 * y lo que se contesta sin registrar (aclarar, fuera de alcance, «¿por qué…?»). `null` si hay que preguntarle a la
 * nube. Con el turno anterior en el contexto entiende seguimientos («¿y ayer?», «no, en efectivo», `06 §15`).
 */
function nivelCero(
  ctx: Contexto,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
  alInterpretar?: (i: Interpretacion) => void,
): ResultadoTexto | null {
  const contexto = contextoInterprete(ctx, cuentas, frase.fecha);
  const i = interpretarReglas(
    frase.texto,
    frase.anterior ? { ...contexto, anterior: frase.anterior } : contexto,
  );
  if (!i) return null;
  // Cambiar lo ya registrado respeta el orden de lo dicho: con frases esperando internet, la corrección o la
  // anulación espera su turno en la cola (podría tocar un movimiento que todavía no se registra).
  if (CAMBIAN_LO_REGISTRADO.has(i.intencion) && contarEsperandoConexion(ctx) > 0) return null;
  // Las consultas que todavía no tienen plantilla (las del negocio) siguen a la nube, como antes.
  if (i.intencion === 'consultar' && i.consulta.tipo !== 'explicar' && !tienePlantilla(i.consulta.tipo))
    return null;
  const r = aplicarInterpretacion(ctx, i, cuentas, frase);
  alInterpretar?.(i);
  return r;
}

/**
 * Solo el nivel 0, síncrono (sin esperar a la red): lo que el teléfono resuelve al instante. `null` si la frase
 * necesita la nube; entonces la pantalla llama `registrarTexto`.
 */
export function registrarTextoLocal(
  ctx: Contexto,
  texto: string,
  origen: OrigenDictado = 'texto',
  opciones: OpcionesConversacion = {},
): ResultadoTexto | null {
  exigirConsentimiento(ctx);
  return leerLocal(
    ctx,
    { texto, origen, fecha: ctx.reloj.hoy(), ...(opciones.anterior ? { anterior: opciones.anterior } : {}) },
    opciones.alInterpretar,
  );
}

/**
 * Lo que el teléfono lee solo: la frase (aparte la nota y las etiquetas dichas al final, `06 §9.18`) y, si no se
 * entiende, sin los tropiezos del dictado (`06 §9.17`).
 */
function leerLocal(
  ctx: Contexto,
  frase: Frase,
  alInterpretar?: (i: Interpretacion) => void,
): ResultadoTexto | null {
  const cuentas = cuentasResolutor(ctx);
  const leer = (f: Frase) =>
    nivelCero(ctx, cuentas, f, alInterpretar) ?? leerConTropiezos(ctx, cuentas, f, alInterpretar);
  const dicho = separarAnotaciones(frase.texto);
  if (dicho) {
    const r = enTransaccion(ctx, () => {
      const sola = leer({ ...frase, texto: dicho.texto });
      return sola && conAnotaciones(ctx, sola, dicho);
    });
    if (r) return r;
  }
  return leer(frase);
}

/** «Gasté 200, no, perdón, 300 en tacos»: lo que queda al limpiar la frase siempre se confirma antes de guardarse. */
function leerConTropiezos(
  ctx: Contexto,
  cuentas: readonly CuentaResolutor[],
  frase: Frase,
  alInterpretar?: (i: Interpretacion) => void,
): ResultadoTexto | null {
  const limpia = sinTropiezos(frase.texto);
  if (limpia === null) return null;
  const i = interpretarReglas(limpia, contextoInterprete(ctx, cuentas, frase.fecha));
  if (!i) return null;
  if (i.intencion === 'registrar') {
    const dudosos = i.movimientos.map((m) => ({ ...m, aproximado: true as const }));
    const r = registrarInterpretado(ctx, dudosos, cuentas, { ...frase, texto: limpia, platicada: true });
    if (r.resultado === 'no_entendi') return null;
    alInterpretar?.(i);
    return r;
  }
  // De lo demás, solo lo que no cambia nada: una corrección mal oída no se aplica sola.
  if (politicaDe(i).riesgo !== 'lectura') return null;
  alInterpretar?.(i);
  return aplicarInterpretacion(ctx, i, cuentas, { ...frase, texto: limpia });
}

/** La conversación del asistente (`06 §15`): el turno anterior y quién se entera de lo que se entendió. */
export interface OpcionesConversacion {
  /** Lo que se dijo antes y cómo se entendió; viaja al nivel 0 y a la nube (sin cifras de respuestas). */
  readonly anterior?: TurnoAnterior | null;
  /** Lo que se entendió de esta frase (nivel 0 o nube), para guardarlo como turno anterior del siguiente. */
  readonly alInterpretar?: (i: Interpretacion) => void;
}

export interface OpcionesTexto extends OpcionesConversacion {
  /** Nivel 2; `null` o ausente: sin nube (todo lo que no cubre el nivel 0 queda "por interpretar"). */
  readonly nube?: NivelNube | null;
}

/**
 * Registro por voz o texto (`03 §5.1`, `06 §2`): nivel 0 → (null) → nivel 2 con red → validación Zod →
 * resolutor → política de confirmación → servicios. Sin red, sin nube o si la nube falla, la frase queda "por
 * interpretar" (RF-REG-07). Nunca registra el texto en logs (regla 9).
 */
export async function registrarTexto(
  ctx: Contexto,
  texto: string,
  origen: OrigenDictado = 'texto',
  opciones: OpcionesTexto = {},
): Promise<ResultadoTexto> {
  exigirConsentimiento(ctx);
  const frase: Frase = {
    texto,
    origen,
    fecha: ctx.reloj.hoy(),
    ...(opciones.anterior ? { anterior: opciones.anterior } : {}),
  };
  const local = leerLocal(ctx, frase, opciones.alInterpretar);
  if (local) return local;
  // La nota y las etiquetas dichas al final no viajan: se ponen aquí, en lo que entienda la nube.
  const dicho = separarAnotaciones(texto);
  const enviada = dicho ? { ...frase, texto: dicho.texto } : frase;
  const r = await interpretarEnNube(ctx, enviada, opciones.nube ?? null);
  if (r.tipo === 'ok') opciones.alInterpretar?.(r.interpretacion);
  if (r.tipo !== 'ok') {
    const platicada = leerPlaticada(ctx, cuentasResolutor(ctx), enviada);
    if (platicada) {
      opciones.alInterpretar?.(platicada.interpretacion);
      return (dicho && conAnotaciones(ctx, platicada.resultado, dicho)) ?? platicada.resultado;
    }
    if (r.tipo === 'invalida') return noEntendi(r);
    return {
      resultado: 'por_interpretar',
      id: guardarPorInterpretar(ctx, frase),
      motivo: r.tipo,
      ...(r.tipo === 'limite' ? { limite: r.codigo } : {}),
    };
  }
  const { interpretacion: i } = r;
  if (i.intencion === 'aclarar' && i.motivo === 'no_entendi') {
    // La nube no la entendió: antes de rendirse, lo que el teléfono alcance a leer.
    const platicada = leerPlaticada(ctx, cuentasResolutor(ctx), enviada);
    if (platicada) {
      opciones.alInterpretar?.(platicada.interpretacion);
      return (dicho && conAnotaciones(ctx, platicada.resultado, dicho)) ?? platicada.resultado;
    }
  }
  return enTransaccion(ctx, () => {
    const res = aplicarInterpretacion(ctx, i, cuentasResolutor(ctx), frase);
    return (dicho && conAnotaciones(ctx, res, dicho)) ?? res;
  });
}

/** `invalida`: la nube no puede con esta frase (respuesta inválida, texto largo o rechazo definitivo del proxy). */
type RespuestaNube =
  | { tipo: 'ok'; interpretacion: Interpretacion }
  | { tipo: 'invalida'; motivo?: 'texto_largo' }
  | { tipo: 'limite'; codigo: CodigoLimite }
  | { tipo: Exclude<MotivoPorInterpretar, 'limite'> };

function noEntendi(r: Extract<RespuestaNube, { tipo: 'invalida' }>): ResultadoTexto {
  return { resultado: 'no_entendi', ...(r.motivo ? { motivo: r.motivo } : {}) };
}

/**
 * El proxy rechazó esta frase en particular (400 por el contrato, 413 o 422): reintentarla no sirve. Un 401,
 * 408, 429 o 5xx es pasajero y deja la frase esperando.
 */
function rechazoDefinitivo(r: Extract<ResultadoNube, { tipo: 'error' }>): boolean {
  return r.codigo === 'peticion_invalida' || r.status === 413 || r.status === 422;
}

async function interpretarEnNube(
  ctx: Contexto,
  frase: Frase,
  nube: NivelNube | null,
): Promise<RespuestaNube> {
  if (frase.texto.trim() === '') return { tipo: 'invalida' };
  if (frase.texto.length > TEXTO_MAXIMO_NUBE) return { tipo: 'invalida', motivo: 'texto_largo' };
  if (!nube) return { tipo: 'sin_nube' };
  try {
    if (!(await nube.conectividad.enLinea())) return { tipo: 'sin_red' };
  } catch {
    return { tipo: 'sin_red' };
  }
  const contexto = contextoNube(ctx, frase.fecha);
  // El turno anterior viaja solo si cabe en el contrato; si no, la frase va sola, como antes.
  const anterior = anteriorParaNube(frase.anterior);
  const r = await nube.cliente.interpretar(frase.texto, anterior ? { ...contexto, anterior } : contexto);
  switch (r.tipo) {
    case 'ok':
      return { tipo: 'ok', interpretacion: r.interpretacion };
    case 'sin_red':
      return { tipo: 'sin_red' };
    case 'limite':
      return { tipo: 'limite', codigo: r.codigo };
    case 'error':
      return r.codigo === 'respuesta_invalida' || rechazoDefinitivo(r)
        ? { tipo: 'invalida' }
        : { tipo: 'error' };
  }
}

/**
 * "Guardar" de la tarjeta de confirmación: registra todos los movimientos en una transacción SQLite. Las cuentas
 * elegidas para un alias que no se reconoció se aprenden (`06 §12`).
 */
export function confirmarRegistro(
  ctx: Contexto,
  entradas: readonly EntradaMovimiento[],
  origen: OrigenDictado,
  opciones: {
    aprender?: readonly { alias: string; cuentaId: string }[];
    /** Hace idempotente el registro: la clave de cada movimiento es `<claveBase>:<i>`. */
    claveBase?: string;
    /** Con quién fue cada movimiento, en el orden de `entradas`: la persona nueva se agrega aquí mismo. */
    personas?: readonly (PersonaDicha | undefined)[];
    /** Nota y etiquetas dichas en la misma frase. */
    anotar?: AnotacionDicha;
  } = {},
): Extract<ResultadoTexto, { resultado: 'registrado' }> {
  exigirConsentimiento(ctx);
  if (entradas.length === 0) throw new ErrorDominio('movimiento_invalido', 'no hay nada que registrar');
  return enTransaccion(ctx, () => {
    const anteriores: string[] = [];
    const movimientos = entradas.map((dicha, i) => {
      const e = conPersonaGuardada(ctx, dicha, opciones.personas?.[i]);
      const falta = 'personaId' in e ? faltaAnotar(ctx, e) : 0;
      if (falta > 0 && (e.tipo === 'cobro_prestamo' || e.tipo === 'pago_prestamo'))
        anteriores.push(
          registrarDeudaAnterior(
            ctx,
            {
              tipo: e.tipo,
              personaId: e.personaId,
              monto: falta,
              fecha: e.fecha ?? ctx.reloj.hoy(),
              clave: `anterior:${opciones.claveBase ?? ctx.generarId()}:${i}`,
            },
            origen,
          ),
        );
      return resumir(
        ctx,
        registrarMovimiento(ctx, e, {
          origen,
          ...(opciones.claveBase ? { claveIdempotencia: `${opciones.claveBase}:${i}` } : {}),
        }),
        e,
      );
    });
    for (const a of opciones.aprender ?? []) aprenderAlias(ctx, a.alias, a.cuentaId);
    return {
      resultado: 'registrado',
      // Deshacer también quita la deuda anterior que se anotó para saldarla.
      deshacer: [
        ...(opciones.anotar ? anotarDicho(ctx, movimientos, opciones.anotar) : []),
        ...movimientos.map((m) => m.transaccionId),
        ...anteriores,
      ].join(','),
      movimientos,
    };
  });
}

/** Pone la nota y las etiquetas dichas en cada movimiento; devuelve con qué deshacerlo. */
function anotarDicho(
  ctx: Contexto,
  movimientos: readonly { readonly transaccionId: string }[],
  a: AnotacionDicha,
): string[] {
  const cambios = {
    ...(a.nota === null ? {} : { nota: a.nota }),
    ...(a.etiquetas.length > 0 ? { etiquetas: [...new Set(a.etiquetas.map(normalizarEtiqueta))] } : {}),
  };
  return movimientos.map((m) => anotarMovimiento(ctx, m.transaccionId, cambios).deshacer);
}

const conNota = (descripcion: string | null | undefined, a: AnotacionDicha): string =>
  [descripcion, a.nota, ...a.etiquetas.map((e) => `#${e}`)]
    .filter((x) => x)
    .join(' · ')
    .slice(0, 120);

/**
 * El resultado con su nota y sus etiquetas. `null` si ese resultado no las lleva aparte (una compra a meses por
 * confirmar): la frase se vuelve a leer completa y quedan en la descripción.
 */
function conAnotaciones(ctx: Contexto, r: ResultadoTexto, a: AnotacionDicha): ResultadoTexto | null {
  switch (r.resultado) {
    case 'registrado':
      return { ...r, deshacer: [...anotarDicho(ctx, r.movimientos, a), r.deshacer].join(',') };
    case 'registrado_msi':
      return { ...r, deshacer: [...anotarDicho(ctx, [r.compra], a), r.deshacer].join(',') };
    case 'registrado_tanda': {
      const deshacer = [...anotarDicho(ctx, [r.movimiento], a), r.movimiento.deshacer].join(',');
      return { ...r, movimiento: { ...r.movimiento, deshacer } };
    }
    case 'confirmar':
      return { ...r, anotar: a };
    // Estas tarjetas no llevan notas aparte: van escritas en la descripción, para no perderlas.
    case 'confirmar_msi':
      return {
        ...r,
        propuesta: {
          ...r.propuesta,
          entrada: { ...r.propuesta.entrada, descripcion: conNota(r.propuesta.entrada.descripcion, a) },
        },
      };
    case 'confirmar_division':
      return { ...r, propuesta: { ...r.propuesta, descripcion: conNota(r.propuesta.descripcion, a) } };
    case 'varios':
      return { ...r, resultados: r.resultados.map((x) => conAnotaciones(ctx, x, a) ?? x) };
    default:
      // Lo que ya se aplicó no se vuelve a leer (se aplicaría dos veces).
      return AUTOMATICOS.has(r.resultado) ? r : null;
  }
}

/** La entrada con su persona: la que se dijo si ya existe, o recién agregada. */
function conPersonaGuardada(
  ctx: Contexto,
  e: EntradaMovimiento,
  persona: PersonaDicha | undefined,
): EntradaMovimiento {
  if (!persona?.nueva || (e as { personaId?: string }).personaId !== undefined) return e;
  // Dos movimientos de la misma frase, o un doble toque: la persona no se repite.
  const [existente] = buscarPersonas(ctx, persona.nombre);
  const personaId = existente?.cuentaId ?? crearPersona(ctx, { nombre: persona.nombre });
  return { ...e, personaId } as EntradaMovimiento;
}

// ——— Por interpretar ———

const PorInterpretar = z.strictObject({
  texto: z.string(),
  origen: z.enum(['voz', 'texto']),
  fecha: z.string(),
  recibido_en: z.int(),
  /** `revisar`: la nube ya la interpretó pero necesita a la persona (confirmar, elegir, aclarar). */
  estado: z.enum(['pendiente', 'revisar']).optional(),
});

export interface FrasePorInterpretar {
  readonly id: string;
  readonly texto: string;
  readonly origen: OrigenDictado;
  readonly fecha: PlainDate;
  readonly recibidoEn: number;
  readonly estado: 'pendiente' | 'revisar';
}

const PREFIJO = 'por_interpretar:';

function guardarPorInterpretar(ctx: Contexto, frase: Frase): string {
  const id = ctx.generarId();
  escribirAjuste(ctx, `${PREFIJO}${id}`, PorInterpretar, {
    texto: frase.texto,
    origen: frase.origen,
    fecha: frase.fecha,
    recibido_en: ctx.reloj.ahora(),
  });
  return id;
}

/** "Por revisar": frases guardadas, en el orden en que se dijeron. */
export function listarPorInterpretar(ctx: Contexto): FrasePorInterpretar[] {
  return listarAjustes(ctx, PREFIJO, PorInterpretar)
    .map(({ clave, valor }) => ({
      id: clave.slice(PREFIJO.length),
      texto: valor.texto,
      origen: valor.origen,
      fecha: valor.fecha,
      recibidoEn: valor.recibido_en,
      estado: valor.estado ?? 'pendiente',
    }))
    .sort((a, b) => a.recibidoEn - b.recibidoEn || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Frases guardadas (pendientes de red y por revisar). */
export function contarPorInterpretar(ctx: Contexto): number {
  return listarAjustes(ctx, PREFIJO, PorInterpretar).length;
}

/** Frases que esperan conexión (el indicador discreto del panel). */
export function contarEsperandoConexion(ctx: Contexto): number {
  return listarPorInterpretar(ctx).filter((f) => f.estado === 'pendiente').length;
}

/** Quita una frase de "Por revisar" (ya se registró a mano, ya se revisó o ya no aplica). */
export function descartarPorInterpretar(ctx: Contexto, id: string): void {
  exigirConsentimiento(ctx);
  borrarAjuste(ctx, `${PREFIJO}${id}`);
}

/**
 * "Revisar" una frase de "Por revisar": la vuelve a interpretar con la fecha en que se dijo. Si el resultado ya
 * quedó aplicado, la quita de la lista; si necesita a la persona (confirmar, elegir, aclarar), la pantalla la
 * descarta al terminar. Sin red o si la nube falla, se queda donde estaba (`por_interpretar` con su mismo id).
 */
export async function revisarPorInterpretar(
  ctx: Contexto,
  id: string,
  nube: NivelNube | null,
): Promise<ResultadoTexto | null> {
  exigirConsentimiento(ctx);
  const clave = `${PREFIJO}${id}`;
  const guardada = leerAjuste(ctx, clave, PorInterpretar);
  if (!guardada) return null;
  const frase: Frase = { texto: guardada.texto, origen: guardada.origen, fecha: guardada.fecha, fraseId: id };
  let r = nivelCero(ctx, cuentasResolutor(ctx), frase);
  if (!r) {
    const n = await interpretarEnNube(ctx, frase, nube);
    if (n.tipo === 'invalida') r = noEntendi(n);
    else if (n.tipo === 'ok') r = aplicarInterpretacion(ctx, n.interpretacion, cuentasResolutor(ctx), frase);
    else
      return {
        resultado: 'por_interpretar',
        id,
        motivo: n.tipo,
        ...(n.tipo === 'limite' ? { limite: n.codigo } : {}),
      };
  }
  if (AUTOMATICOS.has(r.resultado)) borrarAjuste(ctx, clave);
  return r;
}

const procesando = new WeakMap<Contexto, Promise<ResultadoCola>>();

export interface ResultadoCola {
  /** Frases que ya quedaron registradas, corregidas, anuladas o configuradas. */
  readonly aplicadas: number;
  /** Frases que la nube entendió pero necesitan a la persona: quedan en "Por revisar". */
  readonly porRevisar: number;
  /** Frases que siguen esperando (sin red, límite o error del proxy). */
  readonly pendientes: number;
}

/**
 * CA-M3-05: al reconectar interpreta las frases guardadas **en orden**, una por una, con la fecha en que se
 * dijeron. Idempotente: cada frase se aplica y se borra de la cola en la misma transacción SQLite (y sus
 * movimientos llevan clave `frase:<id>:<i>`), y dos llamadas simultáneas comparten la misma corrida. Se detiene
 * en el primer fallo pasajero (red, límite, 5xx, tiempo) para no saltarse el orden; una frase que la nube no puede
 * interpretar (rechazo definitivo, texto largo, respuesta inválida) va a "Por revisar" y la cola sigue. Anular y
 * corregir nunca se aplican desde aquí: van a "Por revisar" para que la persona vea el cambio.
 */
export function procesarPorInterpretar(ctx: Contexto, nube: NivelNube | null): Promise<ResultadoCola> {
  const enCurso = procesando.get(ctx);
  if (enCurso) return enCurso;
  const corrida = (async (): Promise<ResultadoCola> => {
    let aplicadas = 0;
    let porRevisar = 0;
    const cola = listarPorInterpretar(ctx).filter((f) => f.estado === 'pendiente');
    let i = 0;
    for (; i < cola.length; i++) {
      const f = cola[i] as FrasePorInterpretar;
      const frase: Frase = { texto: f.texto, origen: f.origen, fecha: f.fecha, fraseId: f.id };
      const r = await interpretarEnNube(ctx, frase, nube);
      if (r.tipo !== 'ok' && r.tipo !== 'invalida') break;
      const clave = `${PREFIJO}${f.id}`;
      const marcarRevisar = () => {
        escribirAjuste(ctx, clave, PorInterpretar, {
          texto: f.texto,
          origen: f.origen,
          fecha: f.fecha,
          recibido_en: f.recibidoEn,
          estado: 'revisar',
        });
        return 'revisar' as const;
      };
      let final: 'ya' | 'aplicada' | 'revisar';
      try {
        final = enTransaccion(ctx, () => {
          if (!leerAjuste(ctx, clave, PorInterpretar)) return 'ya' as const; // otra corrida ya la aplicó
          if (r.tipo === 'ok' && !politicaDe(r.interpretacion).enCola) return marcarRevisar();
          const res =
            r.tipo === 'ok'
              ? aplicarInterpretacion(ctx, r.interpretacion, cuentasResolutor(ctx), frase)
              : ({ resultado: 'no_entendi' } as const);
          if (!AUTOMATICOS.has(res.resultado)) return marcarRevisar();
          borrarAjuste(ctx, clave);
          return 'aplicada' as const;
        });
      } catch (error) {
        // Un error de dominio (cuenta archivada, patrón inválido) no detiene la cola: la frase va a revisión.
        if (!(error instanceof ErrorDominio)) throw error;
        final = marcarRevisar();
      }
      if (final === 'aplicada') aplicadas++;
      if (final === 'revisar') porRevisar++;
    }
    return { aplicadas, porRevisar, pendientes: cola.length - i };
  })();
  procesando.set(ctx, corrida);
  return corrida.finally(() => procesando.delete(ctx));
}
