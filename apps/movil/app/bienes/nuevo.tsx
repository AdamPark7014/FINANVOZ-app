import { useLocalSearchParams, useRouter } from 'expo-router';
import { dejarConfirmacion } from '../../src/pantallas/ajustes/confirmacion';
import { PantallaNuevoBien } from '../../src/pantallas/bienes/PantallaNuevoBien';
import { BarraNativa } from '../../src/ui/navegacion';

/** Cuentas › Agregar un bien o un crédito. `clase=deuda` abre directo en el crédito. */
export default function NuevoBienRuta() {
  const router = useRouter();
  const { clase } = useLocalSearchParams<{ clase?: string }>();
  return (
    <>
      <BarraNativa salida="/cuentas" />
      <PantallaNuevoBien
        claseInicial={clase === 'deuda' ? 'deuda' : 'activo'}
        alGuardar={(confirmacion) => {
          dejarConfirmacion(confirmacion);
          if (router.canGoBack()) router.back();
          else router.replace('/cuentas');
        }}
      />
    </>
  );
}
