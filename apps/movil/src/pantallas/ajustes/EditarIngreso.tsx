import { useState } from 'react';
import { obtenerAjustes } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import { Boton, Pantalla } from '../../ui';
import { ERROR_GUARDAR, MensajeError } from '../onboarding/componentes';
import { CONTENIDO_CON_PLACA, PlacaDetalle } from '../navegacion/PlacaDetalle';
import { CamposIngreso, MontoIngreso, useFormularioIngreso } from './FormularioIngreso';
import {
  ETIQUETA_GUARDAR,
  ETIQUETA_VOLVER,
  INTRO_EDITAR,
  mensajeIngresoGuardado,
  PISTA_GUARDAR,
  PISTA_VOLVER,
  TITULO_EDITAR,
} from './ingreso-textos';
import { valoresDeIngreso } from './ingreso';

/**
 * Ajustes › Ingreso (`02 §12`, incluye el modo ingreso variable): las preguntas de O3 con lo que ya está guardado.
 * Al guardar entrega la confirmación ya redactada a quien la abrió.
 */
export function EditarIngreso({
  alVolver,
  alGuardar,
}: {
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  alGuardar: (confirmacion: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const hoy = ctx.reloj.hoy();
  const formulario = useFormularioIngreso(hoy, () => valoresDeIngreso(obtenerAjustes(ctx), hoy));
  const [error, setError] = useState<string | null>(null);

  const guardar = () => {
    try {
      formulario.guardar(ctx);
    } catch {
      setError(ERROR_GUARDAR);
      return;
    }
    refrescar();
    alGuardar(mensajeIngresoGuardado(formulario.variable, formulario.proximo));
  };

  return (
    <Pantalla
      testID="editar-ingreso"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      pie={
        <Boton
          testID="editar-ingreso-guardar"
          etiqueta={ETIQUETA_GUARDAR}
          pista={PISTA_GUARDAR}
          deshabilitado={!formulario.completo}
          alPresionar={guardar}
        />
      }
    >
      {alVolver ? (
        <Boton
          testID="editar-ingreso-volver"
          variante="texto"
          ancho="contenido"
          etiqueta={ETIQUETA_VOLVER}
          pista={PISTA_VOLVER}
          alPresionar={alVolver}
        />
      ) : null}
      <PlacaDetalle
        titulo={TITULO_EDITAR}
        testIDTitulo="editar-ingreso-titulo"
        bajada={INTRO_EDITAR}
        testIDBajada="editar-ingreso-intro"
      >
        <MontoIngreso formulario={formulario} prefijo="editar-ingreso" enPlaca />
      </PlacaDetalle>
      <CamposIngreso montoAparte formulario={formulario} prefijo="editar-ingreso" />
      <MensajeError texto={error} />
    </Pantalla>
  );
}
