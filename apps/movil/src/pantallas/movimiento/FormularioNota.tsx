import { useState } from 'react';
import { View } from 'react-native';
import {
  anotacionesDe,
  anotarMovimiento,
  listarEtiquetas,
  mensajeError,
  type MovimientoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, CampoTexto, espacio, Texto } from '../../ui';
import { AccionPildora } from '../../ui/componentes/Lista';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { useAvisoRegistro } from '../principal/useAvisoRegistro';
import {
  AYUDA_ETIQUETA,
  BTN_AGREGAR,
  BTN_CANCELAR,
  BTN_GUARDAR,
  EJEMPLO_ETIQUETA,
  EJEMPLO_NOTA,
  ETIQUETA_ETIQUETAS,
  ETIQUETA_NOTA,
  ETIQUETA_NUEVA,
  ETIQUETA_USADAS,
  MENSAJE_ANOTADO,
} from './textos';

const MAX_SUGERIDAS = 6;

/** Nota y etiquetas de un movimiento; no cambian su monto ni su categoría. */
export function FormularioNota({ m, alTerminar }: { m: MovimientoVista; alTerminar: () => void }) {
  const { ctx } = useSesion();
  const avisar = useAvisoRegistro();
  const usadas = useVista(listarEtiquetas);
  const [inicial] = useState(() => anotacionesDe(ctx, m.id));
  const [nota, setNota] = useState(inicial.nota ?? '');
  const [etiquetas, setEtiquetas] = useState<readonly string[]>(inicial.etiquetas);
  const [nueva, setNueva] = useState('');
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const sugeridas = usadas
    .map((u) => u.etiqueta)
    .filter((e) => !etiquetas.includes(e))
    .slice(0, MAX_SUGERIDAS);

  // Lo escrito sin tocar «Agregar» también cuenta al guardar.
  const conNueva = nueva.trim() === '' ? etiquetas : [...etiquetas, nueva.trim()];
  const guardar = () => {
    try {
      const { deshacer } = anotarMovimiento(ctx, m.id, { nota, etiquetas: conNueva });
      avisar(MENSAJE_ANOTADO, deshacer);
      alTerminar();
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  return (
    <View testID={`nota-${m.id}`} style={{ gap: espacio.m }}>
      <CampoTexto
        testID="campo-nota"
        etiqueta={ETIQUETA_NOTA}
        ejemplo={EJEMPLO_NOTA}
        valor={nota}
        alCambiar={setNota}
        nativo={{ multiline: true, maxLength: 500 }}
      />
      {etiquetas.length > 0 ? (
        <View accessibilityLabel={ETIQUETA_ETIQUETAS} style={ENVOLVER}>
          {etiquetas.map((e) => (
            <AccionPildora
              key={e}
              testID={`etiqueta-quitar-${e}`}
              icono="cerrar"
              etiqueta={`#${e}`}
              etiquetaAccesible={`Quitar la etiqueta ${e}`}
              alPresionar={() => setEtiquetas(etiquetas.filter((x) => x !== e))}
            />
          ))}
        </View>
      ) : null}
      <CampoTexto
        testID="campo-etiqueta"
        etiqueta={ETIQUETA_NUEVA}
        ejemplo={EJEMPLO_ETIQUETA}
        ayuda={AYUDA_ETIQUETA}
        valor={nueva}
        alCambiar={setNueva}
        nativo={{ maxLength: 30, autoCapitalize: 'none' }}
        alEnviar={() => {
          setEtiquetas(conNueva);
          setNueva('');
        }}
      />
      {nueva.trim() !== '' ? (
        <View style={ENVOLVER}>
          <AccionPildora
            testID="etiqueta-agregar"
            icono="mas"
            etiqueta={BTN_AGREGAR}
            etiquetaAccesible={`${BTN_AGREGAR} la etiqueta ${nueva.trim()}`}
            alPresionar={() => {
              setEtiquetas(conNueva);
              setNueva('');
            }}
          />
        </View>
      ) : null}
      {sugeridas.length > 0 ? (
        <View style={{ gap: espacio.s }}>
          <Texto variante="secundario" tono="secundario">
            {ETIQUETA_USADAS}
          </Texto>
          <View style={ENVOLVER}>
            {sugeridas.map((e) => (
              <AccionPildora
                key={e}
                testID={`etiqueta-usar-${e}`}
                icono="mas"
                etiqueta={`#${e}`}
                etiquetaAccesible={`${BTN_AGREGAR} la etiqueta ${e}`}
                alPresionar={() => setEtiquetas([...etiquetas, e])}
              />
            ))}
          </View>
        </View>
      ) : null}
      <MensajeEnLinea texto={error} error testID="nota-error" />
      <Boton testID="nota-guardar" etiqueta={BTN_GUARDAR} alPresionar={guardar} />
      <Boton testID="nota-cancelar" etiqueta={BTN_CANCELAR} variante="texto" alPresionar={alTerminar} />
    </View>
  );
}

const ENVOLVER = { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s } as const;
