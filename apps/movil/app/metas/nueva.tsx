import { useRouter } from 'expo-router';
import { PantallaNuevaMeta } from '../../src/pantallas/planear/PantallaNuevaMeta';
import { BarraNativa } from '../../src/ui/navegacion';

/** Plan › Nueva meta: al guardar abre la meta, para apartar lo primero ahí mismo. */
export default function NuevaMetaRuta() {
  const router = useRouter();
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaNuevaMeta alGuardar={(id) => router.replace({ pathname: '/metas/[id]', params: { id } })} />
    </>
  );
}
