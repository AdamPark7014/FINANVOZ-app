import { and, asc, desc, eq } from 'drizzle-orm';
import { ErrorDominio } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { normalizarAlias } from '@cartera/nlu';
import { enTransaccion, type Contexto } from './contexto';

const { aliasCuenta, reglaComercio, cuenta } = esquema;

/** Algo que Finanvoz aprendió de lo que corregiste o le dijiste (`06 §12`). Todo vive en el teléfono. */
export type Recuerdo =
  /** Le dices «la morada» a tu cuenta Nu. */
  | {
      readonly tipo: 'alias';
      readonly dicho: string;
      readonly cuentaId: string;
      readonly cuenta: string;
    }
  /** Lo de «oxxo» lo pones en Antojos. */
  | {
      readonly tipo: 'categoria';
      readonly dicho: string;
      readonly categoriaId: string;
      readonly categoria: string;
      readonly usos: number;
    };

/** Sale del nombre de la cuenta («BBVA» de «BBVA Débito», «efectivo»): no se aprendió y sin él no habría cómo decirla. */
function propioDelNombre(dicho: string, nombre: string, subtipo: string | null): boolean {
  if (subtipo === 'efectivo' && dicho === 'efectivo') return true;
  const palabras = new Set(normalizarAlias(nombre).split(' '));
  return dicho.split(' ').every((p) => palabras.has(p));
}

export function listarMemoria(ctx: Contexto): Recuerdo[] {
  const alias = ctx.db
    .select({
      cuentaId: aliasCuenta.cuentaId,
      dicho: aliasCuenta.aliasNormalizado,
      nombre: cuenta.nombre,
      subtipo: cuenta.subtipo,
    })
    .from(aliasCuenta)
    .innerJoin(cuenta, eq(cuenta.id, aliasCuenta.cuentaId))
    .where(and(eq(cuenta.sistema, 0), eq(cuenta.archivada, 0)))
    .orderBy(asc(cuenta.nombre), asc(aliasCuenta.aliasNormalizado))
    .all()
    .filter((a) => !propioDelNombre(a.dicho, a.nombre, a.subtipo))
    .map((a): Recuerdo => ({ tipo: 'alias', dicho: a.dicho, cuentaId: a.cuentaId, cuenta: a.nombre }));
  const categorias = ctx.db
    .select({
      dicho: reglaComercio.comercioNormalizado,
      categoriaId: reglaComercio.categoriaCuentaId,
      nombre: cuenta.nombre,
      usos: reglaComercio.usos,
    })
    .from(reglaComercio)
    .innerJoin(cuenta, eq(cuenta.id, reglaComercio.categoriaCuentaId))
    .where(eq(reglaComercio.fuente, 'aprendida'))
    .orderBy(desc(reglaComercio.usos), asc(reglaComercio.comercioNormalizado))
    .all()
    .map((c): Recuerdo => ({
      tipo: 'categoria',
      dicho: c.dicho,
      categoriaId: c.categoriaId,
      categoria: c.nombre,
      usos: c.usos,
    }));
  return [...alias, ...categorias];
}

/** Olvida un recuerdo. Lo ya registrado no cambia; solo deja de usarse de aquí en adelante. */
export function olvidar(ctx: Contexto, r: Pick<Recuerdo, 'tipo' | 'dicho'> & { cuentaId?: string }): void {
  enTransaccion(ctx, () => {
    const existe = listarMemoria(ctx).some(
      (m) =>
        m.tipo === r.tipo && m.dicho === r.dicho && (m.tipo === 'categoria' || m.cuentaId === r.cuentaId),
    );
    if (!existe) throw new ErrorDominio('recuerdo_inexistente', 'eso no está en la memoria');
    if (r.tipo === 'alias') {
      ctx.db
        .delete(aliasCuenta)
        .where(and(eq(aliasCuenta.cuentaId, r.cuentaId ?? ''), eq(aliasCuenta.aliasNormalizado, r.dicho)))
        .run();
    } else {
      ctx.db
        .delete(reglaComercio)
        .where(and(eq(reglaComercio.comercioNormalizado, r.dicho), eq(reglaComercio.fuente, 'aprendida')))
        .run();
    }
  });
}

/** Olvida todo lo aprendido. Los nombres de tus cuentas y las categorías que trae la app se quedan. */
export function olvidarTodo(ctx: Contexto): number {
  return enTransaccion(ctx, () => {
    const todo = listarMemoria(ctx);
    for (const r of todo) olvidar(ctx, r);
    return todo.length;
  });
}
