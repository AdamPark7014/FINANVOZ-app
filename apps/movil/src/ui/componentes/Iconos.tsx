import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type SFSymbol = Extract<SymbolViewProps['name'], string>;

/**
 * Íconos de línea de la dirección B (`docs/diseno/direccion-b/`), con los mismos trazos que los tableros (estilo
 * Lucide, retícula de 24). Son decorativos: quien los usa pone el nombre en su etiqueta accesible, así que el lector
 * nunca los lee (`02 §15`: ninguna información solo por ícono).
 */
export type NombreIcono =
  | 'microfono'
  | 'teclado'
  | 'buscar'
  | 'mas'
  | 'atras'
  | 'chevronDerecha'
  | 'chevronAbajo'
  | 'palomita'
  | 'alerta'
  | 'vaso'
  | 'cubiertos'
  | 'carrito'
  | 'boleto'
  | 'coche'
  | 'tarjeta'
  | 'billete'
  | 'banco'
  | 'moneda'
  | 'casa'
  | 'rayo'
  | 'corazon'
  | 'regalo'
  | 'camisa'
  | 'celular'
  | 'repetir'
  | 'libro'
  | 'personas'
  | 'porcentaje'
  | 'cerrar'
  | 'llama'
  | 'campana'
  | 'candado'
  | 'nube'
  | 'escudo'
  | 'destello'
  | 'pregunta'
  | 'sol'
  | 'documento'
  | 'calendario'
  | 'cuadricula'
  | 'persona'
  | 'descargar'
  | 'basura'
  | 'reloj'
  | 'flechaArriba'
  | 'flechaAbajo'
  | 'lapiz'
  | 'grafica'
  | 'tendencia'
  | 'diana'
  | 'gota'
  | 'wifi'
  | 'tele'
  | 'tijeras'
  | 'gasolina'
  | 'avion'
  | 'huella'
  | 'pesas'
  | 'sillon'
  | 'bocina';

/** SF Symbols de cada ícono (iPhone). */
const SIMBOLO_IOS: Record<NombreIcono, SFSymbol> = {
  microfono: 'mic',
  teclado: 'keyboard',
  buscar: 'magnifyingglass',
  mas: 'plus',
  atras: 'chevron.left',
  chevronDerecha: 'chevron.right',
  chevronAbajo: 'chevron.down',
  palomita: 'checkmark',
  alerta: 'exclamationmark.triangle',
  vaso: 'cup.and.saucer',
  cubiertos: 'fork.knife',
  carrito: 'cart',
  boleto: 'ticket',
  coche: 'car',
  tarjeta: 'creditcard',
  billete: 'banknote',
  banco: 'building.columns',
  moneda: 'dollarsign.circle',
  casa: 'house',
  rayo: 'bolt',
  corazon: 'heart',
  regalo: 'gift',
  camisa: 'tshirt',
  celular: 'iphone',
  repetir: 'arrow.triangle.2.circlepath',
  libro: 'book',
  personas: 'person.2',
  porcentaje: 'percent',
  cerrar: 'xmark',
  llama: 'flame',
  campana: 'bell',
  candado: 'lock',
  nube: 'icloud',
  escudo: 'checkmark.shield',
  destello: 'sparkles',
  pregunta: 'questionmark.circle',
  sol: 'circle.lefthalf.filled',
  documento: 'doc.text',
  calendario: 'calendar',
  cuadricula: 'square.grid.2x2',
  persona: 'person',
  descargar: 'arrow.down.circle',
  basura: 'trash',
  reloj: 'clock',
  flechaArriba: 'arrow.up.right',
  flechaAbajo: 'arrow.down.left',
  lapiz: 'pencil',
  grafica: 'chart.bar',
  tendencia: 'chart.line.uptrend.xyaxis',
  diana: 'target',
  gota: 'drop',
  wifi: 'wifi',
  tele: 'tv',
  tijeras: 'scissors',
  gasolina: 'fuelpump',
  avion: 'airplane',
  huella: 'pawprint',
  pesas: 'dumbbell',
  sillon: 'sofa',
  bocina: 'speaker.wave.2',
};

function trazos(nombre: NombreIcono): ReactNode {
  switch (nombre) {
    case 'gota':
      return (
        <Path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
      );
    case 'wifi':
      return <Path d="M12 20h.01M2 8.8a15 15 0 0 1 20 0M5 12.9a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0" />;
    case 'tele':
      return (
        <>
          <Rect x={2} y={7} width={20} height={14} rx={2} />
          <Path d="m17 2-5 5-5-5" />
        </>
      );
    case 'tijeras':
      return (
        <>
          <Circle cx={6} cy={6} r={3} />
          <Circle cx={6} cy={18} r={3} />
          <Path d="M8.1 8.1 12 12M20 4 8.1 15.9M14.8 14.8 20 20" />
        </>
      );
    case 'gasolina':
      return (
        <Path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.8a2 2 0 0 0-.6-1.4L18 5" />
      );
    case 'avion':
      return (
        <Path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      );
    case 'huella':
      return (
        <>
          <Circle cx={11} cy={4} r={2} />
          <Circle cx={18} cy={8} r={2} />
          <Circle cx={20} cy={16} r={2} />
          <Path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.8 1c-.5-1.3-1.4-2.3-2.7-2.7A3.5 3.5 0 0 1 5.5 10z" />
        </>
      );
    case 'pesas':
      return <Path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />;
    case 'sillon':
      return (
        <Path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H7v-2a2 2 0 0 0-4 0zM5 18v2M19 18v2" />
      );
    case 'bocina':
      return <Path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.8 5.2a9.6 9.6 0 0 1 0 13.6" />;
    case 'microfono':
      return (
        <>
          <Rect x={9} y={2} width={6} height={12} rx={3} />
          <Path d="M5 10v1a7 7 0 0 0 14 0v-1" />
          <Path d="M12 18v4" />
        </>
      );
    case 'teclado':
      return (
        <>
          <Rect x={2} y={6} width={20} height={12} rx={2} />
          <Path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
        </>
      );
    case 'buscar':
      return (
        <>
          <Circle cx={11} cy={11} r={7} />
          <Path d="m20 20-3.5-3.5" />
        </>
      );
    case 'mas':
      return <Path d="M12 5v14M5 12h14" />;
    case 'atras':
      return <Path d="M19 12H5m7 7-7-7 7-7" />;
    case 'chevronDerecha':
      return <Path d="m9 18 6-6-6-6" />;
    case 'chevronAbajo':
      return <Path d="m6 9 6 6 6-6" />;
    case 'palomita':
      return <Path d="M20 6 9 17l-5-5" />;
    case 'cerrar':
      return <Path d="M18 6 6 18M6 6l12 12" />;
    case 'llama':
      return (
        <Path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      );
    case 'alerta':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 7.5v5M12 16.5h.01" />
        </>
      );
    case 'vaso':
      return (
        <>
          <Path d="m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8" />
          <Path d="M5 8h14" />
          <Path d="M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0" />
          <Path d="m12 8 1-6h2" />
        </>
      );
    case 'cubiertos':
      return (
        <>
          <Path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <Path d="M7 2v20" />
          <Path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </>
      );
    case 'carrito':
      return (
        <>
          <Circle cx={8} cy={21} r={1} />
          <Circle cx={19} cy={21} r={1} />
          <Path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </>
      );
    case 'boleto':
      return (
        <>
          <Path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <Path d="M13 5v2M13 17v2M13 11v2" />
        </>
      );
    case 'coche':
      return (
        <>
          <Path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.6A2 2 0 0 0 13.7 6H6.3a2 2 0 0 0-1.6.8L2 10.5V16c0 .6.4 1 1 1h2" />
          <Circle cx={7} cy={17} r={2} />
          <Circle cx={17} cy={17} r={2} />
          <Path d="M9 17h6" />
        </>
      );
    case 'tarjeta':
      return (
        <>
          <Rect x={2} y={5} width={20} height={14} rx={2} />
          <Path d="M2 10h20" />
        </>
      );
    case 'billete':
      return (
        <>
          <Rect x={2} y={6} width={20} height={12} rx={2} />
          <Circle cx={12} cy={12} r={2.5} />
          <Path d="M6 12h.01M18 12h.01" />
        </>
      );
    case 'banco':
      return <Path d="M3 21h18M5 18v-7M9.5 18v-7M14.5 18v-7M19 18v-7M12 3l9 5H3z" />;
    case 'moneda':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 6.5v11M15 9.2c0-1.2-1.3-1.9-3-1.9s-3 .8-3 2 1.3 1.7 3 2.1 3 1 3 2.3-1.3 2-3 2-3-.8-3-2" />
        </>
      );
    case 'casa':
      return (
        <>
          <Path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <Path d="M9 22V12h6v10" />
        </>
      );
    case 'rayo':
      return <Path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />;
    case 'corazon':
      return (
        <Path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      );
    case 'regalo':
      return (
        <>
          <Rect x={3} y={8} width={18} height={4} rx={1} />
          <Path d="M12 8v13" />
          <Path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <Path d="M7.5 8a2.5 2.5 0 0 1 0-5C9.5 3 11 5.5 12 8c1-2.5 2.5-5 4.5-5a2.5 2.5 0 0 1 0 5" />
        </>
      );
    case 'camisa':
      return (
        <Path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
      );
    case 'celular':
      return (
        <>
          <Rect x={5} y={2} width={14} height={20} rx={2} />
          <Path d="M12 18h.01" />
        </>
      );
    case 'repetir':
      return (
        <>
          <Path d="m17 2 4 4-4 4" />
          <Path d="M3 11v-1a4 4 0 0 1 4-4h14" />
          <Path d="m7 22-4-4 4-4" />
          <Path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </>
      );
    case 'libro':
      return <Path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />;
    case 'personas':
      return (
        <>
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <Circle cx={9} cy={7} r={4} />
          <Path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      );
    case 'campana':
      return (
        <>
          <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </>
      );
    case 'candado':
      return (
        <>
          <Rect x={4} y={11} width={16} height={10} rx={2} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      );
    case 'nube':
      return <Path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />;
    case 'escudo':
      return (
        <>
          <Path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <Path d="m9 12 2 2 4-4" />
        </>
      );
    case 'destello':
      return (
        <>
          <Path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z" />
          <Path d="M20 3v4M22 5h-4" />
        </>
      );
    case 'pregunta':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3M12 17h.01" />
        </>
      );
    case 'sol':
      return (
        <>
          <Circle cx={12} cy={12} r={4} />
          <Path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </>
      );
    case 'documento':
      return (
        <>
          <Path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <Path d="M14 2v4a2 2 0 0 0 2 2h4M10 13H8M16 17H8M16 13h-2" />
        </>
      );
    case 'calendario':
      return (
        <>
          <Rect x={3} y={4} width={18} height={18} rx={2} />
          <Path d="M16 2v4M8 2v4M3 10h18" />
        </>
      );
    case 'cuadricula':
      return (
        <>
          <Rect x={3} y={3} width={7} height={7} rx={1.5} />
          <Rect x={14} y={3} width={7} height={7} rx={1.5} />
          <Rect x={3} y={14} width={7} height={7} rx={1.5} />
          <Rect x={14} y={14} width={7} height={7} rx={1.5} />
        </>
      );
    case 'persona':
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M20 21a8 8 0 0 0-16 0" />
        </>
      );
    case 'descargar':
      return (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <Path d="m7 10 5 5 5-5M12 15V3" />
        </>
      );
    case 'basura':
      return (
        <>
          <Path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </>
      );
    case 'reloj':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 7v5l3 2" />
        </>
      );
    case 'flechaArriba':
      return <Path d="M7 17 17 7M7 7h10v10" />;
    case 'flechaAbajo':
      return <Path d="M17 7 7 17M17 17H7V7" />;
    case 'lapiz':
      return (
        <>
          <Path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z" />
        </>
      );
    case 'grafica':
      return (
        <>
          <Path d="M3 3v16a2 2 0 0 0 2 2h16" />
          <Path d="M18 17V9M13 17V5M8 17v-3" />
        </>
      );
    case 'tendencia':
      return <Path d="M3 17.5 9 11l4 3.6L21 6M15.5 6H21v5.5" />;
    case 'diana':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Circle cx={12} cy={12} r={5} />
          <Circle cx={12} cy={12} r={1} />
        </>
      );
    case 'porcentaje':
      return (
        <>
          <Path d="M19 5 5 19" />
          <Circle cx={6.5} cy={6.5} r={2.5} />
          <Circle cx={17.5} cy={17.5} r={2.5} />
        </>
      );
  }
}

/** Ícono de línea (decorativo, oculto al lector). `grosor` en unidades de la retícula de 24. */
export function Icono({
  nombre,
  color,
  tamano = 20,
  grosor = 1.8,
  relleno = 'none',
  testID,
}: {
  nombre: NombreIcono;
  color: string;
  /** Color por dentro del trazo (la pestaña elegida); en iPhone el símbolo sube de peso. */
  relleno?: string;
  tamano?: number;
  grosor?: number;
  testID?: string;
}) {
  const dibujo = (
    <Svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill={relleno}
      stroke={color}
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(testID ? { testID } : {})}
    >
      {trazos(nombre)}
    </Svg>
  );
  if (Platform.OS !== 'ios') return dibujo;
  // En iPhone, el símbolo del sistema; el trazo propio queda de respaldo.
  return (
    <SymbolView
      name={SIMBOLO_IOS[nombre]}
      size={tamano}
      tintColor={color}
      weight={grosor >= 2.4 ? 'semibold' : grosor >= 2 ? 'medium' : 'regular'}
      fallback={dibujo}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(testID ? { testID } : {})}
    />
  );
}

/**
 * Anillo del temporizador de «Deshacer» (B2): el riel en `riel` y lo que falta en `color`, empezando arriba. `parte`
 * va de 0 (se acabó) a 1 (recién registrado).
 */
export function AnilloTiempo({
  parte,
  color,
  riel,
  tamano = 20,
}: {
  parte: number;
  color: string;
  riel: string;
  tamano?: number;
}) {
  const r = 9;
  const vuelta = 2 * Math.PI * r;
  const lleno = Math.max(0, Math.min(1, parte)) * vuelta;
  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Circle cx={12} cy={12} r={r} fill="none" stroke={riel} strokeWidth={3} />
      {lleno > 0 ? (
        <Circle
          cx={12}
          cy={12}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={`${lleno} ${vuelta}`}
          transform="rotate(-90 12 12)"
        />
      ) : null}
    </Svg>
  );
}

/** Ícono de cada categoría del catálogo (`04 §2.3`); las que no tienen uno propio llevan la moneda. */
const ICONO_CATEGORIA: Record<string, NombreIcono> = {
  comida_fuera: 'cubiertos',
  antojos: 'vaso',
  super: 'carrito',
  transporte: 'coche',
  gasolina: 'gasolina',
  entretenimiento: 'boleto',
  viajes: 'avion',
  ropa: 'camisa',
  hogar: 'sillon',
  vivienda: 'casa',
  salud: 'corazon',
  cuidado_personal: 'tijeras',
  mascotas: 'huella',
  deporte: 'pesas',
  regalos: 'regalo',
  regalo_recibido: 'regalo',
  apoyo_familiar: 'personas',
  tecnologia: 'celular',
  servicios: 'rayo',
  suscripciones: 'repetir',
  educacion: 'libro',
  comisiones_intereses: 'porcentaje',
  sueldo: 'billete',
  honorarios: 'billete',
  ventas: 'billete',
  reembolso: 'billete',
  rendimientos: 'billete',
  otros_ingresos: 'billete',
  varios_efectivo: 'billete',
};

export function iconoDeCategoria(slug: string | null | undefined): NombreIcono {
  return (slug ? ICONO_CATEGORIA[slug] : undefined) ?? 'moneda';
}
