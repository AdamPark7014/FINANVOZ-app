import { construirSaldoInicial, ErrorDominio, type Centavos, type PlainDate } from '@cartera/core';
import { CUENTAS_SISTEMA } from '@cartera/datos';
import {
  INSTITUCIONES,
  interpretarPaso,
  leerDeclarar,
  leerFijo,
  normalizarAlias,
  type LecturaDeclarar,
  type LecturaFijo,
} from '@cartera/nlu';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { cuentasPropias } from './catalogo';
import { enTransaccion, type Contexto } from './contexto';
import { buscarMovimientos, cambiarTipoMovimiento } from './correcciones';
import { pesos } from './formato';
import { agregarCuentasDichas } from './onboarding';
import { buscarPersonas, crearPersona, listarPersonas } from './personas';
import type { ResultadoPlan } from './planear-voz';
import {
  aplicarAjusteDicho,
  contextoInterprete,
  nombrePropio,
  type OrigenDictado,
  type ResultadoTexto,
} from './registrar';

/**
 * Lo que la persona cuenta y no es un movimiento de hoy (docs/06-NLU.md §9.18): deudas que ya existían, cuentas,
 * tarjetas y personas nuevas, pagos e ingresos que se repiten, y «no, fue un préstamo». Todo se lee en el teléfono. Lo
 * que escribe en el libro o crea algo pasa por una tarjeta («Entendí») y se puede deshacer.
 */
export interface CuentaNuevaDicha {
  readonly subtipo: 'debito' | 'billetera' | 'ahorro' | 'efectivo';
  readonly nombre: string;
  readonly institucion: string | null;
  readonly saldo: Centavos;
}

export type PropuestaDicha =
  | {
      readonly tipo: 'deuda';
      readonly persona: string;
      /** `null`: es alguien nuevo y se agrega al guardar. */
      readonly personaId: string | null;
      /** Con el signo de la persona: > 0 te debe, < 0 le debes. */
      readonly antes: Centavos;
      readonly despues: Centavos;
    }
  | { readonly tipo: 'cuentas'; readonly cuentas: readonly CuentaNuevaDicha[] }
  | { readonly tipo: 'persona'; readonly nombre: string }
  | {
      readonly tipo: 'cambiar_tipo';
      readonly transaccionId: string;
      readonly movimiento: string;
      readonly monto: Centavos;
      readonly fecha: PlainDate;
      readonly nuevo: 'gasto' | 'ingreso' | 'prestamo_otorgado' | 'prestamo_recibido';
      readonly persona: string | null;
    };

type Respuesta = Extract<ResultadoPlan, { resultado: 'plan' }>;
const decir = (texto: string): Respuesta => ({ resultado: 'plan', texto, deshacer: null });
const confirmar = (propuesta: PropuestaDicha): ResultadoTexto => ({
  resultado: 'confirmar_dicho',
  propuesta,
});
const preguntar = (texto: string, pregunta: string, opciones: readonly string[] = []): ResultadoTexto => ({
  resultado: 'aclarar',
  motivo: 'no_entendi',
  pregunta,
  opciones,
  texto,
});
const nombresDePersonas = (ctx: Contexto): string[] =>
  listarPersonas(ctx)
    .slice(0, 4)
    .map((p) => p.nombre);

/** «Te debe $500» · «Le debes $500» · «Están a mano». */
export function describirSaldoPersona(saldo: Centavos): string {
  if (saldo === 0) return 'Están a mano';
  return saldo > 0 ? `Te debe ${pesos(saldo)}` : `Le debes ${pesos(-saldo)}`;
}

/** Cuentas dichas con su banco que todavía no están («tengo 5,000 en Banorte»); `null` si alguna ya existe. */
export function proponerCuentasNuevas(ctx: Contexto, texto: string): ResultadoTexto | null {
  const l = interpretarPaso('cuentas', texto, { ...contextoInterprete(ctx), cuentas: [] });
  if (l?.paso !== 'cuentas' || l.cuentas.length === 0 || l.efectivo !== undefined) return null;
  const cuentas = l.cuentas.map((c) => ({
    subtipo: c.subtipo,
    nombre: c.nombre,
    institucion: c.institucion ?? null,
    saldo: c.saldo.monto,
  }));
  return cuentas.some((c) => yaExiste(ctx, c)) ? null : confirmar({ tipo: 'cuentas', cuentas });
}

/** Una cuenta con ese nombre, o del mismo banco y tipo (nombre y alias que ya reconoce la app). */
function yaExiste(ctx: Contexto, c: Pick<CuentaNuevaDicha, 'nombre' | 'subtipo' | 'institucion'>): boolean {
  const banco = INSTITUCIONES.find((i) => i.id === c.institucion);
  const claves = new Set(
    [c.nombre, ...(c.subtipo === 'ahorro' || !banco ? [] : banco.alias)].map(normalizarAlias),
  );
  return cuentasPropias(ctx).some(
    (x) =>
      x.subtipo !== 'tarjeta_credito' &&
      (x.subtipo === 'ahorro') === (c.subtipo === 'ahorro') &&
      [x.nombre, ...x.alias].some((a) => claves.has(normalizarAlias(a))),
  );
}

function deuda(
  ctx: Contexto,
  l: Extract<LecturaDeclarar, { accion: 'deuda' }>,
  texto: string,
): ResultadoTexto {
  const teDebe = l.sentido === 'me_debe';
  if (l.contraparte === null)
    return preguntar(texto, teDebe ? '¿Quién te debe?' : '¿A quién le debes?', nombresDePersonas(ctx));
  const nombre = nombrePropio(l.contraparte);
  if (l.monto === null)
    return preguntar(texto, teDebe ? `¿Cuánto te debe ${nombre}?` : `¿Cuánto le debes a ${nombre}?`);
  const personas = buscarPersonas(ctx, l.contraparte);
  const [unica, otra] = personas;
  if (otra)
    return decir(`Tienes a más de una persona como ${nombre}. Abre su ficha en Cuentas para anotarlo.`);
  const antes = unica?.saldo ?? 0;
  const dicho = teDebe ? l.monto : -l.monto;
  const despues = l.suma ? antes + dicho : dicho;
  if (unica && antes === despues) return decir(`Ya lo tenía anotado, ${unica.nombre}: ${minuscula(antes)}.`);
  return confirmar({
    tipo: 'deuda',
    persona: unica?.nombre ?? nombre,
    personaId: unica?.cuentaId ?? null,
    antes,
    despues,
  });
}

const minuscula = (saldo: Centavos): string => {
  const s = describirSaldoPersona(saldo);
  return s.charAt(0).toLowerCase() + s.slice(1);
};

function cuentaNueva(
  ctx: Contexto,
  l: Extract<LecturaDeclarar, { accion: 'cuenta_nueva' }>,
  texto: string,
): ResultadoTexto {
  if (yaExiste(ctx, l))
    return decir(`Ya tienes ${l.nombre}. Si cambió lo que hay, dime «tengo 5,000 en ${l.nombre}».`);
  if (l.saldo === null) return preguntar(`${texto} con`, `¿Cuánto tienes en ${l.nombre}?`, ['0 pesos']);
  const { nombre, institucion, subtipo, saldo } = l;
  return confirmar({ tipo: 'cuentas', cuentas: [{ nombre, institucion, subtipo, saldo }] });
}

function declarar(ctx: Contexto, l: LecturaDeclarar, texto: string): ResultadoTexto {
  switch (l.accion) {
    case 'deuda':
      return deuda(ctx, l, texto);
    case 'cuanto': {
      const personas = buscarPersonas(ctx, l.contraparte);
      if (personas.length === 0) return decir(`No tengo nada anotado con ${nombrePropio(l.contraparte)}.`);
      return decir(personas.map((p) => `${p.nombre}: ${minuscula(p.saldo)}.`).join('\n'));
    }
    case 'cuenta_nueva':
      return cuentaNueva(ctx, l, texto);
    case 'tarjeta_nueva':
      return {
        resultado: 'tarjeta_por_agregar',
        prellenado: { alias: l.alias, diaCorte: null, diaLimitePago: null, diasParaPagar: null },
        candidatas: [],
      };
    case 'persona_nueva': {
      const [existe] = buscarPersonas(ctx, l.nombre);
      return existe
        ? decir(`${existe.nombre} ya está en tus personas: ${minuscula(existe.saldo)}.`)
        : confirmar({ tipo: 'persona', nombre: nombrePropio(l.nombre) });
    }
    case 'cambiar_tipo': {
      const [ultimo] = buscarMovimientos(ctx, { ultimo: true }, ctx.reloj.hoy());
      if (!ultimo) return { resultado: 'no_encontrado', accion: 'corregir' };
      const presta = l.tipo === 'prestamo_otorgado' || l.tipo === 'prestamo_recibido';
      if (presta && l.contraparte === null)
        return preguntar(
          texto,
          l.tipo === 'prestamo_otorgado' ? '¿A quién le prestaste?' : '¿Quién te prestó?',
          nombresDePersonas(ctx),
        );
      return confirmar({
        tipo: 'cambiar_tipo',
        transaccionId: ultimo.id,
        movimiento: ultimo.descripcion ?? ultimo.comercio ?? ultimo.categoria ?? 'Tu último movimiento',
        monto: ultimo.monto,
        fecha: ultimo.fecha,
        nuevo: l.tipo,
        persona: l.contraparte === null ? null : nombrePropio(l.contraparte),
      });
    }
  }
}

const DIA_SEMANA = ['lunes', 'viernes', 'sábado', 'domingo'];

function fijo(ctx: Contexto, l: LecturaFijo, texto: string, origen: OrigenDictado): ResultadoTexto {
  switch (l.clase) {
    case 'tanda':
      return { resultado: 'tanda_dicha', lectura: l.lectura };
    case 'tarjeta': {
      const { nombre, diaCorte, diaLimitePago, diasParaPagar } = l.lectura;
      return aplicarAjusteDicho(
        ctx,
        {
          tipo: 'tarjeta_ciclo',
          ...(nombre !== undefined ? { alias: nombre } : {}),
          ...(diaCorte !== undefined ? { dia_corte: diaCorte } : {}),
          ...(diaLimitePago !== undefined ? { dia_limite_pago: diaLimitePago } : {}),
          ...(diasParaPagar !== undefined ? { dias_para_pagar: diasParaPagar } : {}),
        },
        texto,
        origen,
      );
    }
    case 'ingreso': {
      if (l.regla === null)
        return l.frecuencia === 'semanal'
          ? preguntar(texto, '¿Qué día te pagan?', DIA_SEMANA)
          : l.frecuencia === 'mensual'
            ? preguntar(texto, '¿Qué día del mes te pagan?', ['1', '15', '30'])
            : decir(
                'Para un pago cada catorce días necesito la fecha del próximo. Ponlo en Ajustes, en Tu ingreso.',
              );
      return aplicarAjusteDicho(
        ctx,
        { tipo: 'ingreso_recurrente', monto: l.monto, regla: l.regla },
        texto,
        origen,
      );
    }
    case 'pagos': {
      const falta = l.pagos.find((p) => p.regla === null);
      if (falta) {
        if (falta.frecuencia === 'cada_dos_meses' || falta.frecuencia === 'anual')
          return decir(
            `Dime la fecha del próximo pago y lo aparto, por ejemplo: «el 3 de noviembre tengo que pagar ${falta.concepto.toLowerCase()}, son ${falta.monto / 100}».`,
          );
        return preguntar(
          texto,
          falta.frecuencia === 'semanal'
            ? `¿Qué día pagas ${falta.concepto}?`
            : `¿Qué día del mes pagas ${falta.concepto}?`,
          falta.frecuencia === 'semanal' ? DIA_SEMANA : ['1', '15', '30'],
        );
      }
      return enTransaccion(ctx, () => {
        const resultados = l.pagos.flatMap((p) =>
          p.regla === null
            ? []
            : [
                aplicarAjusteDicho(
                  ctx,
                  {
                    tipo: 'compromiso',
                    concepto: p.concepto,
                    monto: p.monto,
                    regla: p.regla,
                    ...(p.categoria ? { categoria: p.categoria } : {}),
                  },
                  texto,
                  origen,
                ),
              ],
        );
        const [unico] = resultados;
        return resultados.length === 1 && unico ? unico : { resultado: 'varios', resultados };
      });
    }
  }
}

/** `null` si la frase no declara nada de esto. */
export function declararPorVoz(ctx: Contexto, texto: string, origen: OrigenDictado): ResultadoTexto | null {
  const contexto = contextoInterprete(ctx);
  const l = leerDeclarar(texto, contexto);
  if (l) return declarar(ctx, l, texto);
  const f = leerFijo(texto, contexto);
  if (f) return fijo(ctx, f, texto, origen);
  return /^(?:yo )?(?:tengo|hay|traigo)\b/iu.test(texto.trim()) ? proponerCuentasNuevas(ctx, texto) : null;
}

/** «Sí» en la tarjeta: lo guarda y devuelve qué se hizo, con su «Deshacer». */
export function confirmarDicho(
  ctx: Contexto,
  p: PropuestaDicha,
  origen: OrigenDictado,
): { readonly texto: string; readonly deshacer: string } {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    switch (p.tipo) {
      case 'deuda': {
        const personaId = personaGuardada(ctx, p.persona, p.personaId);
        // Lo que falta para llegar a lo dicho; ni gasto ni ingreso (`04 §4`, saldo inicial).
        const diferencia = p.despues - ctx.libro.saldo(personaId);
        if (diferencia === 0) return { texto: `${p.persona}: ${minuscula(p.despues)}.`, deshacer: '' };
        const m = construirSaldoInicial({
          cuenta: personaId,
          capital: CUENTAS_SISTEMA.saldosIniciales,
          saldo: diferencia,
        });
        const { transaccion } = ctx.libro.registrar({
          tipo: m.tipo,
          fecha: ctx.reloj.hoy(),
          origen,
          claveIdempotencia: `deuda:${ctx.generarId()}`,
          asientos: m.asientos,
        });
        return {
          texto: `Anotado, ${p.persona}: ${minuscula(p.despues)}.`,
          // Si la persona era nueva, deshacer también la quita.
          deshacer: p.personaId === null ? `${transaccion.id},b:${personaId}` : transaccion.id,
        };
      }
      case 'cuentas': {
        const ids = agregarCuentasDichas(ctx, {
          efectivo: null,
          cuentas: p.cuentas.map((c) => ({
            subtipo: c.subtipo,
            nombre: c.nombre,
            saldo: c.saldo,
            ...(c.institucion ? { institucion: c.institucion } : {}),
          })),
        });
        return {
          texto: `Agregué ${p.cuentas.map((c) => `${c.nombre} con ${pesos(c.saldo)}`).join(' y ')}.`,
          deshacer: ids.map((id) => `b:${id}`).join(','),
        };
      }
      case 'persona': {
        const id = personaGuardada(ctx, p.nombre, null);
        return { texto: `Agregué a ${p.nombre} a tus personas.`, deshacer: `b:${id}` };
      }
      case 'cambiar_tipo': {
        const personaId = p.persona === null ? null : personaGuardada(ctx, p.persona, null);
        const r = cambiarTipoMovimiento(ctx, p.transaccionId, p.nuevo, personaId, origen);
        return {
          texto: `Listo, ${pesos(p.monto)} quedó como ${NOMBRE_NUEVO[p.nuevo](p.persona)}.`,
          deshacer: r,
        };
      }
    }
  });
}

export const NOMBRE_NUEVO: Readonly<
  Record<Extract<PropuestaDicha, { tipo: 'cambiar_tipo' }>['nuevo'], (persona: string | null) => string>
> = {
  gasto: () => 'gasto',
  ingreso: () => 'ingreso',
  prestamo_otorgado: (p) => `préstamo a ${p ?? 'alguien'}`,
  prestamo_recibido: (p) => `préstamo de ${p ?? 'alguien'}`,
};

function personaGuardada(ctx: Contexto, nombre: string, id: string | null): string {
  if (id !== null) return id;
  const [existe, otra] = buscarPersonas(ctx, nombre);
  if (otra) throw new ErrorDominio('persona_ambigua', 'hay más de una persona con ese nombre');
  return existe?.cuentaId ?? crearPersona(ctx, { nombre });
}
