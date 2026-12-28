import type { Centavos } from '@cartera/core';
import { useState } from 'react';
import { View } from 'react-native';
import {
  listarCategorias,
  mensajeError,
  partesDelGasto,
  repartirGasto,
  type MovimientoVista,
} from '../../servicios';
import { useSesion, useVista } from '../../sesion/ProveedorSesion';
import { Boton, CampoMonto, espacio, formatearCentavos, Texto } from '../../ui';
import { AccionPildora, DatoFila } from '../../ui/componentes/Lista';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { GrupoChips } from '../principal/Chip';
import { useAvisoRegistro } from '../principal/useAvisoRegistro';
import {
  BTN_AGREGAR,
  BTN_CANCELAR,
  BTN_GUARDAR_REPARTO,
  errorParte,
  ETIQUETA_OTRA_CATEGORIA,
  etiquetaMontoParte,
  mensajeRepartido,
  textoRepartir,
  TITULO_REPARTIR,
} from './textos';

interface Parte {
  readonly categoria: string;
  readonly nombre: string;
  readonly monto: Centavos;
}

/**
 * Un gasto en varias categorías: se saca la parte de otra categoría y lo demás se queda en la principal, así que
 * siempre cuadra con lo que se pagó.
 */
export function RepartirGasto({
  m,
  alTerminar,
  alRepartido,
}: {
  m: MovimientoVista;
  alTerminar: () => void;
  alRepartido: (transaccionId: string) => void;
}) {
  const { ctx } = useSesion();
  const avisar = useAvisoRegistro(alRepartido);
  const categorias = useVista((x) => listarCategorias(x, 'gasto'));
  const [inicial] = useState(() => partesDelGasto(ctx, m.id));
  const total = inicial.reduce((s, p) => s + p.monto, 0);
  const principal = inicial[0];
  const [otras, setOtras] = useState<readonly Parte[]>(inicial.slice(1));
  const [elegida, setElegida] = useState<string | null>(null);
  const [monto, setMonto] = useState<Centavos | null>(null);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  if (!principal) return null;
  const resto = total - otras.reduce((s, p) => s + p.monto, 0);
  const libres = categorias.filter(
    (k) => k.slug !== principal.categoria && !otras.some((o) => o.categoria === k.slug),
  );
  const nombre = libres.find((k) => k.slug === elegida)?.nombre ?? null;

  const agregar = () => {
    if (elegida === null || nombre === null) return;
    if (monto === null || monto <= 0 || monto >= resto) return setError(errorParte(resto));
    setErrorBase(null);
    setOtras([...otras, { categoria: elegida, nombre, monto }]);
    setElegida(null);
    setMonto(null);
  };
  const guardar = () => {
    try {
      const r = repartirGasto(ctx, m.id, [
        { categoria: principal.categoria, monto: resto },
        ...otras.map(({ categoria, monto: suyo }) => ({ categoria, monto: suyo })),
      ]);
      avisar(mensajeRepartido(r.partes.length), {
        deshacer: r.deshacer,
        transaccionId: r.transaccionId,
      });
      alRepartido(r.transaccionId);
    } catch (e) {
      setError(mensajeError(e));
    }
  };

  return (
    <View testID={`repartir-${m.id}`} style={{ gap: espacio.m }}>
      <Texto variante="cuerpoFuerte" accessibilityRole="header">
        {TITULO_REPARTIR}
      </Texto>
      <Texto variante="secundario" tono="secundario">
        {textoRepartir(total, principal.nombre)}
      </Texto>
      <View testID="repartir-partes" accessibilityLiveRegion="polite" style={{ gap: espacio.s }}>
        <DatoFila etiqueta={principal.nombre} valor={formatearCentavos(resto)} />
        {otras.map((o) => (
          <View key={o.categoria} style={{ gap: espacio.xs }}>
            <DatoFila etiqueta={o.nombre} valor={formatearCentavos(o.monto)} />
            <AccionPildora
              testID={`repartir-quitar-${o.categoria}`}
              icono="cerrar"
              etiqueta={`Quitar ${o.nombre}`}
              alPresionar={() => setOtras(otras.filter((x) => x.categoria !== o.categoria))}
            />
          </View>
        ))}
      </View>
      <Texto variante="etiqueta" importantForAccessibility="no" accessibilityElementsHidden>
        {ETIQUETA_OTRA_CATEGORIA}
      </Texto>
      <GrupoChips
        // Al elegir una se esconden las demás: el monto queda a la vista. Tocarla otra vez las regresa.
        opciones={(elegida === null ? libres : libres.filter((k) => k.slug === elegida)).map((k) => ({
          valor: k.slug,
          etiqueta: k.nombre,
        }))}
        valor={elegida}
        alCambiar={(v) => {
          setElegida(v === elegida ? null : v);
          setMonto(null);
          setErrorBase(null);
        }}
        prefijoTestID="repartir-categoria"
        etiqueta={ETIQUETA_OTRA_CATEGORIA}
      />
      {nombre !== null ? (
        <>
          <CampoMonto
            key={elegida}
            testID="repartir-monto"
            etiqueta={etiquetaMontoParte(nombre)}
            alCambiar={setMonto}
            autoFocus
          />
          <Boton
            testID="repartir-agregar"
            etiqueta={BTN_AGREGAR}
            variante="secundario"
            alPresionar={agregar}
          />
        </>
      ) : null}
      <MensajeEnLinea texto={error} error testID="repartir-error" />
      <Boton
        testID="repartir-guardar"
        etiqueta={BTN_GUARDAR_REPARTO}
        deshabilitado={elegida !== null || (otras.length === 0 && inicial.length === 1)}
        alPresionar={guardar}
      />
      <Boton testID="repartir-cancelar" etiqueta={BTN_CANCELAR} variante="texto" alPresionar={alTerminar} />
    </View>
  );
}
