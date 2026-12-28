import type { Centavos } from '@cartera/core';
import { useMemo, useState, type ReactNode } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { pronosticar, simularCambio, type CambioSimulado, type Simulacion } from '../../servicios';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  CampoMonto,
  CampoTexto,
  espacio,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  heroeDia,
  margenPantalla,
  Pantalla,
  Tarjeta,
  Texto,
  useTema,
} from '../../ui';
import { GraficaPlaca } from '../../ui/componentes/GraficaPlaca';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { LecturaPlaca, LeyendaPlaca, PlacaSeccion } from '../navegacion/PlacaSeccion';
import { GrupoChips } from '../principal/Chip';
import {
  AYUDA_TASA,
  DIAS,
  ETIQUETA_CREDITO,
  ETIQUETA_CUAL_PAGO,
  ETIQUETA_CUANTO,
  ETIQUETA_GRAFICA,
  ETIQUETA_MESES,
  ETIQUETA_OTRO_INGRESO,
  ETIQUETA_OTRO_PAGO,
  ETIQUETA_TASA,
  ETIQUETA_TIPO,
  FALTA_MONTO,
  faltaPara,
  lecturaDia,
  LEYENDA_CAMBIO,
  LEYENDA_COMO_VAS,
  mensajeNoSimulado,
  NOTA,
  NOTA_APROXIMADA,
  OPCIONES_CUANTO,
  OPCIONES_TIPO,
  pagosQueVienen,
  partesComoVas,
  partesSimulacion,
  PISTA_GRAFICA,
  tasaEnBp,
  tipoInicial,
  TITULO,
  type Tipo,
} from './textos';

type Resultado =
  { readonly simulacion: Simulacion } | { readonly simulacion: null; readonly mensaje: string };

/**
 * «¿Qué pasa si…?»: mueve un gasto, un pago, el ingreso o un crédito y dibuja a dónde llegas contra como vas
 * (`simularCambio`, E20). No escribe nada; todo es estimado y así se dice y se dibuja.
 */
export function PantallaSimulador() {
  const h = heroeDia[useTema().esquema];
  const { width } = useWindowDimensions();
  const { ctx, version } = useSesion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
  const antes = useMemo(() => pronosticar(ctx, DIAS), [ctx, version]);
  const pagos = useMemo(() => pagosQueVienen(antes), [antes]);
  const [tipo, setTipo] = useState<Tipo>(() => tipoInicial(antes));
  const [cuanto, setCuanto] = useState({ gasto: '-1000', ingreso: '1000', pago: '-10000' });
  const [otro, setOtro] = useState<Centavos | null>(null);
  const [pago, setPago] = useState<string | null>(pagos[0] ?? null);
  const [credito, setCredito] = useState<Centavos | null>(null);
  const [meses, setMeses] = useState('12');
  const [tasa, setTasa] = useState('');
  const [elegido, setElegido] = useState<number | null>(null);

  const r = useMemo((): Resultado => {
    const falta = (mensaje: string): Resultado => ({ simulacion: null, mensaje });
    let cambio: CambioSimulado;
    if (tipo === 'credito') {
      const bp = tasaEnBp(tasa);
      if (credito === null || bp === null || !/^\d{1,3}$/.test(meses.trim())) return falta(faltaPara(tipo));
      cambio = { tipo, monto: credito, meses: Number(meses), tasaAnualBp: bp };
    } else {
      const valor = cuanto[tipo];
      if (tipo === 'gasto') {
        cambio = { tipo: 'gasto_diario', bp: Number(valor) };
      } else {
        if (valor === 'otro' && otro === null) return falta(FALTA_MONTO);
        const nuevo = valor === 'otro' && otro !== null ? { monto: otro } : { bp: Number(valor) };
        if (tipo === 'ingreso') cambio = { tipo, nuevo };
        else if (pago === null) return falta(faltaPara(tipo));
        else cambio = { tipo, concepto: pago, nuevo };
      }
    }
    try {
      return { simulacion: simularCambio(ctx, cambio, DIAS) };
    } catch (e) {
      return falta(mensajeNoSimulado(e, tipo));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
  }, [ctx, version, tipo, cuanto, otro, pago, credito, meses, tasa]);

  const s = r.simulacion;
  const lectura = lecturaDia(antes, s?.despues ?? null, elegido);
  const serie = (p: Simulacion['antes']) => p.escenarios.base.serie;
  return (
    <Pantalla
      testID="pantalla-simulador"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaSeccion
        titulo={TITULO}
        partes={s ? partesSimulacion(s) : partesComoVas(antes)}
        testIDTitulo="simulador-resultado"
        testIDNombre="simulador-titulo"
      >
        <View style={{ gap: espacio.s }}>
          <LecturaPlaca {...lectura} testID="simulador-lectura" />
          <View style={{ marginHorizontal: -10 }}>
            <GraficaPlaca
              testID="simulador-grafica"
              ancho={width - margenPantalla * 2 + 20}
              dias={DIAS + 1}
              indiceHoy={0}
              series={[
                ...(s
                  ? [{ clave: 'antes', desde: 0, puntos: serie(antes), tipo: 'referencia' as const }]
                  : []),
                { clave: 'despues', desde: 0, puntos: serie(s?.despues ?? antes), tipo: 'estimado' },
              ]}
              elegido={elegido}
              alElegir={setElegido}
              etiqueta={ETIQUETA_GRAFICA}
              pista={PISTA_GRAFICA}
              valorHablado={lectura.hablado}
            />
          </View>
          <LeyendaPlaca
            items={
              s
                ? [
                    { texto: LEYENDA_CAMBIO, tipo: 'estimado' },
                    { texto: LEYENDA_COMO_VAS, tipo: 'referencia' },
                  ]
                : [{ texto: LEYENDA_COMO_VAS, tipo: 'estimado' }]
            }
          />
        </View>
        <Text
          testID="simulador-nota"
          style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}
        >
          {antes.suficiente ? NOTA : NOTA_APROXIMADA}
        </Text>
      </PlacaSeccion>

      {s ? null : (
        <Texto testID="simulador-falta" accessibilityLiveRegion="polite">
          {(r as { mensaje: string }).mensaje}
        </Texto>
      )}
      {s?.credito ? <ResumenCredito credito={s.credito} /> : null}

      <Pregunta texto={ETIQUETA_TIPO}>
        <GrupoChips
          opciones={OPCIONES_TIPO}
          valor={tipo}
          alCambiar={(t) => {
            setTipo(t);
            setOtro(null);
          }}
          prefijoTestID="simulador-tipo"
          etiqueta={ETIQUETA_TIPO}
        />
      </Pregunta>

      {tipo === 'pago' && pagos.length > 0 ? (
        <Pregunta texto={ETIQUETA_CUAL_PAGO}>
          <GrupoChips
            opciones={pagos.map((p) => ({ valor: p, etiqueta: p }))}
            valor={pago}
            alCambiar={setPago}
            prefijoTestID="simulador-pago"
            etiqueta={ETIQUETA_CUAL_PAGO}
          />
        </Pregunta>
      ) : null}

      {tipo === 'credito' ? (
        <View style={{ gap: espacio.l }}>
          <CampoMonto etiqueta={ETIQUETA_CREDITO} alCambiar={setCredito} testID="simulador-credito" />
          <CampoTexto
            etiqueta={ETIQUETA_MESES}
            valor={meses}
            alCambiar={setMeses}
            teclado="number-pad"
            nativo={{ maxLength: 3 }}
            testID="simulador-meses"
          />
          <CampoTexto
            etiqueta={ETIQUETA_TASA}
            ejemplo="30"
            ayuda={AYUDA_TASA}
            valor={tasa}
            alCambiar={setTasa}
            teclado="decimal-pad"
            nativo={{ maxLength: 6 }}
            testID="simulador-tasa"
          />
        </View>
      ) : tipo === 'pago' && pagos.length === 0 ? null : (
        <Pregunta texto={ETIQUETA_CUANTO[tipo]}>
          <GrupoChips
            opciones={OPCIONES_CUANTO[tipo]}
            valor={cuanto[tipo]}
            alCambiar={(v) => setCuanto({ ...cuanto, [tipo]: v })}
            prefijoTestID="simulador-cuanto"
            etiqueta={ETIQUETA_CUANTO[tipo]}
          />
          {cuanto[tipo] === 'otro' ? (
            <CampoMonto
              key={tipo}
              etiqueta={tipo === 'ingreso' ? ETIQUETA_OTRO_INGRESO : ETIQUETA_OTRO_PAGO}
              alCambiar={setOtro}
              testID="simulador-otro"
            />
          ) : null}
        </Pregunta>
      )}
    </Pantalla>
  );
}

function ResumenCredito({ credito }: { credito: NonNullable<Simulacion['credito']> }) {
  const filas = [
    ['Pagarías al mes', credito.mensualidad],
    ['Intereses en total, con IVA', credito.intereses],
    ['Terminarías pagando', credito.total],
  ] as const;
  return (
    <Tarjeta testID="simulador-credito-resumen">
      {filas.map(([texto, monto]) => (
        <View
          key={texto}
          accessible
          accessibilityLabel={etiquetaHablada(`${texto}, ${formatearCentavos(monto, 'pesos')}`)}
          style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: espacio.s }}
        >
          <Texto tono="secundario">{texto}</Texto>
          <Texto variante="cuerpoFuerte">{formatearCentavos(monto, 'pesos')}</Texto>
        </View>
      ))}
      <Texto variante="secundario" tono="secundario">
        Sin contar comisiones ni seguros.
      </Texto>
    </Tarjeta>
  );
}

function Pregunta({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <View style={{ gap: espacio.m }}>
      <Texto variante="subtitulo" accessibilityRole="header">
        {texto}
      </Texto>
      {children}
    </View>
  );
}
