import { View } from 'react-native';
import { etiquetaHablada } from '../formato';
import { espacio, type FamiliaCategoria } from '../tokens';
import { Boton } from './Boton';
import type { NombreIcono } from './Iconos';
import { CajaOpciones, Opcion, useFormaOpciones, usePrimeras, type FormaOpciones } from './Opciones';

/** Abre el resto de una lista larga de opciones. */
export const BTN_VER_TODAS = 'Ver todas';

export interface OpcionChip<T extends string> {
  readonly valor: T;
  readonly etiqueta: string;
  /** TalkBack si el texto visible no basta (p. ej. montos o «Caro ×2»). */
  readonly etiquetaAccesible?: string;
  readonly icono?: NombreIcono;
  readonly familia?: FamiliaCategoria;
  /** Categoría: en `mosaicos` pone su ícono y su color. */
  readonly slug?: string;
}

function etiquetaChipHablada(etiqueta: string, etiquetaAccesible?: string): string {
  if (etiquetaAccesible) return etiquetaHablada(etiquetaAccesible);
  const veces = /^(.+) ×(\d+)$/.exec(etiqueta);
  if (veces) {
    const [, nombre, n] = veces;
    return etiquetaHablada(`${nombre}, ${n} veces`);
  }
  return etiquetaHablada(etiqueta);
}

/** Pregunta visible arriba del grupo; TalkBack usa `etiqueta` en `GrupoChips`. */
export const OCULTAR_ETIQUETA_VISIBLE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants' as const,
};

/**
 * Opción tocable de una pregunta (02-UX §1.2: una pregunta a la vez, con opciones tocables). Por omisión es de
 * selección única (TalkBack: `accessibilityLabel` propia; el texto visible no se anuncia aparte); con `multiple`, casilla.
 */
export function Chip({
  etiqueta,
  seleccionado,
  alPresionar,
  multiple = false,
  deshabilitado = false,
  etiquetaAccesible,
  pista,
  forma = 'pildoras',
  icono,
  familia,
  slug,
  sinElegir = false,
  testID,
}: {
  etiqueta: string;
  seleccionado: boolean;
  alPresionar: () => void;
  /** Se pueden elegir varias del grupo ("¿Con quién?"). */
  multiple?: boolean;
  deshabilitado?: boolean;
  /** TalkBack si el texto visible no basta (p. ej. «Caro ×2»). */
  etiquetaAccesible?: string;
  /** Qué pasa al tocarlo, leído por TalkBack después de la etiqueta. */
  pista?: string;
  forma?: FormaOpciones;
  icono?: NombreIcono | undefined;
  familia?: FamiliaCategoria | undefined;
  slug?: string | undefined;
  sinElegir?: boolean;
  testID?: string;
}) {
  return (
    <Opcion
      forma={forma}
      etiqueta={etiqueta}
      activo={seleccionado}
      alPresionar={alPresionar}
      deshabilitado={deshabilitado}
      rol={multiple ? 'checkbox' : 'radio'}
      etiquetaAccesible={etiquetaChipHablada(etiqueta, etiquetaAccesible)}
      pista={
        pista ??
        (deshabilitado
          ? 'No disponible'
          : multiple
            ? 'Marca o desmarca esta opción'
            : 'Selecciona esta opción')
      }
      estado={
        multiple
          ? { checked: seleccionado, disabled: deshabilitado }
          : { selected: seleccionado, disabled: deshabilitado }
      }
      icono={icono}
      familia={familia}
      slug={slug}
      sinElegir={sinElegir}
      testID={testID}
    />
  );
}

/** Fila de chips con selección única. */
export function GrupoChips<T extends string>({
  opciones,
  valor,
  alCambiar,
  prefijoTestID,
  etiqueta,
  forma,
  primeras,
}: {
  opciones: readonly OpcionChip<T>[];
  valor: T | null;
  alCambiar: (v: T) => void;
  prefijoTestID?: string;
  /** Pregunta del grupo (TalkBack en el radiogroup), p. ej. «¿Con qué pagaste?». */
  etiqueta?: string;
  /** Sin esto, dos o tres respuestas cortas van en un control partido y lo demás en píldoras. */
  forma?: FormaOpciones;
  /** Las que se ven de entrada, en orden; el resto, con «Ver todas». */
  primeras?: readonly T[];
}) {
  const cara = useFormaOpciones(opciones, forma);
  const { visibles, faltan, verTodas } = usePrimeras(opciones, valor, primeras);
  const seleccionada = valor !== null ? opciones.find((o) => o.valor === valor) : undefined;
  const pistaGrupo =
    seleccionada !== undefined
      ? `Seleccionado: ${etiquetaChipHablada(seleccionada.etiqueta, seleccionada.etiquetaAccesible)}`
      : etiqueta !== undefined
        ? 'Elige una opción'
        : undefined;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={etiqueta ? etiquetaHablada(etiqueta) : undefined}
      {...(pistaGrupo === undefined ? {} : { accessibilityHint: pistaGrupo })}
      style={{ gap: espacio.s }}
    >
      <CajaOpciones forma={cara}>
        {visibles.map((o) => (
          <Chip
            key={o.valor}
            forma={cara}
            sinElegir={seleccionada === undefined}
            icono={o.icono}
            familia={o.familia}
            slug={o.slug}
            etiqueta={o.etiqueta}
            seleccionado={valor === o.valor}
            alPresionar={() => alCambiar(o.valor)}
            {...(o.etiquetaAccesible ? { etiquetaAccesible: o.etiquetaAccesible } : {})}
            {...(prefijoTestID ? { testID: `${prefijoTestID}-${o.valor}` } : {})}
          />
        ))}
      </CajaOpciones>
      {faltan > 0 ? (
        <Boton
          etiqueta={BTN_VER_TODAS}
          variante="texto"
          ancho="contenido"
          pista={`Muestra ${faltan} más`}
          alPresionar={verTodas}
          style={{ marginLeft: -espacio.s }}
          {...(prefijoTestID ? { testID: `${prefijoTestID}-ver-todas` } : {})}
        />
      ) : null}
    </View>
  );
}
