import { useRouter } from 'expo-router';
import { Platform } from 'react-native';
import { abrirArqueo } from '../src/pantallas/arqueo';
import type { Destino } from '../src/pantallas/buscar/indice';
import { PantallaBuscar } from '../src/pantallas/buscar/PantallaBuscar';
import { abrirMeAlcanza } from '../src/pantallas/me-alcanza';
import { paramsDeDetalle } from '../src/pantallas/principal';
import { funcionesPlan } from '../src/servicios';
import { useSesion, useVista } from '../src/sesion/ProveedorSesion';
import { usePlanTienda } from '../src/suscripciones/ProveedorPlan';
import { BarraNativa } from '../src/ui/navegacion';

/** Buscador de toda la app: se abre con la lupa de Inicio y de Plan. */
export default function Buscar() {
  const router = useRouter();
  const { nube } = useSesion();
  const { compras } = usePlanTienda();
  const plus = useVista(funcionesPlan);
  const hayTienda = compras !== null;
  const abrir = (destino: Destino) => {
    // Estas dos limpian lo que hubiera quedado pendiente de otra consulta.
    if (destino === '/arqueo') abrirArqueo(router);
    else if (destino === '/me-alcanza') abrirMeAlcanza(router);
    else router.push(destino as Parameters<typeof router.push>[0]);
  };
  return (
    <>
      <BarraNativa salida="/hoy" placa />
      <PantallaBuscar
        disponibles={{
          compartidos: nube !== null,
          deducciones: plus.deducciones || hayTienda,
          meAlcanza: plus.meAlcanza || hayTienda,
          android: Platform.OS === 'android',
        }}
        alAbrir={abrir}
        alVerMovimiento={(id) => router.navigate({ pathname: '/movimientos', params: paramsDeDetalle(id) })}
      />
    </>
  );
}
