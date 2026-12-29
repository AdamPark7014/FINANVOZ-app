import { useRouter } from 'expo-router';
import { useConfirmacionAlVolver } from '../src/pantallas/ajustes/confirmacion';
import { PantallaDeudas } from '../src/pantallas/deudas/PantallaDeudas';
import { BarraNativa } from '../src/ui/navegacion';

const RUTA = { tarjeta: '/tarjetas/[id]', persona: '/persona/[id]', credito: '/bienes/[id]' } as const;

/** Plan › Salir de deudas: comparar las dos formas de pagarlas. */
export default function DeudasRuta() {
  const router = useRouter();
  // Al volver de agregar un crédito, la lista ya lo enseña: la confirmación no debe salir después en otra pestaña.
  useConfirmacionAlVolver(() => {});
  return (
    <>
      <BarraNativa salida="/planear" placa />
      <PantallaDeudas
        alAbrirDeuda={(d) => router.push({ pathname: RUTA[d.tipo], params: { id: d.id } })}
        alAgregarCredito={() => router.push({ pathname: '/bienes/nuevo', params: { clase: 'deuda' } })}
      />
    </>
  );
}
