import type { PlainDate } from '@cartera/core';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { compartirReporte, type FormatoReporte } from '../../reportes/compartir';
import { obtenerReporte, tituloPeriodo } from '../../reportes/datos';
import { useSesion } from '../../sesion/ProveedorSesion';
import {
  Boton,
  coloresCategoria,
  espacio,
  familiaDeCategoria,
  Mosaico,
  etiquetaHablada,
  formatearCentavos,
  FUENTE,
  heroeDia,
  Pantalla,
  Texto,
  useTema,
} from '../../ui';
import { Grupo } from '../../ui/componentes/Lista';
import { conAnuncio, MensajeEnLinea } from '../cuentas/Encabezado';
import { CONTENIDO_CON_PLACA } from '../navegacion/PlacaDetalle';
import { PlacaSeccion } from '../navegacion/PlacaSeccion';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import { GrupoChips } from '../principal/Chip';
import {
  BTN_EXCEL,
  BTN_PDF,
  ERROR_COMPARTIR,
  ETIQUETA_PERIODO,
  fechasDe,
  NOTA_COMPARTIR,
  notaAntes,
  partesReporte,
  PERIODOS,
  SECCION_CATEGORIAS,
  SIN_GASTOS,
  textoCambio,
  TITULO,
  type Periodo,
} from './textos';

/** Reporte de un periodo: lo que entró, lo que salió y en qué, para compartir en PDF o Excel. Solo sumas del libro. */
export function PantallaReporte({
  alVerMovimientos,
}: {
  alVerMovimientos: (periodo: { desde: PlainDate; hasta: PlainDate }) => void;
}) {
  const { ctx, version } = useSesion();
  const { c, esquema } = useTema();
  const h = heroeDia[esquema];
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const [armando, setArmando] = useState<FormatoReporte | null>(null);
  const [error, setErrorBase] = useState<string | null>(null);
  const setError = conAnuncio(setErrorBase);
  const r = useMemo(
    () => obtenerReporte(ctx, fechasDe(periodo, ctx.reloj.hoy())),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` fuerza la relectura tras cada escritura
    [ctx, version, periodo],
  );
  const hay = r.cuantos > 0;
  const mayor = r.categorias[0]?.monto ?? 0;

  const compartir = async (formato: FormatoReporte) => {
    setErrorBase(null);
    setArmando(formato);
    try {
      await compartirReporte(r, formato);
    } catch {
      // Sin detalle (regla 9).
      setError(ERROR_COMPARTIR);
    } finally {
      setArmando(null);
    }
  };

  return (
    <Pantalla
      testID="pantalla-reporte"
      bordes={['left', 'right', 'bottom']}
      contenidoStyle={CONTENIDO_CON_PLACA}
    >
      <PlacaSeccion
        titulo={`${TITULO} · ${tituloPeriodo(r)}`}
        testIDNombre="reporte-titulo"
        partes={partesReporte(r)}
        testIDTitulo="reporte-resumen"
      >
        {hay ? (
          <Text style={{ fontFamily: FUENTE, fontSize: 13, lineHeight: 18, color: h.textoSecundario }}>
            {notaAntes(r)}
          </Text>
        ) : null}
        <GrupoChips
          forma="carril"
          opciones={PERIODOS}
          valor={periodo}
          alCambiar={setPeriodo}
          prefijoTestID="reporte-periodo"
          etiqueta={ETIQUETA_PERIODO}
        />
      </PlacaSeccion>

      {hay ? (
        <SeccionAbierta titulo={SECCION_CATEGORIAS} testID="reporte-categorias">
          {r.categorias.length === 0 ? <Texto tono="secundario">{SIN_GASTOS}</Texto> : null}
          {r.categorias.length > 0 ? (
            <Grupo sangria={40}>
              {r.categorias.map((cat) => {
                const monto = formatearCentavos(cat.monto);
                const cambio = r.anterior.gastos > 0 ? textoCambio(cat) : null;
                return (
                  <View
                    key={cat.nombre}
                    accessible
                    accessibilityLabel={etiquetaHablada(
                      [`${cat.nombre}, ${monto}`, cambio].filter(Boolean).join('. '),
                    )}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m, padding: espacio.l }}
                  >
                    <Mosaico slug={cat.slug ?? null} />
                    <View style={{ flex: 1, gap: espacio.xs + 2 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          columnGap: espacio.s,
                        }}
                      >
                        <Texto variante="cuerpoFuerte">{cat.nombre}</Texto>
                        <Texto variante="cuerpoFuerte" style={{ fontVariant: ['tabular-nums'] }}>
                          {monto}
                        </Texto>
                      </View>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.superficieAlterna }}>
                        <View
                          style={{
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: coloresCategoria[esquema][familiaDeCategoria(cat.slug)].barra,
                            width: `${mayor > 0 ? Math.max(2, Math.round((cat.monto / mayor) * 100)) : 0}%`,
                          }}
                        />
                      </View>
                      {cambio ? (
                        <Texto variante="secundario" tono="secundario">
                          {cambio}
                        </Texto>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Grupo>
          ) : null}
        </SeccionAbierta>
      ) : null}

      {hay ? (
        <View style={{ gap: espacio.m }}>
          <MensajeEnLinea texto={error} error testID="reporte-error" />
          <Boton
            testID="reporte-pdf"
            etiqueta={BTN_PDF}
            deshabilitado={armando !== null}
            alPresionar={() => void compartir('pdf')}
          />
          <Boton
            testID="reporte-excel"
            etiqueta={BTN_EXCEL}
            variante="secundario"
            deshabilitado={armando !== null}
            alPresionar={() => void compartir('xlsx')}
          />
          <Texto variante="secundario" tono="secundario">
            {NOTA_COMPARTIR}
          </Texto>
          <Boton
            testID="reporte-movimientos"
            etiqueta={`Ver ${r.cuantos === 1 ? 'el movimiento' : `los ${r.cuantos} movimientos`}`}
            variante="texto"
            alPresionar={() => alVerMovimientos({ desde: r.desde, hasta: r.hasta })}
          />
        </View>
      ) : null}
    </Pantalla>
  );
}
