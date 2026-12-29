// Lectura del cuerpo de una petición con tope (ASVS V4/V12: nadie llena la memoria del servidor con un envío enorme).
// Se corta en cuanto se pasa del límite: primero por `Content-Length` y, si no viene o miente, contando los bytes que
// van llegando. Nunca se lee completo un cuerpo que no se va a aceptar.

/** Texto UTF-8 del cuerpo, o `null` si pesa más de `maximo` bytes. Sin cuerpo devuelve `''`. */
export async function leerCuerpo(req: Request, maximo: number): Promise<string | null> {
  const declarado = Number(req.headers.get('content-length') ?? 0);
  if (declarado > maximo) {
    await req.body?.cancel().catch(() => undefined);
    return null;
  }
  if (req.body === null) return '';
  const lector = req.body.getReader();
  const decodificador = new TextDecoder();
  let texto = '';
  let leidos = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return texto + decodificador.decode();
    leidos += value.byteLength;
    if (leidos > maximo) {
      await lector.cancel().catch(() => undefined);
      return null;
    }
    texto += decodificador.decode(value, { stream: true });
  }
}
