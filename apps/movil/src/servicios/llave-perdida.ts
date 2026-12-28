import { ErrorDominio } from '@cartera/core';
import { CODIGO_BASE_ILEGIBLE } from '../db/abrir';
import { CODIGO_LLAVE_PERDIDA } from '../db/llave';

/** La base está en el teléfono, pero no su llave: teléfono nuevo restaurado desde el anterior. */
export const faltaLaLlave = (error: unknown): boolean =>
  error instanceof ErrorDominio &&
  (error.codigo === CODIGO_LLAVE_PERDIDA || error.codigo === CODIGO_BASE_ILEGIBLE);
