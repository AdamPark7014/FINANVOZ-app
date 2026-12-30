/**
 * Banco de frases por plantillas (`fixtures/nlu/banco-frases.json`, docs/06-NLU.md §9.15): cada forma de decir algo con
 * todas las personas o cosas de su pieza, rotando montos, fechas y cuentas. Mide lo que entiende el teléfono solo.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sumarDias } from '@cartera/core';
import type { ContextoInterprete } from '../contexto';
import { compararInterpretacion } from './comparar';
import { leerEnTelefono } from './evaluar-natural';

type Pieza = string | readonly [dicho: string, ...valor: (string | number | null)[]];
interface Grupo {
  nombre: string;
  /** La pieza que se recorre completa; las demás van rotando. */
  por: string;
  esperado: Record<string, unknown> | null;
  /** El movimiento no lleva `contraparte` (un ingreso). */
  sinContraparte?: boolean;
  plantillas: string[];
}
export interface Banco {
  piezas: Record<string, Pieza[]>;
  grupos: Grupo[];
}
export interface FraseBanco {
  grupo: string;
  plantilla: string;
  texto: string;
  esperado: Record<string, unknown> | null;
}

export function cargarBanco(): Banco {
  const ruta = fileURLToPath(new URL('../../../../fixtures/nlu/banco-frases.json', import.meta.url));
  return JSON.parse(readFileSync(ruta, 'utf8')) as Banco;
}

const dicho = (p: Pieza) => (typeof p === 'string' ? p : p[0]);

export function expandirBanco(banco: Banco, hoy: string): FraseBanco[] {
  const frases: FraseBanco[] = [];
  let giro = 0;
  for (const g of banco.grupos) {
    const principal = banco.piezas[g.por] ?? [];
    for (const plantilla of g.plantillas) {
      for (const [i, valor] of principal.entries()) {
        giro++;
        const elegidas: Record<string, Pieza> = {};
        const texto = plantilla.replace(/\{([A-Z]+)\}/g, (_, clave: string) => {
          const pieza = clave === 'Q' || clave === g.por ? valor : undefined;
          const lista = banco.piezas[clave] ?? [];
          const elegida = pieza ?? lista[(giro + i * 7) % lista.length] ?? '';
          elegidas[clave] = elegida;
          return dicho(elegida);
        });
        const base = { grupo: g.nombre, plantilla, texto };
        if (g.esperado === null) {
          frases.push({ ...base, esperado: null });
          continue;
        }
        const parte = (clave: string, k: number) => {
          const p = elegidas[clave];
          return p === undefined || typeof p === 'string' ? undefined : p[k];
        };
        const persona = parte('Q', 1) ?? parte('OF', 1);
        const [tipoCuenta, alias] = [parte('E', 1) ?? parte('EE', 1), parte('E', 2) ?? parte('EE', 2)];
        const entra = ['ingreso', 'cobro_prestamo', 'prestamo_recibido'].includes(String(g.esperado.tipo));
        frases.push({
          ...base,
          esperado: {
            intencion: 'registrar',
            movimientos: [
              {
                ...g.esperado,
                monto: parte('M', 1),
                fecha: sumarDias(hoy, Number(parte('F', 1) ?? 0)),
                ...(persona !== undefined && !g.sinContraparte ? { contraparte: persona } : {}),
                ...(parte('G', 1) !== undefined ? { categoria: parte('G', 1) } : {}),
                ...(tipoCuenta
                  ? { [entra ? 'destino' : 'origen']: { tipo: tipoCuenta, ...(alias ? { alias } : {}) } }
                  : {}),
              },
            ],
          },
        });
      }
    }
  }
  return frases;
}

export type Lectura = 'bien' | 'mal' | 'sin_leer';
export interface ResultadoBanco extends FraseBanco {
  lectura: Lectura;
  salida: Record<string, unknown> | null;
  fallas: string[];
}

/**
 * `mal` es la única que hace daño: registró algo distinto de lo dicho. Preguntar (`aclarar`) o no leer deja la frase
 * para la nube o la persona. En las que no son un movimiento hecho, `mal` es haber registrado.
 */
export function evaluarBanco(frases: readonly FraseBanco[], contexto: ContextoInterprete): ResultadoBanco[] {
  return frases.map((f) => {
    const salida = leerEnTelefono(f.texto, contexto);
    if (f.esperado === null) {
      const registro = salida?.intencion === 'registrar';
      return { ...f, salida, lectura: registro ? 'mal' : 'bien', fallas: registro ? ['registró'] : [] };
    }
    if (salida === null || salida.intencion === 'aclarar')
      return { ...f, salida, lectura: 'sin_leer', fallas: [] };
    const fallas = compararInterpretacion(f.esperado, salida);
    return { ...f, salida, lectura: fallas.length === 0 ? 'bien' : 'mal', fallas };
  });
}
