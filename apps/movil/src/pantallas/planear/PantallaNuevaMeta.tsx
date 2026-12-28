import { useState } from 'react';
import { crearApartado } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import { Boton, espacio, Pantalla, Texto } from '../../ui';
import { conAnuncio, Encabezado, MensajeEnLinea } from '../cuentas/Encabezado';
import { errorDePlan, useFormularioMeta } from './FormularioMeta';
import { BTN_GUARDAR_META, confirmacionMetaNueva, INTRO_NUEVA_META, TITULO_NUEVA_META } from './textos';

/** Plan › Nueva meta: un nombre, cuánto quieres juntar y para cuándo (lo último es opcional). */
export function PantallaNuevaMeta({
  alGuardar,
}: {
  alGuardar: (apartadoId: string, confirmacion: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const f = useFormularioMeta({ hoy: ctx.reloj.hoy(), testID: 'meta-nueva' });
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);

  const guardar = () => {
    const d = f.leer();
    if (typeof d === 'string') return setError(d);
    try {
      const { apartadoId } = crearApartado(
        ctx,
        d.meta === null
          ? { tipo: 'sobre', nombre: d.nombre }
          : {
              tipo: 'meta',
              nombre: d.nombre,
              meta: d.meta,
              ...(d.fechaMeta ? { fechaMeta: d.fechaMeta } : {}),
            },
      );
      refrescar();
      alGuardar(apartadoId, confirmacionMetaNueva(d.nombre));
    } catch (e) {
      setError(errorDePlan(e));
    }
  };

  return (
    <Pantalla
      testID="meta-nueva"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={{ gap: espacio.xl }}
      pie={
        <>
          <MensajeEnLinea texto={error} error testID="meta-nueva-error" />
          <Boton testID="meta-nueva-guardar" etiqueta={BTN_GUARDAR_META} alPresionar={guardar} />
        </>
      }
    >
      <Encabezado titulo={TITULO_NUEVA_META} testID="meta-nueva" />
      <Texto variante="secundario" tono="secundario">
        {INTRO_NUEVA_META}
      </Texto>
      {f.campos}
    </Pantalla>
  );
}
