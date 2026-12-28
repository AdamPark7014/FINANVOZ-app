/** Lo que se necesita de una conexión nativa para compartirla. */
export interface ConexionNativa {
  closeSync(): void;
}

export interface ConexionTomada<C extends ConexionNativa> {
  readonly cliente: C;
  /** Suelta esta toma; la conexión se cierra cuando nadie la usa. Llamarla dos veces no hace nada. */
  soltar(): void;
}

/**
 * Una sola conexión a la base para toda la app, con cuenta de quién la usa.
 *
 * expo-sqlite devuelve la misma conexión nativa cada vez que se abre el mismo archivo, pero con otro objeto de
 * JavaScript, y en Android cierra la conexión en cuanto la memoria recoge cualquiera de esos objetos. Con dos aperturas
 * (una tarea en segundo plano con la app abierta, o la actividad que Android vuelve a crear al cambiar el tamaño de letra)
 * la app se quedaba sin sus datos hasta cerrarla. Aquí se abre una vez y ese objeto se conserva mientras alguien lo use.
 */
export function crearConexionCompartida<C extends ConexionNativa>(abrir: () => C) {
  let actual: { cliente: C; tomas: number } | null = null;

  return {
    tomar(): ConexionTomada<C> {
      const conexion = (actual ??= { cliente: abrir(), tomas: 0 });
      conexion.tomas += 1;
      let suelta = false;
      return {
        cliente: conexion.cliente,
        soltar() {
          if (suelta) return;
          suelta = true;
          conexion.tomas -= 1;
          if (conexion.tomas > 0 || actual !== conexion) return;
          actual = null;
          conexion.cliente.closeSync();
        },
      };
    },
    /** Cierra aunque alguien la tenga tomada: antes de borrar el archivo. */
    cerrarDelTodo(): void {
      const conexion = actual;
      actual = null;
      conexion?.cliente.closeSync();
    },
  };
}
