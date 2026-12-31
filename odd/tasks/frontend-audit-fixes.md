# Arreglos de la auditoría del frontend

Objetivo: corregir los defectos del frontend hallados en la auditoría del 2026-12-30 (issue #37).
Rama por sub-issue (`fix/N-slug`), un PR por sub-issue contra `main`, en modo flujo de duck.
Runner: `pnpm check && pnpm test:unit && pnpm test && pnpm build`.

## Specs

- **S1** — Diseño en móvil (#38). El menú móvil ocupa toda la altura de la pantalla. El nav de cursos
  fijado queda debajo del header y no tapado por él. El home conserva texto, botones y estadísticas en
  teléfonos cuando la escena 3D no corre. La línea de fecha del artículo no parte frases al hacer wrap.
  El menú de docs ya está colapsado en móvil antes de que corran los scripts. En escritorio, el sidebar
  de cursos se mantiene visible al hacer scroll.
- **S2** — Carga y pulido (#39). «le 3d, demora en cargar, primero carga el html y despues carga el 3d,
  en el home. eso se ve mal»: los modelos se precargan, avatar y habitación bajan en paralelo y la escena
  entra con fade; además un póster estático cubre el hueco inicial. Fuentes sin `@import` bloqueante.
  El texto del hero no parpadea en Home, CV y About. Imágenes con dimensiones y más livianas. Contraste
  de texto suficiente en modo claro. `color-scheme` en modo oscuro.
- **S3** — Enlaces, formularios y páginas rotas (#40). Formulario de newsletter, `/cv.pdf` y `/cv.json`,
  `/og-default.png`, página 404, buscador del blog, paginación con 2 o 3 páginas, dominio de los enlaces
  de compartir en About, barras de `/blog/categories`.
- **S4** — Menores y sospechas (#41). Tiempo de lectura real en el home, líneas vacías en bloques de
  código, color inválido en el fallback sin contenido, componentes sin uso, y las cinco sospechas de la
  auditoría: se arreglan las que se reproduzcan a 390 px.

Supuesto (no pedido explícitamente): cada regla lleva un test E2E donde sea practicable.

## Tasks

| ID | Specs | Issue | Ruta | Estado | Evidencia |
|---|---|---|---|---|---|
| T1 | S1 | #38 | inline | hecho | 5 tests en rojo antes, verdes después (`tests/e2e/mobile-layout.spec.ts`, `responsive.spec.ts`) |
| T2 | S2 | #39 | inline | pendiente | arreglo de la carga 3D ya escrito, guardado en `git stash` |
| T3 | S3 | #40 | por definir | pendiente | |
| T4 | S4 | #41 | por definir | pendiente | |

## Log

- **L1** (2026-12-30, pedido original): «analiza todo el frontend y fijate que mas falta arreglar, por
  ejemplo le 3d, demora en cargar, primero carga el html y despues carga el 3d, en el home. eso se ve mal».
- **L2** (2026-12-30): «crea una issue , hazlo con duck». Se configuró duck (`.claude/duck.json`) y se
  creó el issue #37.
- **L3** (2026-12-31): «todo en modo flujo hazlo». Se eligió Modo flujo y se crearon los sub-issues
  #38 a #41.
- **L4** (2026-12-31, T1): la auditoría decía que la línea de fecha del artículo «se corta». Al
  reproducirlo a 375 px no se corta: cada elemento hace wrap por dentro y queda en tres columnas
  irregulares. Se corrigió eso. En reduced-motion el home vuelve a mostrar el texto; el caso «sin WebGL»
  o «falló la descarga» queda para T2, que es donde se toca `HeroCanvas.astro`.
- **L5** (2026-12-31, T1): los tests del menú de docs dependen de la API de GitHub; con el límite sin
  token devuelven 403 y el test se salta en vez de fallar.
