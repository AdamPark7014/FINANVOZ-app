import { View } from 'react-native';
import { listarRecordatorios } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import { Fila, Grupo } from '../../ui/componentes/Lista';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { PISTA_HOY, TITULO_HOY } from './textos';

/** Los recordatorios que tocan hoy, en Inicio: se ven aunque el teléfono no deje avisar. */
export function RecordatoriosDeHoy({ alAbrir }: { alAbrir?: (() => void) | undefined }) {
  const deHoy = useVista((ctx) => {
    const hoy = ctx.reloj.hoy();
    return listarRecordatorios(ctx).filter((r) => r.estado === 'activa' && r.proxima === hoy);
  });
  if (deHoy.length === 0) return null;
  return (
    <SeccionAbierta titulo={TITULO_HOY} testID="inicio-recordatorios">
      <Grupo>
        {deHoy.map((r) => (
          <View key={r.id}>
            <Fila
              testID={`recordatorio-hoy-${r.id}`}
              icono="campana"
              familia="antojos"
              titulo={r.texto}
              {...(alAbrir ? { alPresionar: alAbrir, pista: PISTA_HOY } : {})}
            />
          </View>
        ))}
      </Grupo>
    </SeccionAbierta>
  );
}
