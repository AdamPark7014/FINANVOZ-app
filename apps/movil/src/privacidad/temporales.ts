/**
 * Copias sin cifrar que se quedan en la caché de la app: el reporte o la exportación que se compartió, el archivo que
 * se eligió para importar y la foto recién tomada. Mientras la hoja de compartir está abierta la otra app aún puede
 * estar leyéndolas, así que se borran al siguiente arranque y en «Borrar todo», no al cerrar la hoja.
 */
export interface EntradaCache {
  readonly nombre: string;
  readonly esCarpeta: boolean;
  borrar(): void;
}

/** Carpetas donde el selector de archivos y la cámara dejan sus copias. */
const CARPETAS = new Set(['DocumentPicker', 'Camera']);
/** Lo que escribe la app y lo que copia el sistema al recibir un archivo compartido. */
const ARCHIVOS = /^finanvoz-|\.(pdf|xml|zip|csv|xlsx|cartera)$/i;

export const esTemporalPropio = (e: Pick<EntradaCache, 'nombre' | 'esCarpeta'>): boolean =>
  e.esCarpeta ? CARPETAS.has(e.nombre) : ARCHIVOS.test(e.nombre);

/** Borra lo suyo y deja lo demás (otras librerías también usan la caché). Nunca impide abrir la app. */
export function limpiarTemporales(listar: () => readonly EntradaCache[]): void {
  let entradas: readonly EntradaCache[];
  try {
    entradas = listar();
  } catch {
    return;
  }
  for (const e of entradas) {
    if (!esTemporalPropio(e)) continue;
    try {
      e.borrar();
    } catch {
      // En uso o ya borrado: se intenta en el siguiente arranque.
    }
  }
}
