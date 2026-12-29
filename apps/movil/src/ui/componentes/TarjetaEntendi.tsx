import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FilaEntendi, PropuestaEntendi } from '../entendi';
import { espacio, OBJETIVO_TACTIL_MIN } from '../tokens';
import { useTema } from '../tema';
import { Boton } from './Boton';
import { Chip } from './Chip';
import { Cifra } from './Cifra';
import { Icono } from './Iconos';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

/**
 * R1 «Entendí» (`docs/diseno/mockups-asistente.html` §2): cifra, filas tocables, efecto en tu día, «Sí» y
 * «Cambiar»; en el asistente también «No guardar». Mientras se guarda, el botón muestra carga y no se puede tocar dos veces; si la acción falla, el error
 * se queda en la tarjeta y se puede reintentar.
 *
 * testIDs: `entendi`, `entendi-monto`, `entendi-fila-<clave>`, `entendi-opcion-<clave>-<valor>`, `entendi-efecto`,
 * `entendi-confirmar`, `entendi-motivo` (por qué «Sí» está inactivo), `entendi-cambiar`,
 * `entendi-descartar`, `entendi-error`.
 */
export function TarjetaEntendi({
  propuesta,
  testID = 'entendi',
  mensajeError = 'No pude guardarlo. Intenta otra vez.',
  alDescartar,
}: {
  propuesta: PropuestaEntendi;
  testID?: string;
  /** Texto si `confirmar` lanza (quien conoce el error puede pasar uno más claro). */
  mensajeError?: string;
  /** «No guardar»: retira la tarjeta sin guardar nada. Sin esto no hay botón (el onboarding no lo lleva). */
  alDescartar?: () => void;
}) {
  const { c } = useTema();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);

  const inactivo = propuesta.confirmar.deshabilitado === true;
  const confirmar = async () => {
    if (guardando || inactivo) return;
    setGuardando(true);
    setError(null);
    try {
      await propuesta.confirmar.accion();
    } catch {
      setError(mensajeError);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta
      testID={testID}
      accionesAnidadas
      style={{
        borderColor: inactivo ? c.borde : c.acentoTexto,
        borderWidth: inactivo ? 1 : 1.5,
        gap: espacio.m,
      }}
    >
      <Texto variante="etiqueta" tono="acento">
        {propuesta.titulo}
      </Texto>
      {propuesta.monto !== undefined ? (
        <Cifra centavos={propuesta.monto} tamano="grande" testID={`${testID}-monto`} />
      ) : null}
      <View>
        {propuesta.filas.map((fila, i) => (
          <Fila
            key={fila.clave}
            fila={fila}
            prefijo={testID}
            abierta={abierta === fila.clave}
            ultima={i === propuesta.filas.length - 1}
            alTocar={() => setAbierta(abierta === fila.clave ? null : fila.clave)}
            alElegir={(valor) => {
              fila.alCambiar?.(valor);
              setAbierta(null);
            }}
          />
        ))}
      </View>
      {propuesta.efecto ? (
        <Texto variante="secundario" tono="secundario" testID={`${testID}-efecto`}>
          {propuesta.efecto}
        </Texto>
      ) : null}
      {error ? (
        <Texto variante="secundario" tono="faltante" testID={`${testID}-error`} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
      <Boton
        etiqueta={propuesta.confirmar.etiqueta}
        alPresionar={() => void confirmar()}
        cargando={guardando}
        deshabilitado={inactivo}
        {...(inactivo && propuesta.confirmar.motivoDeshabilitado
          ? { pista: propuesta.confirmar.motivoDeshabilitado }
          : {})}
        testID={`${testID}-confirmar`}
      />
      {inactivo && propuesta.confirmar.motivoDeshabilitado ? (
        <Texto variante="secundario" tono="secundario" testID={`${testID}-motivo`}>
          {propuesta.confirmar.motivoDeshabilitado}
        </Texto>
      ) : null}
      {propuesta.cambiar || alDescartar ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
          {propuesta.cambiar ? (
            <Boton
              etiqueta={propuesta.cambiar.etiqueta}
              variante="texto"
              alPresionar={() => void propuesta.cambiar?.accion()}
              deshabilitado={guardando}
              style={{ flexGrow: 1 }}
              testID={`${testID}-cambiar`}
            />
          ) : null}
          {alDescartar ? (
            <Boton
              etiqueta="No guardar"
              variante="texto"
              alPresionar={alDescartar}
              deshabilitado={guardando}
              pista="Quita esta tarjeta sin guardar nada"
              style={{ flexGrow: 1 }}
              testID={`${testID}-descartar`}
            />
          ) : null}
        </View>
      ) : null}
      {propuesta.pista ? (
        <Texto variante="pequeno" tono="secundario" style={{ textAlign: 'center' }}>
          {propuesta.pista}
        </Texto>
      ) : null}
    </Tarjeta>
  );
}

function Fila({
  fila,
  prefijo,
  abierta,
  ultima,
  alTocar,
  alElegir,
}: {
  fila: FilaEntendi;
  prefijo: string;
  abierta: boolean;
  ultima: boolean;
  alTocar: () => void;
  alElegir: (valor: string) => void;
}) {
  const { c } = useTema();
  const editable = (fila.opciones?.length ?? 0) > 0 && fila.alCambiar !== undefined;
  const contenido = (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: espacio.s,
        minHeight: OBJETIVO_TACTIL_MIN,
        borderBottomWidth: ultima && !abierta ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: c.borde,
      }}
    >
      <Texto variante="secundario" tono="secundario">
        {fila.etiqueta}
      </Texto>
      <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: espacio.xs }}>
        <Texto
          variante="cuerpoFuerte"
          tono={editable ? 'acento' : 'normal'}
          style={{ flexShrink: 1, textAlign: 'right' }}
        >
          {fila.valor}
        </Texto>
        {editable ? <Icono nombre="chevronAbajo" color={c.acentoTexto} tamano={16} grosor={1.9} /> : null}
      </View>
    </View>
  );
  return (
    <View testID={`${prefijo}-fila-${fila.clave}`}>
      {editable ? (
        <Pressable
          onPress={alTocar}
          accessibilityRole="button"
          accessibilityLabel={`${fila.etiqueta}: ${fila.valor}`}
          accessibilityHint="Toca para cambiarlo"
          accessibilityState={{ expanded: abierta }}
          style={{ minHeight: OBJETIVO_TACTIL_MIN }}
        >
          {contenido}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={`${fila.etiqueta}: ${fila.valor}`}>
          {contenido}
        </View>
      )}
      {abierta && fila.opciones ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s, paddingVertical: espacio.s }}>
          {fila.opciones.map((o) => (
            <Chip
              key={o.valor}
              etiqueta={o.etiqueta}
              seleccionado={o.etiqueta === fila.valor || o.valor === fila.valor}
              alPresionar={() => alElegir(o.valor)}
              testID={`${prefijo}-opcion-${fila.clave}-${o.valor}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
