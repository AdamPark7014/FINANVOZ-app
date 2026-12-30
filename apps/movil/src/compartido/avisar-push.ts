/**
 * Alta y baja de este teléfono en el servidor para el aviso «hay algo nuevo en un gasto compartido». Solo se da de
 * alta con el permiso de avisos concedido, el interruptor encendido y un grupo abierto; al dejar de cumplirse se da de
 * baja. Lo único que sale es el identificador que da Google o Apple, el horario silencioso y la diferencia con UTC.
 * Sin React ni módulos nativos; nada se registra en logs (regla 9).
 */
import { z } from 'zod';
import type { HorarioSilencioso } from '../avisos/planificar';
import type { AlmacenSeguro } from '../db/llave';
import type { ClienteCompartido } from '../nube/compartido-nube';

/**
 * El aviso de gastos compartidos se enciende por build con `EXPO_PUBLIC_AVISOS_COMPARTIDO=1`, y solo cuando ya esté
 * publicado el aviso de privacidad que lo cuenta y desplegado el servidor. Apagado: ni interruptor, ni invitación, ni
 * alta del teléfono.
 */
export function avisoCompartidoEncendido(): boolean {
  return process.env.EXPO_PUBLIC_AVISOS_COMPARTIDO === '1';
}

export interface TokenPush {
  readonly plataforma: 'android' | 'ios';
  readonly token: string;
}

/** Lo que el teléfono pone de su parte (`push-expo.ts`); las pruebas usan uno en memoria. */
export interface PuertoPush {
  /** `null` si este teléfono o esta build no pueden recibir avisos del servidor. */
  token(): Promise<TokenPush | null>;
  /** Deja de recibirlos aunque el servidor no se haya enterado. */
  olvidar(): Promise<void>;
  /** Llegó un aviso de gastos compartidos con la app abierta. Devuelve cómo dejar de escuchar. */
  alRecibir(f: () => void): () => void;
}

export const CLAVE_PUSH = 'cartera.compartido.push.v1';
/** Cada cuánto se confirma el alta aunque nada cambie (Google y Apple cambian el identificador a veces). */
export const RENOVAR_MS = 24 * 60 * 60 * 1000;

const Guardado = z.strictObject({ token: z.string(), horario: z.string(), en: z.number() });

function leer(almacen: AlmacenSeguro): z.infer<typeof Guardado> | null {
  const texto = almacen.obtener(CLAVE_PUSH);
  if (texto === null) return null;
  try {
    return Guardado.parse(JSON.parse(texto));
  } catch {
    return null;
  }
}

const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

export interface EntradaAvisoPush {
  readonly activo: boolean;
  readonly push: PuertoPush;
  readonly cliente: Pick<ClienteCompartido, 'registrarDispositivo' | 'quitarDispositivo'>;
  readonly almacen: AlmacenSeguro;
  readonly silencio: HorarioSilencioso;
  /** Minutos que se suman a UTC para la hora del teléfono. */
  readonly desfaseMin: number;
  readonly ahora: number;
}

/** Deja el servidor como debe estar. `false` si no se pudo (sin red, sin sesión): se intenta en otra ocasión. */
export async function sincronizarAvisoPush(e: EntradaAvisoPush): Promise<boolean> {
  const previo = leer(e.almacen);
  if (!e.activo) return previo === null || quitarAvisoPush(e);
  const horario = JSON.stringify([e.silencio.inicio, e.silencio.fin, e.desfaseMin]);
  const edad = previo ? e.ahora - previo.en : Infinity;
  if (previo?.horario === horario && edad >= 0 && edad < RENOVAR_MS) return true;
  const t = await e.push.token();
  if (t === null) return false;
  const r = await e.cliente.registrarDispositivo({
    ...t,
    silencio: { inicio: minutos(e.silencio.inicio), fin: minutos(e.silencio.fin) },
    desfaseMin: e.desfaseMin,
  });
  if (!r.ok) return false;
  e.almacen.guardar(CLAVE_PUSH, JSON.stringify({ token: t.token, horario, en: e.ahora }));
  return true;
}

/**
 * Baja: primero el teléfono deja de recibir (funciona sin red) y luego se le dice al servidor. Si no hay red, lo
 * guardado se queda para volver a intentarlo.
 */
export async function quitarAvisoPush(
  e: Pick<EntradaAvisoPush, 'push' | 'cliente' | 'almacen'>,
): Promise<boolean> {
  const previo = leer(e.almacen);
  if (previo === null) return true;
  await e.push.olvidar().catch(() => undefined);
  const r = await e.cliente.quitarDispositivo(previo.token);
  // Sin sesión el servidor ya no reconoce a esta persona: no hay nada suyo que quitar.
  if (!r.ok && r.error !== 'sin_sesion') {
    // El teléfono ya no recibe: si se vuelve a encender antes de la baja, hay que darlo de alta de nuevo.
    e.almacen.guardar(CLAVE_PUSH, JSON.stringify({ ...previo, en: 0 }));
    return false;
  }
  await e.almacen.borrar(CLAVE_PUSH);
  return true;
}
