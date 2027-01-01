import { useId, useState, type ReactNode } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  TextInput,
  View,
  type AccessibilityState,
  type KeyboardTypeOptions,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { etiquetaHablada } from '../formato';
import { EsquemaFijo, useTema } from '../tema';
import { espacio, FUENTE, heroeDia, oro, radio, tipo } from '../tokens';
import { Boton } from './Boton';
import { Texto } from './Texto';

/** Alto del campo: más que el objetivo táctil, para que la cifra respire. */
const ALTO_CAMPO = 56;

export interface CampoTextoProps {
  etiqueta: string;
  valor: string;
  alCambiar: (texto: string) => void;
  /** Ejemplo, no instrucción: «tacos 80 en efectivo». */
  ejemplo?: string;
  ayuda?: string;
  /**
   * La ayuda es un resultado que hay que anunciar (p. ej. lo que se oyó al dictar): en vez de ir solo en la
   * pista del campo, se lee como región viva. Quien la usa anuncia también en iPhone (`anunciar`).
   */
  ayudaViva?: boolean;
  /** Qué pasó + qué hacer (02-UX §14). */
  error?: string | null;
  teclado?: KeyboardTypeOptions;
  autoFocus?: boolean;
  alEnviar?: () => void;
  deshabilitado?: boolean;
  /** Sobrescribe la etiqueta de TalkBack (p. ej. campos de monto en pesos). */
  etiquetaAccesible?: string;
  /** Control a la derecha del campo (p. ej. el micrófono para dictar la cifra). */
  accesorio?: ReactNode;
  /** Signo delante de lo escrito («$»). Decorativo: la etiqueta accesible ya dice pesos. */
  prefijo?: string;
  /** La cifra protagonista de un formulario: en grande, sin caja, sobre la placa oscura. */
  enPlaca?: boolean;
  /** Acciones bajo la ayuda (p. ej. "Abrir Ajustes" cuando se negó el micrófono). */
  acciones?: ReactNode;
  /** Propiedades nativas adicionales (autocorrección, longitud máxima…). */
  nativo?: Omit<TextInputProps, 'value' | 'onChangeText' | 'style' | 'accessibilityLabel'>;
  testID?: string;
}

/** Botón sobre el teclado numérico del iPhone, que no trae tecla para cerrarlo. */
export const TEXTO_CERRAR_TECLADO = 'Listo';
export const PISTA_CERRAR_TECLADO = 'Cierra el teclado.';

/** Teclados de iOS sin tecla de retorno: sin la barra "Listo" el teclado tapa los botones del pie. */
const TECLADOS_SIN_RETORNO: ReadonlySet<KeyboardTypeOptions> = new Set<KeyboardTypeOptions>([
  'decimal-pad',
  'number-pad',
  'numeric',
  'phone-pad',
]);

const ESTILO_CIFRA: TextStyle = {
  fontFamily: FUENTE,
  fontSize: 20,
  lineHeight: 26,
  fontWeight: '500',
  letterSpacing: -0.4,
  fontVariant: ['tabular-nums'],
};

const ESTILO_CIFRA_PLACA: TextStyle = {
  fontFamily: FUENTE,
  fontSize: 46,
  lineHeight: 56,
  fontWeight: '400',
  letterSpacing: -1.6,
  fontVariant: ['tabular-nums'],
};

export function CampoTexto({
  etiqueta,
  valor,
  alCambiar,
  ejemplo,
  ayuda,
  ayudaViva = false,
  error,
  teclado = 'default',
  autoFocus,
  alEnviar,
  deshabilitado = false,
  etiquetaAccesible,
  accesorio,
  prefijo,
  enPlaca = false,
  acciones,
  nativo,
  testID,
}: CampoTextoProps) {
  const { c, esquema } = useTema();
  const h = heroeDia[esquema];
  const [enfocado, setEnfocado] = useState(false);
  // Id estable por campo: une el campo con su barra "Listo" (cada campo numérico trae la suya).
  const idBarra = `teclado-${useId()}`;
  const conBarraListo = Platform.OS === 'ios' && TECLADOS_SIN_RETORNO.has(teclado);
  const conError = Boolean(error);
  const campo = (
    <TextInput
      testID={testID}
      value={valor}
      onChangeText={alCambiar}
      placeholder={ejemplo}
      placeholderTextColor={enPlaca ? `${h.textoSecundario}80` : c.textoSecundario}
      {...(enPlaca ? { selectionColor: oro.medio, cursorColor: oro.medio } : {})}
      keyboardType={teclado}
      autoFocus={autoFocus}
      onSubmitEditing={alEnviar}
      onFocus={() => setEnfocado(true)}
      onBlur={() => setEnfocado(false)}
      editable={!deshabilitado}
      accessibilityLabel={etiquetaAccesible ?? etiquetaHablada(etiqueta)}
      accessibilityHint={error ?? ayuda}
      // `invalid` ya no está en el tipo de RN 0.86; se conserva para TalkBack y las pruebas.
      accessibilityState={{ invalid: conError, disabled: deshabilitado } as AccessibilityState}
      {...(conBarraListo ? { inputAccessoryViewID: idBarra } : {})}
      {...nativo}
      style={[
        tipo.cuerpo,
        {
          flex: 1,
          minHeight: ALTO_CAMPO - 3,
          color: deshabilitado ? c.textoDeshabilitado : enPlaca ? h.texto : c.texto,
          paddingHorizontal: 0,
          paddingVertical: espacio.m,
        },
        prefijo && !enPlaca ? ESTILO_CIFRA : null,
        enPlaca ? ESTILO_CIFRA_PLACA : null,
      ]}
    />
  );
  // La caja es una sola: el signo, lo escrito y el micrófono van adentro (pulida del 01-01-2027).
  const caja = (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: espacio.xs },
        enPlaca
          ? {
              borderBottomWidth: 1.5,
              borderBottomColor: conError ? h.faltante : enfocado ? oro.medio : h.linea,
            }
          : {
              minHeight: ALTO_CAMPO,
              paddingLeft: espacio.l,
              paddingRight: accesorio ? espacio.xs : espacio.l,
              borderRadius: radio.l,
              borderWidth: 1.5,
              borderColor: conError ? c.faltante : enfocado ? c.foco : c.borde,
              backgroundColor: deshabilitado ? c.superficieAlterna : c.superficie,
            },
      ]}
    >
      {prefijo ? (
        <Texto
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={
            enPlaca
              ? [ESTILO_CIFRA_PLACA, { color: valor === '' ? `${h.textoSecundario}80` : h.textoSecundario }]
              : [ESTILO_CIFRA, { color: c.textoSecundario, fontWeight: '400' }]
          }
        >
          {prefijo}
        </Texto>
      ) : null}
      {campo}
      {enPlaca ? <EsquemaFijo.Provider value="oscuro">{accesorio}</EsquemaFijo.Provider> : accesorio}
    </View>
  );
  // La ayuda normal va solo en la pista del campo (sin duplicarla al lector); la viva se lee al aparecer.
  const ayudaVisible = ayuda ? (
    <Texto
      variante="secundario"
      tono="secundario"
      {...(enPlaca ? { style: { color: h.textoSecundario } } : {})}
      {...(ayudaViva
        ? { accessibilityLiveRegion: 'polite' as const }
        : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const })}
      {...(testID ? { testID: `${testID}-ayuda` } : {})}
    >
      {ayuda}
    </Texto>
  ) : null;
  return (
    <View style={{ gap: espacio.s }}>
      <Texto
        variante="etiqueta"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        {...(enPlaca ? { style: { color: h.textoSecundario } } : {})}
      >
        {etiqueta}
      </Texto>
      {caja}
      {conError ? (
        <Texto
          variante="secundario"
          tono="faltante"
          {...(enPlaca ? { style: { color: h.faltante } } : {})}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Texto>
      ) : null}
      {/* Con error, la ayuda normal se calla; un resultado que hay que anunciar (ayuda viva) se muestra igual. */}
      {!conError || ayudaViva ? ayudaVisible : null}
      {acciones ?? null}
      {conBarraListo ? (
        <InputAccessoryView nativeID={idBarra} backgroundColor={c.superficieAlterna}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              paddingHorizontal: espacio.s,
              borderTopWidth: 1,
              borderTopColor: c.borde,
            }}
          >
            <Boton
              etiqueta={TEXTO_CERRAR_TECLADO}
              variante="texto"
              ancho="contenido"
              pista={PISTA_CERRAR_TECLADO}
              alPresionar={() => Keyboard.dismiss()}
              {...(testID ? { testID: `${testID}-listo` } : {})}
            />
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}
