import { asc, count, eq, sql } from 'drizzle-orm';
import { ErrorDominio } from '@cartera/core';
import { esquema } from '@cartera/datos';
import { aBase64 } from '@cartera/respaldo';
import { exigirConsentimiento } from '../privacidad/consentimiento';
import { enTransaccion, type Contexto } from './contexto';
import { limpiarJpeg } from './jpeg';
import { raizDe } from './notas';

const { fotoMovimiento } = esquema;

/**
 * Foto del ticket de un movimiento (ADR-021, `04 §3.2`): vive dentro de la base cifrada, sin datos ocultos, y no sale
 * del teléfono salvo en el respaldo que la persona exporta.
 */
export const PESO_FOTO = 300_000;
export const MAX_FOTOS = 3;
/** Tope de todas juntas, para que la base y el respaldo sigan siendo manejables. */
export const PESO_TODAS = 20_000_000;

export interface FotoVista {
  readonly id: string;
  /** Lista para la fuente de una imagen. */
  readonly uri: string;
}

export interface CambioFoto {
  /** Token para `deshacer`. */
  readonly deshacer: string;
}

const enTexto = (bytes: number) => Math.ceil(bytes / 3) * 4;

function guardar(ctx: Contexto, raizId: string, jpeg: string): string {
  const suyas = ctx.db
    .select({ n: count() })
    .from(fotoMovimiento)
    .where(eq(fotoMovimiento.raizId, raizId))
    .get();
  if ((suyas?.n ?? 0) >= MAX_FOTOS) {
    throw new ErrorDominio('demasiadas_fotos', `hasta ${MAX_FOTOS} por movimiento`);
  }
  const todas = ctx.db
    .select({ n: sql<number>`coalesce(sum(length(${fotoMovimiento.jpeg})), 0)` })
    .from(fotoMovimiento)
    .get();
  if ((todas?.n ?? 0) + jpeg.length > enTexto(PESO_TODAS)) {
    throw new ErrorDominio('fotos_llenas', 'se llegó al tope de todas las fotos');
  }
  const id = ctx.generarId();
  ctx.db.insert(fotoMovimiento).values({ id, raizId, jpeg, creadaEn: ctx.reloj.ahora() }).run();
  return id;
}

/** Agrega una foto JPEG. La cámara la entrega ya reducida; aquí se le quitan los datos ocultos. */
export function agregarFoto(ctx: Contexto, transaccionId: string, jpeg: Uint8Array): CambioFoto {
  exigirConsentimiento(ctx);
  const limpia = limpiarJpeg(jpeg);
  if (limpia.length > PESO_FOTO) throw new ErrorDominio('foto_pesada', `hasta ${PESO_FOTO} bytes`);
  const texto = aBase64(limpia);
  return enTransaccion(ctx, () => ({
    deshacer: `f:${guardar(ctx, raizDe(ctx, transaccionId), texto)}`,
  }));
}

export function fotosDe(ctx: Contexto, transaccionId: string): FotoVista[] {
  return ctx.db
    .select({ id: fotoMovimiento.id, jpeg: fotoMovimiento.jpeg })
    .from(fotoMovimiento)
    .where(eq(fotoMovimiento.raizId, raizDe(ctx, transaccionId)))
    .orderBy(asc(fotoMovimiento.creadaEn), asc(fotoMovimiento.id))
    .all()
    .map((f) => ({ id: f.id, uri: `data:image/jpeg;base64,${f.jpeg}` }));
}

/** La borra de verdad. La foto viaja en el token, que solo vive en memoria, para poder deshacerlo. */
export function quitarFoto(ctx: Contexto, fotoId: string): CambioFoto {
  exigirConsentimiento(ctx);
  return enTransaccion(ctx, () => {
    const foto = ctx.db.select().from(fotoMovimiento).where(eq(fotoMovimiento.id, fotoId)).get();
    if (!foto) throw new ErrorDominio('foto_inexistente', 'no existe esa foto');
    ctx.db.delete(fotoMovimiento).where(eq(fotoMovimiento.id, fotoId)).run();
    return { deshacer: `g:${foto.raizId}:${foto.jpeg}` };
  });
}

/** "Deshacer" de agregar (`f:<foto>`): se borra. */
export function deshacerAgregarFoto(ctx: Contexto, fotoId: string): void {
  ctx.db.delete(fotoMovimiento).where(eq(fotoMovimiento.id, fotoId)).run();
}

/** "Deshacer" de quitar (`g:<movimiento original>:<foto>`): vuelve. */
export function deshacerQuitarFoto(ctx: Contexto, raizId: string, jpeg: string): void {
  guardar(ctx, raizId, jpeg);
}
