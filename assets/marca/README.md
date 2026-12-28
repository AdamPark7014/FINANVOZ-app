# Marca: Finanvoz

Nombre comercial elegido por Adam el 2026-10-12: finanzas que se manejan con la voz. `finanvoz.com` estaba libre ese día (consulta RDAP de Verisign); se compra en Cloudflare Registrar. El repositorio interno y los identificadores del código siguen usando "Cartera" como nombre de trabajo; falta la búsqueda de marca en el IMPI (`docs/ESTADO.md`, pendiente 5).

## Logo e ícono

Aprobado por Adam el 2026-12-28. Una **F** en silueta redonda (la Esfera de la app), hecha con ondas de voz que salen de
una moneda de oro. El ícono es un render 3D de frente: marfil y oro sobre esmalte verde con surcos finos. Los SVG son la
versión plana, con la misma geometría (disco de radio 100, moneda de radio 38 en 36,36).

| Archivo | Uso |
|---|---|
| `icono-1024.png` | App Store: **a sangre, RGB sin canal alfa** (ITMS-90717). Es el render maestro; igual a `apps/movil/assets/icono-ios.png` |
| `icono-512.png` | Google Play: **a sangre, PNG de 32 bits con alfa opaco** (Play redondea solo) |
| `icono-192.png`, `favicon-48.png` | Web: esquinas redondeadas y transparencia |
| `icono.svg` | Versión plana para web y documentos |
| `grafico-funciones-1024x500.png` | Gráfico de funciones de Play; lo genera `scripts/tienda/grafico-funciones.py` |
| `icono-primer-plano.svg` · `android-primer-plano-1024.png` | Ícono adaptativo de Android: solo el símbolo, dentro del 66 % central |
| `icono-monocromo.svg` · `android-monocromo-1024.png` | Ícono temático de Android 13+ (una tinta) |

El fondo adaptativo es `apps/movil/assets/android-fondo.png` (el mismo esmalte) y, de respaldo, `#0A5B42`.

Colores: esmeralda `#0C7555`, esmalte `#0A5B42`, bosque `#06382A`, marfil `#F4F5F0`, oro `#C9A052` (sobre claro) y
`#E3C486` (sobre oscuro).

`py -3 scripts/tienda/iconos-tienda.py --verificar` comprueba tamaño y alfa. No rehagas los PNG desde los SVG: son la
versión plana, no el render.
