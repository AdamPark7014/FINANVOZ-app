import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { ritmoDelMes, totalesDelMes } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import { espacio, margenPantalla } from '../../ui';
import { GraficaPlaca, type SerieGrafica } from '../../ui/componentes/GraficaPlaca';
import { LecturaPlaca, LeyendaPlaca, PlacaSeccion } from '../navegacion/PlacaSeccion';
import { partesTotalesMes } from '../principal/textos';
import { ETIQUETA_RITMO, lecturaRitmo, PISTA_RITMO } from './textos';

/** La placa de Análisis: lo que salió y entró en el mes, y cómo va contra el mes pasado. */
export function PlacaAnalisis() {
  const { width } = useWindowDimensions();
  const totales = useVista(totalesDelMes);
  const ritmo = useVista(ritmoDelMes);
  const [elegido, setElegido] = useState<number | null>(null);
  const lectura = lecturaRitmo(ritmo, elegido);
  // Con un solo día de gasto y sin mes pasado, la gráfica sería un punto: la frase de arriba ya lo dice todo.
  const diasConGasto = ritmo.actual.filter((v, i) => v !== (ritmo.actual[i - 1] ?? 0)).length;
  const hayGasto = diasConGasto > 1 || ritmo.anterior !== null;
  const series: SerieGrafica[] = [
    ...(ritmo.anterior
      ? [{ clave: 'anterior', desde: 0, puntos: ritmo.anterior, tipo: 'referencia' as const }]
      : []),
    { clave: 'actual', desde: 0, puntos: ritmo.actual, tipo: 'hecho' as const },
  ];
  return (
    <PlacaSeccion partes={partesTotalesMes(totales)} testIDTitulo="movimientos-titulo">
      {hayGasto ? (
        <View style={{ gap: espacio.s }}>
          <LecturaPlaca {...lectura} testID="ritmo-lectura" />
          <View style={{ marginHorizontal: -10 }}>
            <GraficaPlaca
              testID="ritmo-grafica"
              ancho={width - margenPantalla * 2 + 20}
              dias={ritmo.dias}
              indiceHoy={ritmo.indiceHoy}
              series={series}
              elegido={elegido}
              alElegir={setElegido}
              etiqueta={ETIQUETA_RITMO}
              pista={PISTA_RITMO}
              valorHablado={lectura.hablado}
            />
          </View>
          {ritmo.anterior ? (
            <LeyendaPlaca
              items={[
                { texto: capital(ritmo.mes), tipo: 'hecho' },
                { texto: capital(ritmo.mesAnterior), tipo: 'referencia' },
              ]}
            />
          ) : null}
        </View>
      ) : null}
    </PlacaSeccion>
  );
}

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
