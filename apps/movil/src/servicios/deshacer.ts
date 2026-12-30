import { exigirConsentimiento } from '../privacidad/consentimiento';
import { deshacerColchon } from './ajustes';
import { archivar, deshacerCambioApartado, deshacerRegla, revertirMovimientoApartado } from './apartados';
import { deshacerCicloTarjeta } from './config-tarjetas';
import { enTransaccion, type Contexto } from './contexto';
import { deshacerCompromiso, deshacerCorreccion, restaurarAnulado } from './correcciones';
import { anularMovimiento } from './formulario';
import { deshacerAgregarFoto, deshacerQuitarFoto } from './fotos';
import { deshacerLiquidacion, deshacerPasarAMeses } from './msi';
import { deshacerAnotacion } from './notas';
import { archivarPartida, deshacerCondiciones, deshacerValuacion } from './planeacion';
import { deshacerAjustePresupuesto, deshacerPresupuesto } from './presupuestos';
import { deshacerCuentaDicha } from './onboarding';
import { deshacerRecordatorio } from './recordatorios';

/**
 * "Deshacer" (5 s) de todo lo que se hace por voz. El token es una lista separada por comas:
 * - `<id>`: movimiento registrado → se anula.
 * - `r:<corregida>:<original>`: corrección → la corregida se reemplaza por una copia de la original.
 * - `c:<id>`: anulación → se registra de nuevo una copia.
 * - `p:<programado>`: compromiso dictado → se desactiva.
 * - `m:<compra_msi>:<cargo>`: pasar a meses → vuelve el cargo original y se anulan sus cuotas facturadas.
 * - `l:<plan>:<liquidación>`: liquidar meses → se anula la liquidación y el plan vuelve a estar activo.
 * - `t:<tarjeta>:<corte>:<límite>:<días>`: cambio de ciclo de una tarjeta → vuelve al ciclo anterior.
 * - `k:<anterior>`: colchón dicho → vuelve al colchón anterior.
 * - `a:<movimiento>`: entrada o salida de una meta → se escribe el renglón contrario.
 * - `n:<apartado>`: meta creada → se archiva. `x:<apartado>`: meta cerrada → se reabre.
 * - `e:<auditoría>`: meta cambiada → vuelve como estaba.
 * - `i:<regla>:<estado>`: regla de ingreso → vuelve a ese estado.
 * - `u:<nuevo>:<anterior>`: presupuesto fijado o quitado → vuelve el anterior. `j:<ajuste>`: su ajuste del periodo.
 * - `v:<partida>:<valor>`: valor declarado → vuelve el anterior. `w:<partida>:<0|1>`: partida quitada o agregada.
 * - `d:<partida>:<tasa>:<pago>`: tasa y pago de un crédito → vuelven los anteriores (vacío = no se sabía).
 * - `o:<movimiento original>:<estado>`: nota o etiquetas → vuelven como estaban.
 * - `q:<recordatorio>:<estado>`: recordatorio creado, pausado o borrado → vuelve a ese estado.
 * - `f:<foto>`: foto agregada → se borra. `g:<movimiento original>:<foto>`: foto quitada → vuelve.
 * - `b:<cuenta>`: cuenta o persona agregada hablando → se quita (si no tiene más movimientos).
 * Una compra a meses se deshace con su id (anularla anula también el plan y sus cuotas facturadas).
 * El libro nunca se edita: deshacer siempre escribe transacciones nuevas (regla 2).
 */
export function deshacer(ctx: Contexto, token: string): void {
  exigirConsentimiento(ctx);
  enTransaccion(ctx, () => {
    for (const parte of token.split(',')) {
      if (parte === '') continue;
      const [prefijo, a, b, c] = parte.split(':');
      if (prefijo === 'r' && a && b) deshacerCorreccion(ctx, a, b);
      else if (prefijo === 'c' && a) restaurarAnulado(ctx, a);
      else if (prefijo === 'p' && a) deshacerCompromiso(ctx, a);
      else if (prefijo === 'm' && a && b) deshacerPasarAMeses(ctx, a, b);
      else if (prefijo === 'l' && a && b) deshacerLiquidacion(ctx, a, b);
      else if (prefijo === 't' && a) deshacerCicloTarjeta(ctx, parte);
      else if (prefijo === 'k' && a !== undefined) deshacerColchon(ctx, a);
      else if (prefijo === 'a' && a) revertirMovimientoApartado(ctx, a);
      else if (prefijo === 'n' && a) archivar(ctx, a, true);
      else if (prefijo === 'x' && a) archivar(ctx, a, false);
      else if (prefijo === 'e' && a) deshacerCambioApartado(ctx, a);
      else if (prefijo === 'i' && a && b) deshacerRegla(ctx, a, b);
      else if (prefijo === 'u' && a !== undefined) deshacerPresupuesto(ctx, a, b ?? '');
      else if (prefijo === 'j' && a) deshacerAjustePresupuesto(ctx, a);
      else if (prefijo === 'v' && a && b) deshacerValuacion(ctx, a, b);
      else if (prefijo === 'w' && a) archivarPartida(ctx, a, b === '1');
      else if (prefijo === 'd' && a) deshacerCondiciones(ctx, a, b ?? '', c ?? '');
      else if (prefijo === 'o' && a && b) deshacerAnotacion(ctx, a, b);
      else if (prefijo === 'q' && a && b) deshacerRecordatorio(ctx, a, b);
      else if (prefijo === 'f' && a) deshacerAgregarFoto(ctx, a);
      else if (prefijo === 'g' && a && b) deshacerQuitarFoto(ctx, a, b);
      else if (prefijo === 'b' && a) deshacerCuentaDicha(ctx, a);
      else anularMovimiento(ctx, parte);
    }
  });
}
