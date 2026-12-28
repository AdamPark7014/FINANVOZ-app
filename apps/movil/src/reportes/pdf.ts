import { formatearCentavos } from '../ui/formato';
import { rangoPeriodo, tituloPeriodo, type Reporte } from './datos';

/**
 * PDF de texto con las fuentes que todo lector trae (Helvetica), armado en el teléfono: sin dependencias, sin
 * plantillas web y sin salir a internet. Tamaño carta, en puntos.
 */
const ANCHO = 612;
const ALTO = 792;
const MARGEN = 54;

/** Anchos de Helvetica (AFM, milésimas) de lo que se alinea a la derecha: cifras, signos y espacio. */
const anchoCifra = (s: string, t: number) =>
  ([...s].reduce((n, c) => n + (/[.,: ]/.test(c) ? 278 : c === '-' ? 333 : 556), 0) * t) / 1000;

/** Windows-1252: español completo; lo que no existe ahí (un emoji) sale como «?». */
const ESPECIALES: Readonly<Record<string, number>> = {
  '€': 0x80,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
};
function texto(s: string): string {
  let fuera = '';
  for (const c of s.normalize('NFC').replace(/−/g, '-')) {
    const n = c.codePointAt(0) ?? 63;
    const b = ESPECIALES[c] ?? ((n >= 32 && n < 127) || (n >= 160 && n <= 255) ? n : 63);
    fuera += b === 40 || b === 41 || b === 92 ? `\\${String.fromCharCode(b)}` : String.fromCharCode(b);
  }
  return fuera;
}

const recortar = (s: string, max: number) => {
  const c = [...s];
  return c.length > max ? `${c.slice(0, max - 1).join('')}…` : s;
};

class Lienzo {
  readonly paginas: string[][] = [[]];
  y = ALTO - MARGEN;

  private get actual(): string[] {
    return this.paginas[this.paginas.length - 1] as string[];
  }
  /** Baja `alto`; si no cabe, abre otra página y devuelve `true`. */
  bajar(alto: number): boolean {
    this.y -= alto;
    if (this.y >= MARGEN + 18) return false;
    this.paginas.push([]);
    this.y = ALTO - MARGEN - alto;
    return true;
  }
  escribir(s: string, x: number, tam = 10, negrita = false, gris = 0): void {
    this.actual.push(
      `BT /F${negrita ? 2 : 1} ${tam} Tf ${gris} g ${x.toFixed(2)} ${this.y.toFixed(2)} Td (${texto(s)}) Tj ET`,
    );
  }
  derecha(cifra: string, x: number, tam = 10): void {
    const s = cifra.replace(/−/g, '-');
    this.escribir(s, x - anchoCifra(s, tam), tam);
  }
  linea(): void {
    const y = (this.y - 5).toFixed(2);
    this.actual.push(`0.8 G 0.5 w ${MARGEN} ${y} m ${ANCHO - MARGEN} ${y} l S`);
  }
}

export function reportePdf(r: Reporte): Uint8Array {
  const l = new Lienzo();
  const derecha = ANCHO - MARGEN;
  l.bajar(12);
  l.escribir('Finanvoz', MARGEN, 10, true, 0.4);
  l.bajar(28);
  l.escribir(`Reporte · ${tituloPeriodo(r)}`, MARGEN, 18, true);
  l.bajar(18);
  l.escribir(rangoPeriodo(r), MARGEN, 10, false, 0.4);
  l.bajar(14);
  for (const [nombre, monto] of [
    ['Entró', r.ingresos],
    ['Gastaste', r.gastos],
    ['Diferencia', r.resultado],
    ['Gastaste en el periodo anterior', r.anterior.gastos],
  ] as const) {
    l.bajar(20);
    l.escribir(nombre, MARGEN, 11);
    l.derecha(formatearCentavos(monto), derecha, 11);
    l.linea();
  }
  const seccion = (nombre: string) => {
    l.bajar(40);
    l.escribir(nombre, MARGEN, 13, true);
    l.linea();
  };
  seccion('Por categoría');
  if (r.categorias.length === 0) {
    l.bajar(18);
    l.escribir('Sin gastos en este periodo.', MARGEN, 10, false, 0.4);
  }
  for (const c of r.categorias) {
    l.bajar(18);
    l.escribir(recortar(c.nombre, 40), MARGEN);
    const cambio =
      c.cambio === 0 ? 'igual' : `${formatearCentavos(Math.abs(c.cambio))} ${c.cambio > 0 ? 'más' : 'menos'}`;
    l.escribir(cambio, 320, 9, false, 0.4);
    l.derecha(formatearCentavos(c.monto), derecha);
  }
  seccion('Movimientos');
  for (const m of r.movimientos) {
    l.bajar(16);
    l.escribir(m.fecha, MARGEN, 9, false, 0.4);
    l.escribir(recortar(m.descripcion ?? m.comercio ?? m.categoria ?? 'Movimiento', 36), 118, 9);
    l.escribir(recortar(m.categoria ?? '', 24), 330, 9, false, 0.4);
    l.derecha(formatearCentavos(m.monto), derecha, 9);
  }
  const total = l.paginas.length;
  const objetos: string[] = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (es-MX) >>',
    `<< /Type /Pages /Count ${total} /Kids [${l.paginas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  l.paginas.forEach((p, i) => {
    const pie = `BT /F1 8 Tf 0.4 g ${MARGEN} 36 Td (${texto(`Página ${i + 1} de ${total}`)}) Tj ET`;
    const flujo = [...p, pie].join('\n');
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
    );
  });
  let salida = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
  const posiciones = objetos.map((o, i) => {
    const en = salida.length;
    salida += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return en;
  });
  const xref = salida.length;
  salida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Cada carácter ya es un byte (Windows-1252).
  return Uint8Array.from(salida, (c) => c.charCodeAt(0));
}
