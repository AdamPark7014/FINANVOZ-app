# Rediseño «Esfera» (28-12-2026)

Dirección vigente de la app. Donde se contradiga con B, B+ o la Ola 7, manda esta. Los valores exactos viven en
`apps/movil/src/ui/tokens.ts`; aquí está el porqué y las piezas.

## Idea

Un instrumento fino, no un tablero: poco en pantalla, cifras nítidas y una sola pieza con carácter, la **Esfera**, que
es la cara del asistente. En Inicio dice cuánto puedes usar; al escuchar se mueve con tu voz real (nunca se finge
movimiento sin audio).

## Color y letra

- Obsidiana `#0B1210`, Bosque `#102820`, Esmeralda `#0C7555`, Menta `#B5E9D1`, Marfil `#F4F5F0`.
- En claro manda el marfil y la esmeralda actúa; en oscuro, la obsidiana y la menta. El oscuro se diseñó aparte, no es
  una inversión, y no usa blanco puro.
- El dorado solo es metal: la Esfera, el grabado de las tarjetas y el botón de voz. Nunca es texto ni estado.
- **Geist** 300–800 dentro de la app (licencia OFL), con números tabulares en toda cifra.

## Navegación

Barra de abajo con cinco destinos: **Inicio · Análisis · voz · Cuentas · Plan**. Arriba, la cabecera de la sección con
su acción y el círculo de **Tú**. Las rutas no cambiaron (`hoy`, `movimientos`, `cuentas`, `planear`, `tu`), así que
los enlaces, el widget y Maestro siguen sirviendo.

## Piezas

| Pieza | Para qué | Dónde |
|---|---|---|
| Esfera | La cara del asistente | `ui/componentes/Esfera`, `EsferaVoz` |
| Placa de sección | Franja casi negra que sigue la cabecera, con la frase y su gráfica | `pantallas/navegacion/PlacaSeccion` |
| Placa de detalle | Lo mismo para lo que se abre desde otra pantalla | `pantallas/navegacion/PlacaDetalle` |
| Gráfica | Lo que pasó en línea llena; lo estimado, punteado y con su franja | `GraficaPlaca` |
| Sección abierta | Título y contenido sobre el fondo, sin caja | `pantallas/navegacion/TituloSeccion` |
| Grupo y fila | Listas de opciones con ícono, apoyo y valor | `ui/componentes/Lista` |

## Reglas

1. La frase de la placa contesta la pregunta de la pantalla; las cifras salen de `servicios/`.
2. Una gráfica siempre distingue lo que ya pasó de lo que se estima.
3. Sin tarjetas dentro de tarjetas: las secciones van abiertas sobre el fondo.
4. Un solo botón principal por pantalla. Todo lo que cambia dinero se puede deshacer.
5. Texto sin recortes a ningún tamaño de letra, objetivos de 48 dp, cifras con etiqueta hablada y todo el movimiento se
   apaga con «Reducir movimiento».

## Pantallas nuevas

Buscador, Automatizaciones, «¿Qué pasa si…?», Reporte, Lo que recuerdo de ti, Importar del banco y, en el detalle de
cada movimiento, nota, etiquetas, foto del ticket y reparto en categorías. Datos y estados en
`docs/12-CONTRATO-PANTALLAS.md`.
