/**
 * Movimientos desde el archivo CSV que da el banco (`docs/07-CAPTURA.md §8.1`). Puro: recibe el texto ya leído y
 * devuelve renglones con centavos y fechas civiles. Lo que no se entiende se cuenta, no se adivina.
 */
import type { Centavos } from '../dinero';
import { ErrorDominio } from '../errores';
import { diasDelMes, type PlainDate } from '../fecha';

export const FILAS_MAXIMAS_CSV = 5_000;
const FILAS_PARA_ENCABEZADO = 30;
const SEPARADORES = [',', ';', '\t', '|'] as const;

/** Celdas del archivo: separador deducido, comillas dobles y saltos de línea dentro de comillas. */
export function leerTablaCsv(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '').replace(/^sep=.\r?\n/i, '');
  const muestra = limpio.split(/\r?\n/, FILAS_PARA_ENCABEZADO);
  // El que más se repite en la muestra; si no aparece ninguno, es una sola columna.
  const cuenta = (s: string) =>
    muestra.reduce((n, l) => n + l.replace(/"[^"]*"/g, '').split(s).length - 1, 0);
  const separador = SEPARADORES.reduce((a, b) => (cuenta(b) > cuenta(a) ? b : a));
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let entreComillas = false;
  const cerrarFila = () => {
    fila.push(celda.trim());
    celda = '';
    if (fila.some((c) => c !== '')) filas.push(fila);
    fila = [];
    if (filas.length > FILAS_MAXIMAS_CSV + FILAS_PARA_ENCABEZADO) {
      throw new ErrorDominio('archivo_muy_grande', `hasta ${FILAS_MAXIMAS_CSV} movimientos por archivo`);
    }
  };
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i] as string;
    if (entreComillas) {
      if (c !== '"') celda += c;
      else if (limpio[i + 1] === '"') {
        celda += '"';
        i++;
      } else entreComillas = false;
    } else if (c === '"' && celda.trim() === '') {
      celda = '';
      entreComillas = true;
    } else if (c === separador) {
      fila.push(celda.trim());
      celda = '';
    } else if (c === '\n') cerrarFila();
    else if (c !== '\r') celda += c;
  }
  if (celda !== '' || fila.length > 0) cerrarFila();
  return filas;
}

/** Qué hay en cada columna (posición desde 0). Va `monto`, o `cargo` y `abono`. */
export interface ColumnasCsv {
  /** Primera fila con movimientos. */
  readonly desdeFila: number;
  readonly fecha: number;
  readonly descripcion: number;
  readonly monto: number | null;
  readonly cargo: number | null;
  readonly abono: number | null;
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .trim();

/** Las columnas según el encabezado; `null` si no se reconocen y las tiene que elegir la persona. */
export function reconocerColumnas(filas: readonly (readonly string[])[]): ColumnasCsv | null {
  for (const [i, fila] of filas.slice(0, FILAS_PARA_ENCABEZADO).entries()) {
    const nombres = fila.map(normalizar);
    const buscar = (...patrones: RegExp[]) => {
      for (const p of patrones) {
        const j = nombres.findIndex((n) => p.test(n));
        if (j >= 0) return j;
      }
      return null;
    };
    const fecha = buscar(/^fecha.*(operacion|movimiento|compra)/, /^(fecha|dia|date)\b/);
    const descripcion = buscar(
      /^(descripcion|concepto|detalle|description)/,
      /^(movimiento|comercio|establecimiento)/,
    );
    if (fecha === null || descripcion === null || fecha === descripcion) continue;
    const cargo = buscar(/^(cargo|retiro|egreso|debito|salida)/);
    const abono = buscar(/^(abono|deposito|ingreso|credito|entrada)/);
    const monto = buscar(/^(monto|importe|cantidad|amount)/);
    const dos = cargo !== null && abono !== null;
    if (!dos && monto === null) continue;
    return {
      desdeFila: i + 1,
      fecha,
      descripcion,
      monto: dos ? null : monto,
      cargo: dos ? cargo : null,
      abono: dos ? abono : null,
    };
  }
  return null;
}

/** Centavos con signo; `null` si no es un monto en pesos con punto decimal. */
export function montoConSigno(celda: string): Centavos | null {
  const s = celda.replace(/MXN|MN|\$|\s/gi, '');
  const m = /^(\()?([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(-?)(\))?$/.exec(s);
  if (!m?.[3] || (m[1] === undefined) !== (m[6] === undefined)) return null;
  const centavos = Number(m[3].replace(/,/g, '')) * 100 + Number((m[4] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos)) return null;
  const negativo = m[1] !== undefined || m[2] === '-' || m[5] === '-';
  return negativo && centavos !== 0 ? -centavos : centavos;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
type OrdenFecha = 'dia_primero' | 'mes_primero';

function partesFecha(celda: string): readonly [string, string, string] | null {
  const m = /^(\d{1,4})[/\-. ]+(\d{1,2}|[a-z]+)\.?[/\-. ]+(\d{2,4})\b/.exec(normalizar(celda));
  return m ? [m[1] as string, m[2] as string, m[3] as string] : null;
}

function leerFecha(celda: string, orden: OrdenFecha): PlainDate | null {
  const p = partesFecha(celda);
  if (!p) return null;
  const [a, b, c] = p;
  const letras = MESES.indexOf(b.slice(0, 3)) + 1;
  let anio: number;
  let mes: number;
  let dia: number;
  if (a.length === 4) [anio, mes, dia] = [Number(a), letras || Number(b), Number(c)];
  else {
    anio = c.length === 2 ? 2000 + Number(c) : Number(c);
    [dia, mes] =
      letras > 0 || orden === 'dia_primero' ? [Number(a), letras || Number(b)] : [Number(b), Number(a)];
  }
  if (!(anio >= 2000 && anio <= 2100 && mes >= 1 && mes <= 12 && dia >= 1)) return null;
  if (dia > diasDelMes(anio, mes)) return null;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Renglón de un estado de tarjeta que es un abono: el pago de la persona, una devolución o una bonificación. */
const PISTA_ABONO_TARJETA =
  /\b(su pago|pago recibido|gracias|abono|bonificacion|devolucion|reembolso|pago (por )?(spei|en linea|tdc|de tarjeta))\b/;

export interface MovimientoCsv {
  /** Posición entre los movimientos leídos, desde 0. */
  readonly indice: number;
  readonly fecha: PlainDate;
  readonly descripcion: string;
  /** Positivo. */
  readonly monto: Centavos;
  readonly sentido: 'salida' | 'entrada';
}

export interface LecturaCsv {
  readonly movimientos: readonly MovimientoCsv[];
  /** Renglones que no se entendieron (no se agregan). */
  readonly sinLeer: number;
  /** Todas las fechas sirven como día/mes y como mes/día: se tomó día/mes y hay que enseñarlo. */
  readonly fechasDudosas: boolean;
  /** Una sola columna de monto sin ningún negativo: se tomó todo como gasto y hay que enseñarlo. */
  readonly signoDudoso: boolean;
}

/**
 * `esTarjeta`: con una sola columna de monto, los bancos ponen los gastos de una cuenta en negativo, y los de una
 * tarjeta casi siempre en positivo. Se decide por mayoría; sin ningún negativo, todo es gasto (regla 12).
 */
export function leerMovimientosCsv(
  filas: readonly (readonly string[])[],
  c: ColumnasCsv,
  opciones: { readonly hoy: PlainDate; readonly esTarjeta: boolean },
): LecturaCsv {
  const cuerpo = filas.slice(c.desdeFila);
  if (cuerpo.length > FILAS_MAXIMAS_CSV) {
    throw new ErrorDominio('archivo_muy_grande', `hasta ${FILAS_MAXIMAS_CSV} movimientos por archivo`);
  }
  const numericas = cuerpo
    .map((f) => partesFecha(f[c.fecha] ?? ''))
    .filter((p) => p !== null && p[0].length <= 2 && /^\d+$/.test(p[1]));
  const diaPrimero = numericas.some((p) => Number(p?.[0]) > 12);
  const mesPrimero = !diaPrimero && numericas.some((p) => Number(p?.[1]) > 12);
  const orden: OrdenFecha = mesPrimero ? 'mes_primero' : 'dia_primero';

  const crudos = cuerpo.map((f) => {
    const fecha = leerFecha(f[c.fecha] ?? '', orden);
    const descripcion = (f[c.descripcion] ?? '').replace(/\s+/g, ' ').slice(0, 200);
    let monto: number | null;
    if (c.monto !== null) monto = montoConSigno(f[c.monto] ?? '');
    else {
      const de = (i: number | null) => {
        const celda = i === null ? '' : (f[i] ?? '');
        return celda === '' || celda === '-' ? 0 : montoConSigno(celda);
      };
      const cargo = de(c.cargo);
      const abono = de(c.abono);
      // Con los dos llenos no se sabe qué fue.
      monto =
        cargo === null || abono === null || (cargo !== 0 && abono !== 0)
          ? null
          : Math.abs(abono) - Math.abs(cargo);
    }
    return fecha === null || fecha > opciones.hoy || monto === null || monto === 0 || descripcion === ''
      ? null
      : { fecha, descripcion, monto };
  });
  const buenos = crudos.filter((x) => x !== null);
  const negativos = buenos.filter((x) => x.monto < 0).length;
  const unaColumna = c.monto !== null;
  // En una tarjeta la mayoría engaña en un periodo con pocos cargos (un pago y una compra, o solo el pago): los
  // renglones que dicen ser un pago o una devolución dan el signo de lo que entra. Sin esa pista, la mayoría.
  const pistas = opciones.esTarjeta
    ? buenos.filter((x) => PISTA_ABONO_TARJETA.test(normalizar(x.descripcion)))
    : [];
  const pistasNegativas = pistas.filter((x) => x.monto < 0).length;
  const pistasPositivas = pistas.length - pistasNegativas;
  const positivoSale =
    unaColumna &&
    (negativos === 0 ||
      (opciones.esTarjeta &&
        (pistasNegativas !== pistasPositivas
          ? pistasNegativas > pistasPositivas
          : negativos * 2 < buenos.length)));
  return {
    movimientos: buenos.map((x, indice) => ({
      indice,
      fecha: x.fecha,
      descripcion: x.descripcion,
      monto: Math.abs(x.monto),
      sentido: x.monto > 0 === positivoSale ? 'salida' : 'entrada',
    })),
    sinLeer: cuerpo.length - buenos.length,
    fechasDudosas: numericas.length > 0 && !diaPrimero && !mesPrimero,
    signoDudoso: unaColumna && negativos === 0 && buenos.length > 0 && !opciones.esTarjeta,
  };
}
