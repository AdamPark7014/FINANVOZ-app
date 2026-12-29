/**
 * Frases naturales (docs/06-NLU.md §8): cómo lo dice la gente, contra TODOS los lectores del teléfono en el orden de la
 * app. Lo que el teléfono no lee va a la nube, así que aquí «sin respuesta» no es error; una lectura equivocada sí.
 */
import { leerAbrir } from '../abrir';
import { leerAnotar } from '../anotar';
import type { ContextoInterprete } from '../contexto';
import { leerPatrimonio } from '../patrimonio';
import { leerRecordar } from '../recordar';
import { interpretarReglas } from '../reglas';
import { leerReparto } from '../repartir';
import { leerCambio } from '../simular-cambios';
import { compararInterpretacion } from './comparar';
import type { CasoGolden } from './fixtures';

export interface CasoNatural extends CasoGolden {
  /** `reserva` no se mira al ajustar: mide si lo aprendido sirve para frases no vistas. */
  grupo: 'ajuste' | 'reserva';
}

export interface ResultadoNatural {
  id: string;
  grupo: CasoNatural['grupo'];
  /** La frase es de un lector del teléfono y no existe en el esquema de la nube. */
  soloTelefono: boolean;
  respondio: boolean;
  correcto: boolean;
  fallas: string[];
}

/** Lo que el teléfono entiende, en el orden de `useAsistente`. `null` = va a la nube. */
export function leerEnTelefono(texto: string, contexto: ContextoInterprete): Record<string, unknown> | null {
  const salida = interpretarReglas(texto, contexto);
  if (salida) return salida;
  const lectores = [
    ['repartir', () => leerReparto(texto)],
    ['anotar', () => leerAnotar(texto)],
    ['recordar', () => leerRecordar(texto, contexto.fecha_referencia)],
    ['patrimonio', () => leerPatrimonio(texto)],
    ['cambio', () => leerCambio(texto)],
    ['abrir', () => leerAbrir(texto)],
  ] as const;
  for (const [lector, leer] of lectores) {
    const r = leer();
    if (r) return { lector, ...r };
  }
  return null;
}

export function evaluarNatural(
  casos: readonly CasoNatural[],
  contexto: ContextoInterprete,
): ResultadoNatural[] {
  return casos.map((caso) => {
    const base = { id: caso.id, grupo: caso.grupo, soloTelefono: 'lector' in caso.esperado };
    const salida = leerEnTelefono(caso.texto, contexto);
    if (salida === null) return { ...base, respondio: false, correcto: false, fallas: [] };
    const fallas =
      caso.esperado.lector !== salida.lector ? ['lector'] : compararInterpretacion(caso.esperado, salida);
    return { ...base, respondio: true, correcto: fallas.length === 0, fallas };
  });
}
