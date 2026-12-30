import type { BaseAbierta, PuertoSqlite } from '../db/abrir';
import { CLAVE_PUSH } from '../compartido/avisar-push';
import { CLAVE_LLAVES_COMPARTIDO } from '../compartido/llaves';
import { CLAVE_LLAVE_BASE, type AlmacenSeguro } from '../db/llave';
import { CLAVE_SESION_NUBE } from '../nube/sesion';
import { CLAVE_LLAVE_RESPALDO } from '../respaldo/llave';

/**
 * Llaves del almacén seguro que borra "Borrar todo": la de la base, los tokens de la sesión anónima del proxy
 * (M3) la del respaldo (M9, `05 §E16`), las de los grupos compartidos (M16, E17) y el alta de sus avisos.
 */
export const LLAVES_ALMACEN: readonly string[] = [
  CLAVE_LLAVE_BASE,
  CLAVE_SESION_NUBE,
  CLAVE_LLAVE_RESPALDO,
  CLAVE_LLAVES_COMPARTIDO,
  CLAVE_PUSH,
];

/**
 * "Borrar todo" (derecho de cancelación, `04 §6`): cierra la base, destruye la llave en el almacén seguro (sin
 * llave, cualquier copia residual es ilegible) y elimina el archivo. Después la app arranca como recién
 * instalada: la siguiente apertura genera otra llave y una base vacía que vuelve a pedir el consentimiento.
 * Las preferencias (colchón, bloqueo, onboarding, consentimiento) viven en la base y se van con ella.
 */
export async function borrarTodo(opciones: {
  base: BaseAbierta | null;
  puerto: PuertoSqlite;
  almacen: AlmacenSeguro;
  /**
   * Restaurar un respaldo (M9) reemplaza los datos pero no la identidad: conserva la sesión de la nube (la de
   * correo con la que se acaba de entrar para bajar el respaldo), así el automático sigue sin pedirla otra vez.
   */
  conservarSesionNube?: boolean;
}): Promise<void> {
  opciones.base?.cerrar();
  for (const llave of LLAVES_ALMACEN) {
    if (opciones.conservarSesionNube && llave === CLAVE_SESION_NUBE) continue;
    await opciones.almacen.borrar(llave);
  }
  opciones.puerto.eliminarArchivo();
}
