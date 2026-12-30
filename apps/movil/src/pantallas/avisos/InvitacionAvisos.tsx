import { useEffect, useState } from 'react';
import { gruposAbiertos, listarTarjetas } from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, Tarjeta, Texto } from '../../ui';
import { useNotificaciones, type PermisoAvisos } from './notificaciones';
import {
  BTN_INVITACION_AVISOS_NO,
  BTN_INVITACION_AVISOS_SI,
  CUERPO_INVITACION_AVISOS,
  CUERPO_INVITACION_COMPARTIDO,
  etiquetaAccesibleInvitacionAvisos,
  PISTA_INVITACION_AVISOS_NO,
  PISTA_INVITACION_AVISOS_SI,
  TITULO_INVITACION_AVISOS,
  TITULO_INVITACION_COMPARTIDO,
} from './textos';

/** "Ahora no" vale hasta cerrar la app: la invitación vuelve a salir la próxima vez, nunca dos veces seguidas. */
let descartadaEnSesion = false;

/** Solo para pruebas. */
export function reiniciarInvitacionAvisos() {
  descartadaEnSesion = false;
}

/**
 * Pide el permiso de avisos con amabilidad (`02 §1`): solo cuando ya hay una tarjeta y nunca se ha preguntado,
 * primero explica para qué es y el diálogo del sistema sale solo si la persona dice que sí. En Gastos compartidos
 * (`para="compartido"`) sale cuando ya hay un grupo abierto y esta build recibe avisos.
 */
export function InvitacionAvisos({ para = 'tarjetas' }: { para?: 'tarjetas' | 'compartido' }) {
  const notificaciones = useNotificaciones();
  const { refrescar } = useSesion();
  const conPush = notificaciones?.push !== undefined;
  const hayMotivo = useVista((ctx) =>
    para === 'tarjetas' ? listarTarjetas(ctx).length > 0 : conPush && gruposAbiertos(ctx).length > 0,
  );
  const titulo = para === 'tarjetas' ? TITULO_INVITACION_AVISOS : TITULO_INVITACION_COMPARTIDO;
  const cuerpo = para === 'tarjetas' ? CUERPO_INVITACION_AVISOS : CUERPO_INVITACION_COMPARTIDO;
  const [permiso, setPermiso] = useState<PermisoAvisos | null>(null);
  const [oculta, setOculta] = useState(descartadaEnSesion);

  useEffect(() => {
    if (!notificaciones || !hayMotivo) return;
    let vigente = true;
    notificaciones
      .permiso()
      .then((p) => vigente && setPermiso(p))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [notificaciones, hayMotivo]);

  if (!notificaciones || !hayMotivo || oculta || permiso !== 'sin_preguntar') return null;
  return (
    <Tarjeta testID="invitacion-avisos" accionesAnidadas>
      <Texto variante="cuerpoFuerte" testID="invitacion-avisos-titulo" importantForAccessibility="no">
        {titulo}
      </Texto>
      <Texto
        variante="secundario"
        tono="secundario"
        testID="invitacion-avisos-cuerpo"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={etiquetaAccesibleInvitacionAvisos(titulo, cuerpo)}
      >
        {cuerpo}
      </Texto>
      <Boton
        etiqueta={BTN_INVITACION_AVISOS_SI}
        testID="invitacion-avisos-si"
        pista={PISTA_INVITACION_AVISOS_SI}
        alPresionar={() => {
          setOculta(true);
          notificaciones
            .pedirPermiso()
            .then((p) => {
              setPermiso(p);
              // La sincronización corre al subir la versión.
              refrescar();
            })
            .catch(() => undefined);
        }}
      />
      <Boton
        etiqueta={BTN_INVITACION_AVISOS_NO}
        variante="texto"
        testID="invitacion-avisos-no"
        pista={PISTA_INVITACION_AVISOS_NO}
        alPresionar={() => {
          descartadaEnSesion = true;
          setOculta(true);
        }}
      />
    </Tarjeta>
  );
}
