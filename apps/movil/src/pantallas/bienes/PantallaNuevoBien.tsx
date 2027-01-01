import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { agregarPartida, listarPartidas, type NuevaPartida } from '../../servicios';
import { normalizarBusqueda } from '../../servicios/movimientos';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, CampoMonto, CampoTexto, Pantalla } from '../../ui';
import { conAnuncio, Encabezado, MensajeEnLinea } from '../cuentas/Encabezado';
import { Chips } from '../onboarding/componentes';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { tasaEnBp } from '../simulador/textos';
import {
  AYUDA_PAGO,
  AYUDA_TASA,
  ayudaMonto,
  BTN_GUARDAR,
  caraDe,
  confirmacionAgregado,
  EJEMPLO_NOMBRE,
  ERROR_GUARDAR,
  ERROR_NOMBRE,
  ERROR_REPETIDO,
  ERROR_TASA,
  errorMonto,
  ETIQUETA_NOMBRE,
  ETIQUETA_PAGO,
  ETIQUETA_TASA,
  etiquetaMonto,
  INTRO_NUEVO,
  OPCIONES_BIEN,
  OPCIONES_CLASE,
  OPCIONES_DEUDA,
  PREGUNTA_CLASE,
  PREGUNTA_TIPO,
  TITULO_NUEVO,
  type Clase,
  type TipoBien,
  type TipoDeuda,
} from './textos';

/** Cuentas › Agregar › un bien, una inversión o un crédito (`agregarPartida`). El nombre viene puesto según qué es. */
export function PantallaNuevoBien({
  claseInicial = 'activo',
  alGuardar,
}: {
  claseInicial?: Clase;
  alGuardar: (confirmacion: string) => void;
}) {
  const { ctx, refrescar } = useSesion();
  const usados = useVista((x) => listarPartidas(x).map((p) => `${p.clase}:${normalizarBusqueda(p.nombre)}`));
  const [clase, setClase] = useState<Clase>(claseInicial);
  const [bien, setBien] = useState<TipoBien>('inmueble');
  const [deuda, setDeuda] = useState<TipoDeuda>('hipoteca');
  const [escrito, setEscrito] = useState<string | null>(null);
  const [monto, setMonto] = useState<Centavos | null>(null);
  const [tasa, setTasa] = useState('');
  const [pago, setPago] = useState<Centavos | null>(null);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);

  const repetido = (n: string) => usados.includes(`${clase}:${normalizarBusqueda(n)}`);
  const sugerido = caraDe(clase === 'activo' ? bien : deuda).nombre;
  const nombre = escrito ?? (repetido(sugerido) ? '' : sugerido);

  const guardar = () => {
    const limpio = nombre.trim();
    if (limpio === '') return setError(ERROR_NOMBRE);
    if (repetido(limpio)) return setError(ERROR_REPETIDO);
    if (monto === null || monto <= 0) return setError(errorMonto(clase));
    const tasaAnualBp = tasa.trim() === '' ? null : tasaEnBp(tasa);
    if (clase === 'deuda' && tasa.trim() !== '' && tasaAnualBp === null) return setError(ERROR_TASA);
    const datos: NuevaPartida =
      clase === 'activo'
        ? { clase, tipo: bien, nombre: limpio, monto }
        : { clase, tipo: deuda, nombre: limpio, monto, tasaAnualBp, pagoMensual: pago || null };
    try {
      agregarPartida(ctx, datos);
      refrescar();
      alGuardar(confirmacionAgregado(limpio));
    } catch {
      setError(ERROR_GUARDAR);
    }
  };

  return (
    <Pantalla
      testID="bien-nuevo"
      bordes={['top', 'left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
      pie={
        <>
          <MensajeEnLinea texto={error} error testID="bien-nuevo-error" />
          <Boton testID="bien-nuevo-guardar" etiqueta={BTN_GUARDAR} alPresionar={guardar} />
        </>
      }
    >
      <Encabezado placa={{ bajada: INTRO_NUEVO }} titulo={TITULO_NUEVO} testID="bien-nuevo">
        <CampoMonto
          enPlaca
          testID="bien-nuevo-monto"
          etiqueta={etiquetaMonto(clase)}
          ayuda={ayudaMonto(clase)}
          alCambiar={setMonto}
        />
      </Encabezado>
      <Chips
        testID="bien-nuevo-clase"
        etiqueta={PREGUNTA_CLASE}
        opciones={OPCIONES_CLASE}
        valor={clase}
        alCambiar={setClase}
      />
      {clase === 'activo' ? (
        <Chips
          testID="bien-nuevo-tipo"
          etiqueta={PREGUNTA_TIPO}
          forma="mosaicos"
          opciones={OPCIONES_BIEN}
          valor={bien}
          alCambiar={setBien}
        />
      ) : (
        <Chips
          testID="bien-nuevo-tipo"
          etiqueta={PREGUNTA_TIPO}
          forma="mosaicos"
          opciones={OPCIONES_DEUDA}
          valor={deuda}
          alCambiar={setDeuda}
        />
      )}
      <CampoTexto
        testID="bien-nuevo-nombre"
        etiqueta={ETIQUETA_NOMBRE}
        ejemplo={EJEMPLO_NOMBRE}
        valor={nombre}
        alCambiar={setEscrito}
        nativo={{ maxLength: 40 }}
      />
      {clase === 'deuda' ? (
        <>
          <CampoTexto
            testID="bien-nuevo-tasa"
            etiqueta={ETIQUETA_TASA}
            ejemplo="11"
            ayuda={AYUDA_TASA}
            teclado="decimal-pad"
            valor={tasa}
            alCambiar={setTasa}
            nativo={{ maxLength: 6 }}
          />
          <CampoMonto
            testID="bien-nuevo-pago"
            etiqueta={ETIQUETA_PAGO}
            ayuda={AYUDA_PAGO}
            alCambiar={setPago}
          />
        </>
      ) : null}
    </Pantalla>
  );
}
