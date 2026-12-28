import { ErrorDominio } from '@cartera/core';
import type { BaseDatos } from '@cartera/datos';
import { conTransaccionesAnidables } from './anidar';
import { obtenerOCrearLlave, pragmaLlave, type AlmacenSeguro } from './llave';
import { migrar, type MigracionEmbebida } from './migrar';
import { MIGRACIONES } from './migraciones.generado';

/** Conexión SQLite nativa recién abierta, antes de aplicar la llave. */
export interface ClienteSqlite {
  /** Ejecuta una sentencia sin resultados (`PRAGMA`). */
  ejecutar(sentencia: string): void;
  /** Envuelve la conexión en Drizzle síncrono. */
  drizzle(): BaseDatos;
  cerrar(): void;
}

/**
 * Adaptador delgado del archivo de la base: `expo.ts` en la app (expo-sqlite con SQLCipher) y `node.ts` en
 * pruebas y en el cargador de semillas (better-sqlite3). Nada más depende del driver.
 */
export interface PuertoSqlite {
  abrir(): ClienteSqlite;
  /** Ya hay una base guardada con contenido (en memoria, nunca). */
  existe(): boolean;
  /** Elimina el archivo (la base ya está cerrada). No falla si no existe. */
  eliminarArchivo(): void;
}

export interface BaseAbierta {
  readonly db: BaseDatos;
  cerrar(): void;
}

/** La llave guardada no abre la base: es de otro teléfono o el archivo está dañado. */
export const CODIGO_BASE_ILEGIBLE = 'base_ilegible';

/** SQLCipher contesta así (SQLITE_NOTADB) cuando la llave no corresponde. Drizzle lo envuelve en `cause`. */
function noAbreConEsaLlave(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (/file is not a database|SQLITE_NOTADB/i.test(e.message)) return true;
  }
  return false;
}

/**
 * Abre la base cifrada (`docs/04-DATOS.md §7`): obtiene o crea la llave en el almacén seguro, la aplica con
 * `PRAGMA key` antes de cualquier otra consulta, activa las llaves foráneas y aplica las migraciones pendientes.
 */
export function abrirBaseCifrada(opciones: {
  puerto: PuertoSqlite;
  almacen: AlmacenSeguro;
  aleatorio: (n: number) => Uint8Array;
  migraciones?: readonly MigracionEmbebida[];
}): BaseAbierta {
  const llave = obtenerOCrearLlave(opciones.almacen, opciones.aleatorio, opciones.puerto.existe());
  const cliente = opciones.puerto.abrir();
  try {
    cliente.ejecutar(pragmaLlave(llave));
    cliente.ejecutar('PRAGMA foreign_keys = ON');
    const db = conTransaccionesAnidables(cliente.drizzle());
    migrar(db, opciones.migraciones ?? MIGRACIONES);
    return { db, cerrar: () => cliente.cerrar() };
  } catch (error) {
    cliente.cerrar();
    if (noAbreConEsaLlave(error)) throw new ErrorDominio(CODIGO_BASE_ILEGIBLE, 'la llave no abre la base');
    throw error;
  }
}
