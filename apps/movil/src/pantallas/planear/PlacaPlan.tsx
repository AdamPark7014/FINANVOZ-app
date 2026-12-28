import { useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { pronosticar } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  espacio,
  etiquetaHablada,
  FUENTE,
  golpe,
  heroeDia,
  margenPantalla,
  OBJETIVO_TACTIL_MIN,
  useTema,
} from '../../ui';
import { GraficaPlaca } from '../../ui/componentes/GraficaPlaca';
import { LecturaPlaca, LeyendaPlaca, PlacaSeccion } from '../navegacion/PlacaSeccion';
import {
  ETIQUETA_PRONOSTICO,
  eventosDelDia,
  lecturaPronostico,
  NOTA_APROXIMADO,
  NOTA_ESTIMADO,
  partesPronostico,
  PISTA_PRONOSTICO,
  PLAZOS,
} from './textos';

/**
 * La placa de Plan: cómo iría tu dinero en 30, 60 o 90 días (`pronosticar`, E20). Todo lo de hoy en adelante es estimado
 * y se dibuja punteado; la franja va del caso más apretado al más holgado.
 */
export function PlacaPlan() {
  const { esquema } = useTema();
  const h = heroeDia[esquema];
  const { width } = useWindowDimensions();
  const [plazo, setPlazo] = useState<(typeof PLAZOS)[number]>(30);
  const [elegido, setElegido] = useState<number | null>(null);
  const { ctx, version } = useSesion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
  const p = useMemo(() => pronosticar(ctx, plazo), [ctx, version, plazo]);
  const lectura = lecturaPronostico(p, elegido);
  const eventos = eventosDelDia(p, elegido);
  return (
    <PlacaSeccion partes={partesPronostico(p)} testIDTitulo="planear-titulo">
      <View style={{ gap: espacio.s }}>
        <LecturaPlaca {...lectura} testID="pronostico-lectura" />
        <View style={{ marginHorizontal: -10 }}>
          <GraficaPlaca
            testID="pronostico-grafica"
            ancho={width - margenPantalla * 2 + 20}
            dias={p.dias + 1}
            indiceHoy={0}
            series={[{ clave: 'base', desde: 0, puntos: p.escenarios.base.serie, tipo: 'estimado' }]}
            franja={{ alta: p.escenarios.optimista.serie, baja: p.escenarios.conservador.serie }}
            elegido={elegido}
            alElegir={setElegido}
            etiqueta={ETIQUETA_PRONOSTICO}
            pista={PISTA_PRONOSTICO}
            valorHablado={etiquetaHablada([lectura.hablado, ...eventos.map((e) => e.texto)].join('. '))}
          />
        </View>
        {eventos.length > 0 ? (
          <View testID="pronostico-eventos" style={{ gap: 2 }}>
            {eventos.map((e) => (
              <Text
                key={e.clave}
                accessibilityLabel={etiquetaHablada(e.texto)}
                style={{ fontFamily: FUENTE, fontSize: 15, lineHeight: 21, color: h.texto }}
              >
                {e.texto}
              </Text>
            ))}
          </View>
        ) : (
          <LeyendaPlaca
            items={[
              { texto: 'Lo más probable', tipo: 'estimado' },
              { texto: 'Entre apretado y holgado', tipo: 'franja' },
            ]}
          />
        )}
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Hasta cuándo"
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}
      >
        {PLAZOS.map((d) => {
          const activo = d === plazo;
          return (
            <Pressable
              key={d}
              testID={`pronostico-${d}`}
              onPress={() => {
                golpe('eleccion');
                setElegido(null);
                setPlazo(d);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
              accessibilityLabel={etiquetaHablada(`${d} días`)}
              style={({ pressed }) => ({
                minHeight: OBJETIVO_TACTIL_MIN,
                paddingHorizontal: espacio.l,
                borderRadius: OBJETIVO_TACTIL_MIN / 2,
                borderWidth: 1,
                borderColor: activo ? h.texto : h.linea,
                backgroundColor: activo ? h.texto : 'transparent',
                justifyContent: 'center',
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: FUENTE,
                  fontSize: 15,
                  lineHeight: 20,
                  fontWeight: activo ? '600' : '400',
                  color: activo ? h.fondo : h.texto,
                }}
              >
                {`${d} días`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text
        testID="pronostico-nota"
        style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}
      >
        {p.suficiente ? NOTA_ESTIMADO : NOTA_APROXIMADO}
      </Text>
    </PlacaSeccion>
  );
}
