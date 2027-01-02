import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { View } from 'react-native';
import { listarPagosFijos } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import { Boton, Cifra, EstadoVacio, Pantalla } from '../../ui';
import { capitalizar, describirRegla } from '../onboarding/pagos-fijos';
import { Fila, Grupo, IconoFila } from '../../ui/componentes/Lista';
import { CuadroFecha, LADO_CUADRO_FECHA } from './CuadroFecha';
import { Encabezado } from './Encabezado';
import {
  BTN_AGREGAR_PAGO_FIJO,
  etiquetaFila,
  INTRO_PAGOS_FIJOS,
  PISTA_ABRIR_COMPROMISO,
  PISTA_AGREGAR_PAGO_FIJO,
  TEXTO_PAGOS_FIJOS_VACIO,
  textoProximoPago,
  TITULO_PAGOS_FIJOS,
} from './textos';

/**
 * Cuentas › Compromisos › Ver todos tus pagos fijos: la lista completa (también los anuales y los que caen en más
 * de 30 días), cada uno tocable para cambiar su monto o quitarlo, y «Agregar pago fijo».
 */
export function PantallaPagosFijos({
  alVolver,
  alAgregar,
  alAbrir,
}: {
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  alAgregar: () => void;
  alAbrir: (programadoId: string) => void;
}) {
  const pagos = useVista(listarPagosFijos);
  const agregar = (
    <Boton
      testID="pagos-fijos-agregar"
      etiqueta={BTN_AGREGAR_PAGO_FIJO}
      pista={PISTA_AGREGAR_PAGO_FIJO}
      alPresionar={alAgregar}
    />
  );
  return (
    <Pantalla
      testID="pagos-fijos"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      // Sin pagos, el botón va junto a la invitación (como en Tandas y Personas); con la lista, fijo abajo.
      {...(pagos.length > 0 ? { pie: agregar } : {})}
    >
      <Encabezado
        placa={{ bajada: INTRO_PAGOS_FIJOS }}
        titulo={TITULO_PAGOS_FIJOS}
        {...(alVolver ? { alVolver } : {})}
        testID="pagos-fijos"
      />
      {pagos.length === 0 ? (
        <EstadoVacio icono="calendario" texto={TEXTO_PAGOS_FIJOS_VACIO} testID="pagos-fijos-vacio">
          {agregar}
        </EstadoVacio>
      ) : (
        <View accessibilityRole="list" testID="pagos-fijos-lista">
          <Grupo sangria={pagos.some((p) => p.proxima) ? LADO_CUADRO_FECHA : true}>
            {pagos.map((p) => {
              const titulo = capitalizar(p.concepto);
              const regla = describirRegla(p.regla);
              const proximo = textoProximoPago(p.proxima);
              return (
                <View key={p.id} role="listitem" testID={`pago-fijo-${p.id}`}>
                  <Fila
                    testID={`pago-fijo-${p.id}-abrir`}
                    titulo={titulo}
                    apoyo={p.proxima ? capitalizar(regla) : `${capitalizar(regla)} · ${proximo}`}
                    inicio={p.proxima ? <CuadroFecha fecha={p.proxima} /> : <IconoFila icono="calendario" />}
                    etiquetaAccesible={etiquetaFila({
                      titulo,
                      subtitulo: `${regla}. ${proximo}`,
                      contexto: 'Apartas',
                      centavos: p.monto,
                    })}
                    pista={PISTA_ABRIR_COMPROMISO}
                    alPresionar={() => alAbrir(p.id)}
                    derecha={
                      <Cifra
                        centavos={p.monto}
                        contexto={`${titulo}, ${regla}`}
                        testID={`pago-fijo-${p.id}-monto`}
                      />
                    }
                  />
                </View>
              );
            })}
          </Grupo>
        </View>
      )}
    </Pantalla>
  );
}
