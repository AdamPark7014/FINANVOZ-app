import { compartirArchivo } from '../pantallas/ajustes/compartir';
import { tituloPeriodo, type Reporte } from './datos';
import { reportePdf } from './pdf';
import { reporteXlsx } from './xlsx';

export type FormatoReporte = 'pdf' | 'xlsx';

/** Arma el archivo en el teléfono y abre la hoja del sistema: la persona decide a dónde va. */
export async function compartirReporte(r: Reporte, formato: FormatoReporte = 'pdf'): Promise<void> {
  const titulo = `Reporte · ${tituloPeriodo(r)}`;
  await (formato === 'pdf'
    ? compartirArchivo({
        nombre: 'finanvoz-reporte.pdf',
        contenido: reportePdf(r),
        tipoMime: 'application/pdf',
        titulo,
      })
    : compartirArchivo({
        nombre: 'finanvoz-reporte.xlsx',
        contenido: reporteXlsx(r),
        tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        titulo,
      }));
}
