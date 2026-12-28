import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { View } from 'react-native';
import { corregirSaldoCuenta, detalleCuentaPropia, listarMovimientos } from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, CampoMonto, Cifra, espacio, EstadoVacio, heroeDia, Pantalla, Texto, useTema } from '../../ui';
import { etiquetaContarEnCuenta, TITULO as TITULO_CONTAR_EFECTIVO } from '../arqueo/textos';
import { TITULO as TITULO_IMPORTAR } from '../importar/textos';
import { UltimosMovimientos } from '../asistente/UltimosMovimientos';
import { CONTENIDO_CON_PLACA, MarcaPlaca } from '../navegacion/PlacaDetalle';
import { conAnuncio, Encabezado, MensajeEnLinea } from './Encabezado';
import {
  AYUDA_SALDO_REAL,
  BTN_CANCELAR,
  BTN_CORREGIR_SALDO,
  BTN_GUARDAR_SALDO,
  BTN_VER_MOVIMIENTOS,
  confirmacionSaldo,
  ERROR_GUARDAR,
  ERROR_SALDO_REAL,
  ETIQUETA_SALDO_REAL,
  ETIQUETA_TIENES,
  etiquetaTerminacion,
  etiquetaTerminacionHablada,
  MENSAJE_SALDO_IGUAL,
  PISTA_CORREGIR_SALDO,
  PISTA_GUARDAR_SALDO,
  PISTA_VER_MOVIMIENTOS_CUENTA,
  SUBTITULO_DETALLE,
  TEXTO_CUENTA_NO_ENCONTRADA,
  TEXTO_EFECTIVO_SE_CUENTA,
  TITULO_ULTIMOS,
} from './textos';

/** Cuántos movimientos se ven sin salir de la cuenta. */
const ULTIMOS = 6;

/**
 * Detalle de una cuenta de Tienes (`02 §11`): saldo, «Corregir saldo» (débito, billetera y ahorro: una
 * conciliación, `04 §4` caso 22) o «Contar mi efectivo» (arqueo, `02 §7`) y «Ver movimientos» de esa cuenta.
 */
export function PantallaDetalleCuenta({
  cuentaId,
  alVolver,
  alVerMovimientos,
  alImportar,
  alVerMovimiento,
  alContarEfectivo,
}: {
  cuentaId: string;
  /** Si no se pasa, la ruta usa la barra nativa (`PLAN-UX` 3.3). */
  alVolver?: () => void;
  alVerMovimientos: (cuentaId: string) => void;
  /** Traer sus movimientos de un archivo del banco; no aplica al efectivo. */
  alImportar?: (cuentaId: string) => void;
  /** Abre un movimiento; sin él no se enseñan los últimos. */
  alVerMovimiento?: (transaccionId: string) => void;
  alContarEfectivo?: (cuentaId: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const h = heroeDia[useTema().esquema];
  const c = useVista((x) => detalleCuentaPropia(x, cuentaId));
  const ultimos = useVista((x) => listarMovimientos(x, { cuentaId, limite: ULTIMOS }));
  const hoy = useVista((x) => x.reloj.hoy());
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [saldoReal, setSaldoReal] = useState<Centavos | null>(null);
  const [mensaje, setMensajeBase] = useState<{ texto: string; error: boolean } | null>(null);
  const avisar = (texto: string, error: boolean) =>
    conAnuncio((t) => setMensajeBase(t ? { texto: t, error } : null))(texto);

  if (!c) {
    return (
      <Pantalla
        testID="cuenta-detalle"
        bordes={['top', 'left', 'right', 'bottom']}
        contenidoStyle={CONTENIDO_CON_PLACA}
      >
        <Encabezado
          placa
          titulo={ETIQUETA_TIENES}
          {...(alVolver ? { alVolver } : {})}
          testID="cuenta-detalle"
        />
        <EstadoVacio texto={TEXTO_CUENTA_NO_ENCONTRADA} testID="cuenta-detalle-no-encontrada" />
      </Pantalla>
    );
  }

  const guardarSaldo = () => {
    if (saldoReal === null) {
      avisar(ERROR_SALDO_REAL, true);
      return;
    }
    try {
      const r = corregirSaldoCuenta(ctx, c.id, saldoReal);
      setCorrigiendo(false);
      setSaldoReal(null);
      avisar(r.transaccionId ? confirmacionSaldo(c.nombre, r.saldo) : MENSAJE_SALDO_IGUAL, false);
      refrescar();
    } catch {
      avisar(ERROR_GUARDAR, true);
    }
  };

  const subtitulo = [
    SUBTITULO_DETALLE[c.subtipo] ?? null,
    c.ultimos4 ? etiquetaTerminacion(c.ultimos4) : null,
  ].filter((x): x is string => x !== null);

  return (
    <Pantalla
      testID="cuenta-detalle"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <Encabezado
        placa={{
          bajada: subtitulo.join(' · ') || null,
          bajadaHablada: [
            SUBTITULO_DETALLE[c.subtipo] ?? '',
            c.ultimos4 ? etiquetaTerminacionHablada(c.ultimos4) : '',
          ]
            .filter((x) => x !== '')
            .join('. '),
          marca: (
            <MarcaPlaca
              icono={c.subtipo === 'efectivo' ? 'billete' : 'banco'}
              familia={c.subtipo === 'efectivo' ? 'super' : 'transporte'}
            />
          ),
        }}
        titulo={c.nombre}
        {...(alVolver ? { alVolver } : {})}
        testID="cuenta-detalle"
      >
        <View testID="cuenta-detalle-placa">
          <Texto
            variante="etiqueta"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ color: h.textoSecundario }}
          >
            {ETIQUETA_TIENES}
          </Texto>
          <Cifra
            centavos={c.saldo}
            tamano="heroe"
            contexto={`En ${c.nombre} tienes`}
            testID="cuenta-detalle-saldo"
            style={{ color: h.texto, fontWeight: '300', letterSpacing: -1 }}
          />
        </View>
      </Encabezado>

      <View testID="cuenta-detalle-saldo-tarjeta" style={{ gap: espacio.s }}>
        {c.corregible ? (
          corrigiendo ? (
            <View style={{ gap: espacio.s }}>
              <CampoMonto
                testID="cuenta-detalle-saldo-real"
                etiqueta={ETIQUETA_SALDO_REAL}
                ayuda={AYUDA_SALDO_REAL}
                alCambiar={setSaldoReal}
                admiteCero
                autoFocus
              />
              <Boton
                testID="cuenta-detalle-guardar-saldo"
                etiqueta={BTN_GUARDAR_SALDO}
                pista={PISTA_GUARDAR_SALDO}
                alPresionar={guardarSaldo}
              />
              <Boton
                testID="cuenta-detalle-cancelar"
                variante="texto"
                etiqueta={BTN_CANCELAR}
                alPresionar={() => {
                  setCorrigiendo(false);
                  setSaldoReal(null);
                  setMensajeBase(null);
                }}
              />
            </View>
          ) : (
            <Boton
              testID="cuenta-detalle-corregir"
              variante="secundario"
              etiqueta={BTN_CORREGIR_SALDO}
              pista={PISTA_CORREGIR_SALDO}
              alPresionar={() => {
                setMensajeBase(null);
                setCorrigiendo(true);
              }}
            />
          )
        ) : (
          <>
            <Texto variante="secundario" tono="secundario" testID="cuenta-detalle-efectivo">
              {TEXTO_EFECTIVO_SE_CUENTA}
            </Texto>
            {alContarEfectivo ? (
              <Boton
                testID="cuenta-detalle-contar"
                variante="secundario"
                etiqueta={TITULO_CONTAR_EFECTIVO}
                etiquetaAccesible={etiquetaContarEnCuenta(c.nombre)}
                alPresionar={() => alContarEfectivo(c.id)}
              />
            ) : null}
          </>
        )}
        <MensajeEnLinea
          texto={mensaje?.texto ?? null}
          error={mensaje?.error ?? false}
          testID="cuenta-detalle-mensaje"
        />
      </View>

      {ultimos.length > 0 && alVerMovimiento ? (
        <View testID="cuenta-detalle-ultimos" style={{ gap: espacio.xs }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {TITULO_ULTIMOS}
          </Texto>
          <UltimosMovimientos dias={ultimos} hoy={hoy} alAbrir={alVerMovimiento} />
        </View>
      ) : null}

      <Boton
        testID="cuenta-detalle-movimientos"
        variante="secundario"
        etiqueta={BTN_VER_MOVIMIENTOS}
        pista={PISTA_VER_MOVIMIENTOS_CUENTA}
        alPresionar={() => alVerMovimientos(c.id)}
      />
      {alImportar && c.subtipo !== 'efectivo' ? (
        <Boton
          testID="cuenta-detalle-importar"
          variante="texto"
          etiqueta={TITULO_IMPORTAR}
          alPresionar={() => alImportar(c.id)}
        />
      ) : null}
    </Pantalla>
  );
}
