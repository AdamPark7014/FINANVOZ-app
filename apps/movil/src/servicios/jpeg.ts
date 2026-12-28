import { ErrorDominio } from '@cartera/core';

/**
 * El mismo JPEG sin sus datos ocultos (lugar, teléfono, hora, miniatura) ni nada después del final de la imagen, que
 * es donde algunas cámaras guardan un video. Solo conserva hacia qué lado va la foto. No la vuelve a comprimir.
 */
export function limpiarJpeg(b: Uint8Array): Uint8Array {
  const invalida = () => new ErrorDominio('foto_invalida', 'no es un JPEG completo');
  if (b[0] !== 0xff || b[1] !== 0xd8) throw invalida();
  const partes: Uint8Array[] = [];
  let giro = 1;
  let conImagen = false;
  let i = 2;
  for (;;) {
    if (b[i] !== 0xff) throw invalida();
    while (b[i + 1] === 0xff) i++;
    const marca = b[i + 1];
    if (marca === undefined) throw invalida();
    if (marca === 0xd9) break;
    const largo = ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0);
    let fin = i + 2 + largo;
    if (largo < 2 || fin > b.length) throw invalida();
    if (marca === 0xda) {
      // Después de este encabezado va la imagen: sigue hasta una marca que no sea de relleno ni de reinicio.
      conImagen = true;
      while (fin < b.length) {
        const m = b[fin + 1];
        if (b[fin] === 0xff && m !== undefined && m !== 0 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) break;
        fin++;
      }
    }
    if (marca === 0xe1) giro = giroDe(b.subarray(i + 4, fin)) ?? giro;
    // APP1 a APP15 y comentarios se quitan; APP14 (Adobe) dice cómo leer los colores y se queda.
    const oculto = (marca >= 0xe1 && marca <= 0xef && marca !== 0xee) || marca === 0xfe;
    if (!oculto) partes.push(b.subarray(i, fin));
    i = fin;
  }
  if (!conImagen) throw invalida();
  const inicio = giro === 1 ? [0xff, 0xd8] : [0xff, 0xd8, ...exifConGiro(giro)];
  const salida = new Uint8Array(inicio.length + partes.reduce((n, p) => n + p.length, 0) + 2);
  salida.set(inicio);
  let j = inicio.length;
  for (const p of partes) {
    salida.set(p, j);
    j += p.length;
  }
  salida.set([0xff, 0xd9], j);
  return salida;
}

const EXIF = [0x45, 0x78, 0x69, 0x66, 0, 0];

/** Giro (1 a 8) que trae un bloque EXIF; `null` si no lo dice. */
function giroDe(x: Uint8Array): number | null {
  if (!EXIF.every((v, i) => x[i] === v)) return null;
  const t = x.subarray(6);
  const alReves = t[0] === 0x49;
  const n16 = (p: number) => {
    const [a, c] = [t[p] ?? 0, t[p + 1] ?? 0];
    return alReves ? (c << 8) | a : (a << 8) | c;
  };
  const inicio = alReves ? n16(4) + n16(6) * 65_536 : n16(4) * 65_536 + n16(6);
  const cuantas = Math.min(n16(inicio), 200);
  for (let k = 0; k < cuantas; k++) {
    const p = inicio + 2 + k * 12;
    if (n16(p) === 0x0112) {
      const v = n16(p + 8);
      return v >= 1 && v <= 8 ? v : null;
    }
  }
  return null;
}

/** Bloque EXIF que solo dice el giro. */
const exifConGiro = (giro: number): number[] => [
  ...[0xff, 0xe1, 0, 34],
  ...EXIF,
  ...[0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1],
  ...[0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, giro, 0, 0],
  ...[0, 0, 0, 0],
];
