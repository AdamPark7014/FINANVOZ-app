import { ErrorDominio, sumarMeses, type Centavos, type PlainDate } from '@cartera/core';
import { useState } from 'react';
import { View } from 'react-native';
import type { ApartadoVista } from '../../servicios';
import { CampoMonto, CampoTexto, espacio } from '../../ui';
import { Chips } from '../onboarding/componentes';
import { escribirFecha, leerFecha } from '../tandas/FormularioTanda';
import {
  AYUDA_CANTIDAD_META,
  AYUDA_FECHA_META,
  ERROR_FECHA_META,
  ERROR_FECHA_PASADA,
  ERROR_GUARDAR_PLAN,
  ERROR_NOMBRE_META,
  ERROR_NOMBRE_REPETIDO,
  ETIQUETA_CANTIDAD_META,
  ETIQUETA_FECHA_META,
  ETIQUETA_NOMBRE_META,
  EJEMPLO_NOMBRE_META,
  OPCIONES_PLAZO_META,
  PREGUNTA_PLAZO_META,
  type PlazoMeta,
} from './textos';

export interface DatosMeta {
  readonly nombre: string;
  /** `null` = solo apartar, sin una cantidad que alcanzar. */
  readonly meta: Centavos | null;
  readonly fechaMeta: PlainDate | null;
}

const MESES: Partial<Record<PlazoMeta, number>> = { tres: 3, seis: 6, doce: 12 };

/** Los campos de una meta (nombre, cuánto y para cuándo), iguales al crearla y al cambiarla. */
export function useFormularioMeta({
  hoy,
  inicial,
  testID,
  cantidadAparte = false,
}: {
  hoy: PlainDate;
  inicial?: ApartadoVista;
  testID: string;
  /** La cantidad va en grande sobre la placa (`cantidad`) y ya no entre los campos. */
  cantidadAparte?: boolean;
}) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [meta, setMeta] = useState<Centavos | null>(inicial?.meta ?? null);
  const [plazo, setPlazo] = useState<PlazoMeta>(inicial?.fechaMeta ? 'otra' : 'sin');
  const [fecha, setFecha] = useState(inicial?.fechaMeta ? escribirFecha(inicial.fechaMeta) : '');

  /** Los datos listos para guardar, o qué falta. */
  const leer = (): DatosMeta | string => {
    const limpio = nombre.trim();
    if (limpio === '') return ERROR_NOMBRE_META;
    const cantidad = meta !== null && meta > 0 ? meta : null;
    // La fecha solo se pregunta cuando hay una cantidad que alcanzar.
    if (cantidad === null || plazo === 'sin') return { nombre: limpio, meta: cantidad, fechaMeta: null };
    const meses = MESES[plazo];
    const cuando = meses !== undefined ? sumarMeses(hoy, meses) : leerFecha(fecha);
    if (cuando === null) return ERROR_FECHA_META;
    if (cuando <= hoy && cuando !== inicial?.fechaMeta) return ERROR_FECHA_PASADA;
    return { nombre: limpio, meta: cantidad, fechaMeta: cuando };
  };

  const cantidad = (
    <CampoMonto
      testID={`${testID}-cantidad`}
      etiqueta={ETIQUETA_CANTIDAD_META}
      ayuda={AYUDA_CANTIDAD_META}
      valorInicial={inicial?.meta ?? null}
      alCambiar={setMeta}
      enPlaca={cantidadAparte}
    />
  );
  const campos = (
    <View style={{ gap: espacio.xl }}>
      <CampoTexto
        testID={`${testID}-nombre`}
        etiqueta={ETIQUETA_NOMBRE_META}
        ejemplo={EJEMPLO_NOMBRE_META}
        valor={nombre}
        alCambiar={setNombre}
        nativo={{ maxLength: 40 }}
      />
      {cantidadAparte ? null : cantidad}
      {meta !== null && meta > 0 ? (
        <>
          <Chips
            testID={`${testID}-plazo`}
            etiqueta={PREGUNTA_PLAZO_META}
            opciones={OPCIONES_PLAZO_META}
            valor={plazo}
            alCambiar={setPlazo}
          />
          {plazo === 'otra' ? (
            <CampoTexto
              testID={`${testID}-fecha`}
              etiqueta={ETIQUETA_FECHA_META}
              ejemplo={escribirFecha(sumarMeses(hoy, 4))}
              ayuda={AYUDA_FECHA_META}
              teclado="numbers-and-punctuation"
              valor={fecha}
              alCambiar={setFecha}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
  return { campos, cantidad, leer };
}

/** Qué decir si `servicios/` no aceptó los datos. */
export function errorDePlan(e: unknown): string {
  return e instanceof ErrorDominio && e.codigo === 'apartado_repetido'
    ? ERROR_NOMBRE_REPETIDO
    : ERROR_GUARDAR_PLAN;
}
