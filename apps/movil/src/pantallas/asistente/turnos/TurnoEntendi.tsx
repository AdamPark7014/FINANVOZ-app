import type { Turno } from '../../../asistente/tipos';
import { TarjetaEntendi } from '../../../ui';

/** R1 «Entendí»: la tarjeta compartida de `ui/` con las filas, «Sí», «Cambiar» y «No guardar» (§3). */
export function TurnoEntendi({
  turno,
  testID,
  alDescartar,
}: {
  turno: Extract<Turno, { clase: 'entendi' }>;
  testID: string;
  alDescartar?: () => void;
}) {
  return (
    <TarjetaEntendi propuesta={turno.propuesta} testID={testID} {...(alDescartar ? { alDescartar } : {})} />
  );
}
