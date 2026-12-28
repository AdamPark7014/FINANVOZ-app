import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { espacio, etiquetaHablada, FUENTE, useTema } from '../../ui';

export function TituloSeccion({
  titulo,
  cifra,
  testID,
  etiqueta,
}: {
  titulo: string;
  cifra?: string | undefined;
  testID?: string;
  etiqueta?: string;
}) {
  const { c } = useTema();
  return (
    <Text
      accessibilityRole="header"
      {...(testID ? { testID } : {})}
      accessibilityLabel={etiqueta ?? etiquetaHablada([titulo, cifra].filter(Boolean).join(', '))}
      style={{
        fontFamily: FUENTE,
        flexShrink: 1,
        fontSize: 22,
        lineHeight: 28,
        fontWeight: '600',
        letterSpacing: -0.4,
        color: c.texto,
      }}
    >
      {titulo}
      {cifra ? (
        <Text style={{ fontWeight: '400', color: c.textoSecundario, fontVariant: ['tabular-nums'] }}>
          {`  ${cifra}`}
        </Text>
      ) : null}
    </Text>
  );
}

/** Una sección abierta: título grande, su acción y el contenido directo sobre el fondo (sin caja). */
export function SeccionAbierta({
  titulo,
  tituloAccesible,
  cifra,
  accion,
  testID,
  children,
}: {
  titulo: string;
  tituloAccesible?: string;
  cifra?: string;
  accion?: ReactNode;
  testID: string;
  children: ReactNode;
}) {
  return (
    <View testID={testID} style={{ gap: espacio.m }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: espacio.m,
        }}
      >
        <TituloSeccion
          titulo={titulo}
          cifra={cifra}
          testID={`${testID}-titulo`}
          {...(tituloAccesible ? { etiqueta: tituloAccesible } : {})}
        />
        {accion}
      </View>
      {children}
    </View>
  );
}
