import { useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  anotacionesDe,
  fotosDe,
  mensajeError,
  partesDelGasto,
  quitarFoto,
  type FotoVista,
  type MovimientoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, espacio, formatearCentavos, heroeDia, radio, useTema } from '../../ui';
import { DatoFila } from '../../ui/componentes/Lista';
import { useMostrarAviso } from '../principal/ProveedorAvisos';
import { useAvisoRegistro } from '../principal/useAvisoRegistro';
import {
  BTN_CERRAR,
  BTN_QUITAR_FOTO,
  ETIQUETA_ETIQUETAS,
  ETIQUETA_NOTA,
  etiquetaFoto,
  MENSAJE_FOTO_QUITADA,
  PISTA_FOTO,
} from './textos';

/** Lo que la persona le agregó a un movimiento: sus partes por categoría, la nota, las etiquetas y las fotos. */
export function DatosAgregados({ m }: { m: MovimientoVista }) {
  const { ctx } = useSesion();
  const { c } = useTema();
  const { nota, etiquetas } = useVista((x) => anotacionesDe(x, m.id));
  const partes = useVista((x) => (m.tipo === 'gasto' ? partesDelGasto(x, m.id) : []));
  const fotos = useVista((x) => fotosDe(x, m.id));
  const [abierta, setAbierta] = useState<FotoVista | null>(null);
  const avisar = useAvisoRegistro();
  const mostrar = useMostrarAviso();
  if (partes.length < 2 && nota === null && etiquetas.length === 0 && fotos.length === 0) return null;
  return (
    <View testID={`agregado-${m.id}`} style={{ gap: espacio.s }}>
      {partes.length > 1
        ? partes.map((p) => (
            <DatoFila key={p.categoria} etiqueta={p.nombre} valor={formatearCentavos(p.monto)} />
          ))
        : null}
      {nota !== null ? <DatoFila etiqueta={ETIQUETA_NOTA} valor={nota} /> : null}
      {etiquetas.length > 0 ? (
        <DatoFila etiqueta={ETIQUETA_ETIQUETAS} valor={etiquetas.map((e) => `#${e}`).join('  ')} />
      ) : null}
      {fotos.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: espacio.s, marginTop: espacio.xs }}>
          {fotos.map((f, i) => (
            <Pressable
              key={f.id}
              testID={`foto-${f.id}`}
              onPress={() => setAbierta(f)}
              accessibilityRole="button"
              accessibilityLabel={etiquetaFoto(i + 1, fotos.length)}
              accessibilityHint={PISTA_FOTO}
              style={({ pressed }) => ({ minHeight: 96, opacity: pressed ? 0.7 : 1 })}
            >
              <Image
                source={{ uri: f.uri }}
                resizeMode="cover"
                style={{
                  width: 72,
                  height: 96,
                  borderRadius: radio.m,
                  borderWidth: 1,
                  borderColor: c.borde,
                  backgroundColor: c.superficieAlterna,
                }}
              />
            </Pressable>
          ))}
        </View>
      ) : null}
      {abierta ? (
        <FotoGrande
          foto={abierta}
          alCerrar={() => setAbierta(null)}
          alQuitar={() => {
            setAbierta(null);
            try {
              avisar(MENSAJE_FOTO_QUITADA, quitarFoto(ctx, abierta.id).deshacer);
            } catch (e) {
              mostrar({ mensaje: mensajeError(e) });
            }
          }}
        />
      ) : null}
    </View>
  );
}

function FotoGrande({
  foto,
  alCerrar,
  alQuitar,
}: {
  foto: FotoVista;
  alCerrar: () => void;
  alQuitar: () => void;
}) {
  const { c } = useTema();
  return (
    <Modal visible animationType="fade" onRequestClose={alCerrar} statusBarTranslucent>
      <SafeAreaView
        testID="foto-grande"
        accessibilityViewIsModal
        style={{ flex: 1, backgroundColor: c.fondo, padding: espacio.l, gap: espacio.m }}
      >
        <Image
          source={{ uri: foto.uri }}
          resizeMode="contain"
          accessibilityLabel={etiquetaFoto(1, 1)}
          style={{ flex: 1, borderRadius: radio.l, backgroundColor: heroeDia.claro.fondo }}
        />
        <Boton testID="foto-cerrar" etiqueta={BTN_CERRAR} alPresionar={alCerrar} />
        <Boton testID="foto-quitar" etiqueta={BTN_QUITAR_FOTO} variante="texto" alPresionar={alQuitar} />
      </SafeAreaView>
    </Modal>
  );
}
