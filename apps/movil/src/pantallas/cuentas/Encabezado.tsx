import type { ReactNode } from 'react';
import { Boton, Texto } from '../../ui';
import { anunciar } from '../../ui/anunciar';
import { PlacaDetalle } from '../navegacion/PlacaDetalle';
import { ETIQUETA_VOLVER, PISTA_VOLVER_CUENTAS } from './textos';
import { ESTILO_TITULO_PANTALLA } from '../../ui/componentes/Lista';

/** «Volver» arriba y el título como encabezado, igual en todas las pantallas que salen de Cuentas. */
export function Encabezado({
  titulo,
  alVolver,
  testID,
  pistaVolver = PISTA_VOLVER_CUENTAS,
  placa,
  children,
}: {
  titulo: string;
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  testID: string;
  pistaVolver?: string;
  /** El título va sobre la placa oscura (la ruta usa `BarraNativa placa`) y `children` queda dentro de ella. */
  placa?: true | { bajada?: string | null; bajadaHablada?: string; marca?: ReactNode };
  children?: ReactNode;
}) {
  return (
    <>
      {alVolver ? (
        <Boton
          testID={`${testID}-volver`}
          variante="texto"
          ancho="contenido"
          etiqueta={ETIQUETA_VOLVER}
          pista={pistaVolver}
          alPresionar={alVolver}
        />
      ) : null}
      {placa ? (
        <PlacaDetalle
          titulo={titulo}
          testIDTitulo={`${testID}-titulo`}
          testIDBajada={`${testID}-subtitulo`}
          {...(placa === true ? {} : placa)}
        >
          {children}
        </PlacaDetalle>
      ) : (
        <>
          <Texto
            variante="titulo"
            testID={`${testID}-titulo`}
            accessibilityRole="header"
            style={ESTILO_TITULO_PANTALLA}
          >
            {titulo}
          </Texto>
          {children}
        </>
      )}
    </>
  );
}

/** Error o confirmación en línea: TalkBack lo lee por la región viva y VoiceOver por `anunciar`. */
export function MensajeEnLinea({
  texto,
  error,
  testID,
}: {
  texto: string | null;
  error: boolean;
  testID: string;
}) {
  if (!texto) return null;
  return (
    <Texto
      variante="secundario"
      tono={error ? 'faltante' : 'acento'}
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      importantForAccessibility="yes"
      testID={testID}
    >
      {texto}
    </Texto>
  );
}

/** Fija el mensaje y lo anuncia en iPhone (VoiceOver no lee regiones vivas). */
export function conAnuncio(fijar: (texto: string | null) => void): (texto: string | null) => void {
  return (texto) => {
    fijar(texto);
    if (texto) anunciar(texto);
  };
}
