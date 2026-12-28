import { useRouter } from 'expo-router';
import { PantallaReporte } from '../src/pantallas/reporte/PantallaReporte';
import { BarraNativa } from '../src/ui/navegacion';

/** Análisis → Reporte de un periodo. */
export default function ReporteRuta() {
  const router = useRouter();
  return (
    <>
      <BarraNativa salida="/movimientos" placa />
      <PantallaReporte
        alVerMovimientos={(periodo) => router.navigate({ pathname: '/movimientos', params: periodo })}
      />
    </>
  );
}
