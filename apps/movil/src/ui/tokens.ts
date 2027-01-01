/**
 * Tokens de diseño de Finanvoz (02-UX §15–§16): sobria, alto contraste, un solo acento,
 * modo oscuro desde v1, cifras tabulares. Colores de marca en `assets/marca/README.md`.
 *
 * Contrastes (WCAG AA, ≥ 4.5:1 para texto normal) calculados a mano para cada par
 * texto/fondo usado por los componentes; ver `tokens.test.ts`.
 */

export const marca = {
  claro: '#14A37F',
  acento: '#0E8A6E',
  oscuro: '#0A6B57',
  blanco: '#FFFFFF',
} as const;

export type EsquemaColor = 'claro' | 'oscuro';

export interface Colores {
  /** Fondo de pantalla. */
  fondo: string;
  /** Tarjetas, hojas y la barra de pestañas. */
  superficie: string;
  /** Superficie elevada o presionada. */
  superficieAlterna: string;
  /**
   * Borde decorativo de tarjetas y separadores (no identifica un control). ≥ 1.5:1 contra `superficie`
   * para distinguir la tarjeta; no entra en WCAG 1.4.11.
   */
  borde: string;
  /**
   * Borde de controles: campos sin foco, interruptor apagado y opciones sin elegir. ≥ 3:1 contra `fondo`,
   * `superficie` y `superficieAlterna` (WCAG 1.4.11, contraste de componentes; pase de M13).
   */
  bordeControl: string;
  /** Texto principal; ≥ 4.5:1 (AA) sobre `fondo`, `superficie` y `superficieAlterna`. */
  texto: string;
  /** Texto secundario y pestañas inactivas; ≥ 4.5:1 sobre `fondo`, `superficie` y `superficieAlterna`. */
  textoSecundario: string;
  /** Texto deshabilitado; solo para elementos inactivos (exentos de AA). */
  textoDeshabilitado: string;
  /**
   * El único color de acento: botones primarios, pestaña activa, interruptores. ≥ 3:1 contra `fondo`,
   * `superficie` y `superficieAlterna` (WCAG 1.4.11).
   */
  acento: string;
  /** Texto e íconos sobre `acento`; ≥ 4.5:1 (AA). */
  sobreAcento: string;
  /** Acento como texto sobre `fondo`, `superficie` o `superficieAlterna` (enlaces y botón de texto); ≥ 4.5:1. */
  acentoTexto: string;
  /**
   * Solo para el faltante (02-UX §14: "nunca en rojo salvo el faltante"). Siempre acompañado
   * de texto: ninguna información solo por color. ≥ 4.5:1 sobre `fondo`, `superficie` y `superficieAlterna`.
   */
  faltante: string;
  /** Fondo del aviso inferior (toast); contraste con `sobreAviso` y `avisoAccion`. */
  aviso: string;
  /** Texto del aviso; ≥ 4.5:1 sobre `aviso`. */
  sobreAviso: string;
  /** Acción dentro del aviso ("Deshacer"); ≥ 4.5:1 sobre `aviso`. */
  avisoAccion: string;
  /** Anillo de foco y de campo activo; ≥ 3:1 contra `fondo` y `superficie` (WCAG 1.4.11). */
  foco: string;
  /** Velo detrás de hojas y del bloqueo. */
  velo: string;
  /** Dock de voz (dirección B): verde pino al pie de Asistente, Movimientos y Cuentas. */
  dock: string;
  /** Botones laterales del dock («Escribir», «¿Me alcanza?», «Buscar», «Agregar»). */
  dockBoton: string;
  /** Texto e íconos sobre `dock` y `dockBoton`; ≥ 4.5:1 (AA). */
  sobreDock: string;
  /** El micrófono del dock (menta); ≥ 3:1 contra `dock` (WCAG 1.4.11). */
  microfono: string;
  /** Ícono sobre `microfono`; ≥ 4.5:1. */
  sobreMicrofono: string;
  /** Riel del selector Asistente · Movimientos · Cuentas. */
  segmento: string;
  /** Segmento elegido del selector (el círculo de Tú va en `superficie`, como en B1 y B6). */
  segmentoActivo: string;
  /** Cuadro del ícono de categoría o de cuenta; el ícono va en `acento` (≥ 3:1). */
  iconoFondo: string;
  /** Fondo de lo que pide atención sin ser error (frase por revisar). */
  atencion: string;
  /** Texto e ícono sobre `atencion`; ≥ 4.5:1. */
  sobreAtencion: string;
}

/**
 * Paleta del rediseño del 28-12-2026 (`docs/diseno/esfera/README.md`): Obsidiana #0B1210, Bosque #102820, Esmeralda
 * #0C7555, Menta #B5E9D1 y Marfil #F4F5F0. En claro manda el marfil con la esmeralda para actuar; en oscuro, la
 * obsidiana con la menta. El dorado (`oro`) solo es metal: la Esfera, el grabado de las tarjetas y el botón de voz.
 */
export const colores: Record<EsquemaColor, Colores> = {
  claro: {
    /** Marfil. */
    fondo: '#F4F5F0',
    superficie: '#FFFFFF',
    superficieAlterna: '#E7EBE4',
    borde: '#CBD2CB',
    bordeControl: '#75827C',
    /** Obsidiana. */
    texto: '#0B1210',
    textoSecundario: '#4C5A54',
    textoDeshabilitado: '#98A39E',
    /** Esmeralda. */
    acento: '#0C7555',
    sobreAcento: '#FFFFFF',
    acentoTexto: '#0A6448',
    faltante: '#B3261E',
    aviso: '#102820',
    sobreAviso: '#F4F5F0',
    avisoAccion: '#B5E9D1',
    foco: '#0C7555',
    velo: 'rgba(11,18,16,0.5)',
    dock: '#F4F5F0',
    dockBoton: '#E7EBE4',
    sobreDock: '#0B1210',
    microfono: '#0C7555',
    sobreMicrofono: '#FFFFFF',
    segmento: '#E7EBE4',
    segmentoActivo: '#FFFFFF',
    iconoFondo: '#E1EEE7',
    atencion: '#F7EBCB',
    sobreAtencion: '#5A4310',
  },
  oscuro: {
    /** Obsidiana. */
    fondo: '#0B1210',
    superficie: '#131E1A',
    superficieAlterna: '#1B2924',
    borde: '#34453E',
    bordeControl: '#6D7F77',
    texto: '#F0F3EE',
    textoSecundario: '#A2B4AC',
    textoDeshabilitado: '#5F6C67',
    /** Menta. */
    acento: '#B5E9D1',
    sobreAcento: '#0B1210',
    acentoTexto: '#B5E9D1',
    faltante: '#FF9A8F',
    aviso: '#E7EBE4',
    sobreAviso: '#0B1210',
    avisoAccion: '#0A6448',
    foco: '#B5E9D1',
    velo: 'rgba(0,0,0,0.64)',
    dock: '#0B1210',
    dockBoton: '#1B2924',
    sobreDock: '#F0F3EE',
    microfono: '#10805E',
    sobreMicrofono: '#F9FBF8',
    segmento: '#131E1A',
    segmentoActivo: '#263832',
    iconoFondo: '#1A2F27',
    atencion: '#33290F',
    sobreAtencion: '#F0D595',
  },
};

/**
 * El metal dorado, solo en objetos: la Esfera, el grabado de las tarjetas y el botón «Dime qué gastaste». Nunca es color
 * de texto sobre marfil ni de estado.
 */
export const oro = {
  /** Aro de los días que faltan sobre marfil u obsidiana; ≥ 3:1 en claro contra `fondo` no aplica: el texto lo dice. */
  linea: '#C9A052',
  claro: '#FBEECB',
  medio: '#E3C486',
  sombra: '#A98246',
  /** Ícono sobre el metal. */
  tinta: '#0B2A20',
  /** Texto dorado sobre la placa oscura; ≥ 4.5:1 sobre `heroeDia.fondo`. */
  sobreOscuro: '#F0D595',
} as const;

/** Degradado de marca (bienvenida, ícono, bloqueo). */
export const degradadoMarca = [marca.claro, marca.oscuro] as const;

// ——— Dirección B+ «Viva» (`docs/diseno/direccion-b-plus/`, D0) ———

/**
 * Familias de color de las categorías (D0): cada gasto lleva un mosaico claro con su ícono oscuro, y su color de barra
 * en «En qué se fue». Las seis primeras son las del tablero; `otros` (gris) es nuestra para lo que no cae en ellas.
 */
export type FamiliaCategoria =
  'antojos' | 'comidaFuera' | 'super' | 'transporte' | 'salidas' | 'casa' | 'otros';

export interface PaletaCategoria {
  /** Fondo del cuadro del ícono. */
  readonly mosaico: string;
  /** Ícono sobre `mosaico`; ≥ 4.5:1 (más que el 3:1 que pide WCAG 1.4.11 a un gráfico). */
  readonly icono: string;
  /** Segmento de la barra y punto de la leyenda (la leyenda dice nombre y cifra: el color nunca va solo). */
  readonly barra: string;
}

/**
 * Esmaltes: tonos hondos de la misma familia, con texto blanco legible encima de `barra` en claro (las piezas de «En qué
 * se te va»). En oscuro, la barra sube de luz para separarse del fondo.
 */
export const coloresCategoria: Record<EsquemaColor, Record<FamiliaCategoria, PaletaCategoria>> = {
  claro: {
    antojos: { mosaico: '#F5E9CF', icono: '#6B4A0C', barra: '#8F6A1E' },
    comidaFuera: { mosaico: '#F6E2D8', icono: '#8A3D1F', barra: '#A8512F' },
    super: { mosaico: '#DCEEE5', icono: '#0A5A42', barra: '#0C6B4E' },
    transporte: { mosaico: '#DEE7F0', icono: '#214A6E', barra: '#28567D' },
    salidas: { mosaico: '#EDE0EA', icono: '#5F3456', barra: '#6D3F63' },
    casa: { mosaico: '#E1E8EA', icono: '#33505A', barra: '#3D5A63' },
    otros: { mosaico: '#E9EBE6', icono: '#48544F', barra: '#5B6762' },
  },
  oscuro: {
    antojos: { mosaico: '#33290F', icono: '#F0D595', barra: '#AB8230' },
    comidaFuera: { mosaico: '#3A2118', icono: '#F3B59B', barra: '#BF6440' },
    super: { mosaico: '#12322A', icono: '#9ADFC0', barra: '#16835F' },
    transporte: { mosaico: '#172A3B', icono: '#A9C9E6', barra: '#3F76A5' },
    salidas: { mosaico: '#311F2D', icono: '#DDB4D2', barra: '#935888' },
    casa: { mosaico: '#1C2A2F', icono: '#B4CBD3', barra: '#557C88' },
    otros: { mosaico: '#222B28', icono: '#C0CBC6', barra: '#74827C' },
  },
};

/** A qué familia de color va cada categoría del catálogo (`04 §2.3`); las que no están, a `otros`. */
const FAMILIA_DE_CATEGORIA: Readonly<Record<string, FamiliaCategoria>> = {
  antojos: 'antojos',
  regalos: 'antojos',
  regalo_recibido: 'antojos',
  comida_fuera: 'comidaFuera',
  mascotas: 'comidaFuera',
  super: 'super',
  salud: 'super',
  cuidado_personal: 'super',
  sueldo: 'super',
  honorarios: 'super',
  ventas: 'super',
  reembolso: 'super',
  rendimientos: 'super',
  otros_ingresos: 'super',
  transporte: 'transporte',
  gasolina: 'transporte',
  viajes: 'transporte',
  tecnologia: 'transporte',
  entretenimiento: 'salidas',
  deporte: 'salidas',
  ropa: 'salidas',
  suscripciones: 'salidas',
  educacion: 'salidas',
  vivienda: 'casa',
  hogar: 'casa',
  servicios: 'casa',
  apoyo_familiar: 'casa',
};

export function familiaDeCategoria(slug: string | null | undefined): FamiliaCategoria {
  return (slug ? FAMILIA_DE_CATEGORIA[slug] : undefined) ?? 'otros';
}

/**
 * La barra de tu dinero (D1, D7) y «Cómo lo calculé» de una compra (D4): apartado · colchón · libre, y la compra en
 * coral. La leyenda nombra cada parte con su cifra.
 */
export interface ColoresDinero {
  readonly apartado: string;
  readonly colchon: string;
  readonly libre: string;
  readonly compra: string;
  /** Lo que se recorta de la barra del día al registrar (D3). */
  readonly recorte: string;
}

export const coloresDinero: Record<EsquemaColor, ColoresDinero> = {
  claro: { apartado: '#102820', colchon: '#7DAE99', libre: '#0C7555', compra: '#A8512F', recorte: '#EBC7B8' },
  oscuro: {
    apartado: '#5F8F7D',
    colchon: '#8FB3A6',
    libre: '#B5E9D1',
    compra: '#D07A55',
    recorte: '#6B3B2A',
  },
};

/** Tus cuentas como tarjetas (D6): efectivo esmeralda, débito azul noche, crédito ciruela; sin logotipos de bancos. */
export type ClaseCuenta = 'efectivo' | 'debito' | 'credito';

export interface ColoresCuenta {
  readonly fondo: string;
  /** Nombre y cifra; ≥ 4.5:1 sobre `fondo`. */
  readonly texto: string;
  /** El renglón de abajo («Lo contaste el vie 23»); ≥ 4.5:1 sobre `fondo`. */
  readonly textoSecundario: string;
  /** Los círculos decorativos de la esquina. */
  readonly adorno: string;
  /** Anillo de uso, mosaico e ícono del crédito fuera de su tarjeta (sobre `superficie`); ≥ 3:1. */
  readonly acento: string;
}

export const coloresCuenta: Record<EsquemaColor, Record<ClaseCuenta, ColoresCuenta>> = {
  claro: {
    efectivo: {
      fondo: '#0B5A43',
      texto: '#FFFFFF',
      textoSecundario: '#CFE6DB',
      adorno: '#14694F',
      acento: '#0C7555',
    },
    debito: {
      fondo: '#143C5E',
      texto: '#FFFFFF',
      textoSecundario: '#CBDAE8',
      adorno: '#1D4A70',
      acento: '#28567D',
    },
    credito: {
      fondo: '#4C2459',
      texto: '#FFFFFF',
      textoSecundario: '#E2D0E8',
      adorno: '#5B2F69',
      acento: '#6D3F7C',
    },
  },
  oscuro: {
    // Sin blanco puro (`02 §16`).
    efectivo: {
      fondo: '#0B5A43',
      texto: '#F4F5F0',
      textoSecundario: '#CFE6DB',
      adorno: '#14694F',
      acento: '#5FBF9B',
    },
    debito: {
      fondo: '#143C5E',
      texto: '#F4F5F0',
      textoSecundario: '#CBDAE8',
      adorno: '#1D4A70',
      acento: '#86B2D8',
    },
    credito: {
      fondo: '#4C2459',
      texto: '#F4F5F0',
      textoSecundario: '#E2D0E8',
      adorno: '#5B2F69',
      acento: '#C79BD6',
    },
  },
};

/** «Te escucho» (D2): pantalla completa verde pino mientras escucha. */
export interface ColoresEscucha {
  readonly fondo: string;
  /** La frase en vivo y los botones; ≥ 4.5:1 sobre `fondo`. */
  readonly texto: string;
  /** «Voy entendiendo» y la pista de abajo; ≥ 4.5:1 sobre `fondo`. */
  readonly textoSecundario: string;
  /** Chips de lo que se va entendiendo y la píldora «Te escucho». */
  readonly chip: string;
  /** El chip ya seguro (la cifra) en menta, con su texto en pino. */
  readonly chipListo: string;
  readonly sobreChipListo: string;
  /** Filo del chip que todavía no termina («Efectivo …»); ≥ 3:1 sobre `fondo`. */
  readonly filoTentativo: string;
  /** Líneas finas entre lo que se va entendiendo. */
  readonly linea: string;
}

/**
 * La placa de arriba de Inicio (28-12): bosque oscuro en los dos temas, donde vive la Esfera. `fondo` es el color en que
 * termina el sombreado, para que la placa y lo que sigue sean una sola pieza.
 */
export const heroeDia: Record<
  EsquemaColor,
  {
    readonly fondo: string;
    readonly texto: string;
    readonly textoSecundario: string;
    readonly faltante: string;
    readonly linea: string;
    /** La ventanilla de la fecha en la Esfera, como la de un reloj (con `oro.tinta` encima). */
    readonly ventana: string;
    /** La pastilla para decir un gasto. */
    readonly pastilla: string;
    /** Lo que entra y las líneas de las gráficas; ≥ 4.5:1 sobre `fondo`. */
    readonly entra: string;
  }
> = {
  claro: {
    fondo: '#14211D',
    texto: '#FFFFFF',
    textoSecundario: '#C5D6CE',
    faltante: '#FFB4A2',
    linea: '#4A6058',
    ventana: '#F4F5F0',
    pastilla: '#1B2C27',
    entra: '#8FE3C2',
  },
  oscuro: {
    fondo: '#14211D',
    texto: '#EEF2EC',
    textoSecundario: '#C5D6CE',
    faltante: '#FFB4A2',
    linea: '#4A6058',
    ventana: '#E6E3D6',
    pastilla: '#1B2C27',
    entra: '#8FE3C2',
  },
};

export const coloresEscucha: Record<EsquemaColor, ColoresEscucha> = {
  claro: {
    linea: '#2C4239',
    fondo: '#14211D',
    texto: '#FFFFFF',
    textoSecundario: '#A9C2B7',
    chip: '#1A2F27',
    chipListo: '#B5E9D1',
    sobreChipListo: '#0B1210',
    filoTentativo: '#8FB3A6',
  },
  oscuro: {
    linea: '#2C4239',
    fondo: '#14211D',
    texto: '#F4F5F0',
    textoSecundario: '#A9C2B7',
    chip: '#1A2F27',
    chipListo: '#B5E9D1',
    sobreChipListo: '#0B1210',
    filoTentativo: '#8FB3A6',
  },
};

/**
 * El orbe (D0): esmeralda con una sombra interior abajo a la derecha y un halo. Respira en reposo (escala del halo 1 →
 * 1.22 en 3.2 s) y lanza ondas al escuchar; quieto con «Reducir movimiento».
 */
export const orbe = {
  luz: '#1C9A73',
  profundo: '#085A41',
  sombraMicrofono: '#0B1210',
  nucleo: '#0C7555',
  sombra: '#085A41',
  halo: '#7CCBAA',
  /** Opacidad del halo en claro y en oscuro. */
  opacidadHalo: { claro: 0.3, oscuro: 0.22 },
  escalaRespiro: 1.22,
  cicloRespiroMs: 3200,
  cicloOndaMs: 1800,
} as const;

/**
 * Escala de espaciado en dp (base 4). En `gap` y `padding` de pantallas usa solo estos valores
 * (y `margenPantalla`); guía en `README.md` de esta carpeta.
 */
export const espacio = {
  xxs: 2,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Margen lateral de pantalla (= `espacio.l`; escala completa en `README.md`). */
export const margenPantalla = espacio.l;

export const radio = {
  s: 8,
  m: 14,
  l: 20,
  /** Hojas, burbujas del asistente y tarjetas hero. */
  xl: 28,
  pastilla: 999,
} as const;

/**
 * Sombras suaves (iOS shadow* + Android elevation). Usar sobre `superficie` en modo claro;
 * en oscuro, elevación ligera sin halo verde.
 */
export const sombra = {
  tarjeta: {
    claro: {
      // Neutra y difusa: la verde de antes, en Android, dejaba un filo de color bajo cada tarjeta.
      shadowColor: '#0B1210',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 18,
      elevation: 1,
    },
    oscuro: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 4,
    },
  },
  aviso: {
    claro: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 16,
      elevation: 6,
    },
    oscuro: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.45,
      shadowRadius: 12,
      elevation: 8,
    },
  },
} as const;

/** Objetivo táctil mínimo (02-UX §15, RNF-08). */
export const OBJETIVO_TACTIL_MIN = 48;

/** Amplía el área táctil cuando el control visible mide menos de 48 dp. */
export const hitSlopTactil = {
  top: espacio.s,
  bottom: espacio.s,
  left: espacio.s,
  right: espacio.s,
} as const;

/**
 * Duración mínima del aviso con "Deshacer" (02-UX §1.3, RF-REG-04). Android puede pedir más (ajuste "Tiempo
 * para actuar" de accesibilidad) y con lector de pantalla no se cierra solo.
 */
export const DURACION_AVISO_MS = 10_000;

/**
 * Geist 300–800 (rediseño del 28-12-2026). Va enlazada en la build con el plugin `expo-font` de `app.json`
 * (`assets/fuentes`, licencia OFL): en iOS la familia sale del archivo y en Android es una familia XML con sus
 * pesos, así que basta `fontFamily` + `fontWeight`. Un `Text` no hereda la familia de otro que no lo contenga:
 * todo estilo de texto la lleva, por eso vive en `tipo` y en las etiquetas de abajo.
 */
export const FUENTE = 'Geist';

/**
 * Escala tipográfica. Tamaños en sp: escalan con la preferencia del sistema (texto al 200 %);
 * por eso ningún componente fija alto ni corta líneas de cifras.
 */
export const tipo = {
  cifraHeroe: {
    fontFamily: FUENTE,
    fontSize: 50,
    lineHeight: 58,
    fontWeight: '400' as const,
    letterSpacing: -2,
  },
  cifraGrande: {
    fontFamily: FUENTE,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '500' as const,
    letterSpacing: -1.1,
  },
  titulo: {
    fontFamily: FUENTE,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600' as const,
    letterSpacing: -0.7,
  },
  subtitulo: {
    fontFamily: FUENTE,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600' as const,
    letterSpacing: -0.4,
  },
  /** Lo que dice el asistente: texto grande, sin burbuja. */
  voz: {
    fontFamily: FUENTE,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '400' as const,
    letterSpacing: -0.3,
  },
  cuerpo: {
    fontFamily: FUENTE,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '400' as const,
    letterSpacing: -0.2,
  },
  cuerpoFuerte: {
    fontFamily: FUENTE,
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '500' as const,
    letterSpacing: -0.2,
  },
  secundario: {
    fontFamily: FUENTE,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400' as const,
    letterSpacing: -0.1,
  },
  etiqueta: {
    fontFamily: FUENTE,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500' as const,
    letterSpacing: -0.1,
  },
  pequeno: {
    fontFamily: FUENTE,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
} as const;

export type VarianteTexto = keyof typeof tipo;

/** Las cifras usan números tabulares para que no "bailen" al cambiar (02-UX §16). */
export const NUMEROS_TABULARES = ['tabular-nums'] as const;

/**
 * Barra de abajo (`02 §2`, rediseño del 28-12-2026): Inicio · Análisis · micrófono · Cuentas · Plan. «Tú» se abre desde
 * el círculo de la cabecera.
 */
export const barraInferior = {
  segmentos: [
    { ruta: 'hoy', etiqueta: 'Inicio' },
    { ruta: 'movimientos', etiqueta: 'Análisis' },
    { ruta: 'cuentas', etiqueta: 'Cuentas' },
    { ruta: 'planear', etiqueta: 'Plan' },
  ],
  tu: { ruta: 'tu', etiqueta: 'Tú' },
  altoBoton: 56,
  icono: 24,
  microfono: 56,
  margenSuperior: 6,
  margenLateral: espacio.s,
  /** El indicador de inicio del iPhone ya trae aire: la barra se acerca un poco para no verse alta. */
  recorteInferior: espacio.s,
  etiqueta: { fontFamily: FUENTE, fontSize: 12, lineHeight: 16 },
} as const;

/** Cabecera de cada pestaña: título, acción y el círculo de Tú. */
export const cabeceraSeccion = { alto: 56, circulo: 48 } as const;

/** Medidas del dock de voz (B1: 84 de alto, radio 32, botones de 118 × 52 y micrófono de 68). */
export const dockVoz = {
  alto: 84,
  radio: 32,
  margenLateral: espacio.m,
  anchoBoton: 118,
  altoBoton: 52,
  microfono: 68,
  /** Anillo de 6 alrededor del micrófono. */
  anillo: 6,
  etiqueta: { fontFamily: FUENTE, fontSize: 15, lineHeight: 20, fontWeight: '700' as const },
} as const;
