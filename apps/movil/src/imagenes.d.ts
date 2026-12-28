/** Imágenes empaquetadas: Metro entrega la referencia que recibe `Image`. */
declare module '*.webp' {
  import type { ImageSourcePropType } from 'react-native';
  const imagen: ImageSourcePropType;
  export default imagen;
}
