import { Directory, Paths } from 'expo-file-system';
import { limpiarTemporales } from './temporales';

export function limpiarTemporalesApp(): void {
  limpiarTemporales(() =>
    Paths.cache.list().map((e) => ({
      nombre: e.name,
      esCarpeta: e instanceof Directory,
      borrar: () => e.delete(),
    })),
  );
}
