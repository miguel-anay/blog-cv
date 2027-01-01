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
| T1 | S1 | #38 | inline, corrección delegada | hecho | PR #42, merge `598487d`; revisión a ciegas de duck aprobada |
| T2 | S2 | #39 | carga 3D inline; resto delegado (contexto de la sesión) | hecho salvo L7 | PR #43, merge `13a1a95`; `tests/e2e/loading-polish.spec.ts` (11 de 17 en rojo antes, 17 verdes después) |
| T3 | S3 | #40 | delegado (contexto de la sesión) | hecho | PR #44, merge `24c57ad`; `tests/e2e/broken-pages.spec.ts`, `src/features/blog/search.test.ts`; revisión a ciegas de duck aprobada |
| T4 | S4 | #41 | delegado (contexto de la sesión); renderer y docs inline | hecho | PR #45, merge `f7a7267`; `tests/e2e/minor-fixes.spec.ts`; revisión nativa de gentle-ai aprobada |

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
- **L6** (2026-12-31, T1): la revisión a ciegas de duck dio cuatro hallazgos de gravedad media. Dos se
  aceptaron y se corrigieron en el PR #42 (el drawer quedaba abierto al ensanchar el viewport; los tests
  nuevos se saltaban ante cualquier error del servidor). Uno se refutó (desborde del byline). Uno ya
  existía antes del cambio y pasa a T4: si se cierra la lista de secciones de un curso en el teléfono y
  se ensancha la ventana, la lista queda oculta en escritorio (`CourseNav.astro:21`).
- **L7** (2026-12-31, T2): quedan fuera de T2 dos puntos de S2, a decidir por una persona: el póster
  estático de la escena 3D (el encuadre de la escena cambia con el viewport y una imagen fija que no
  coincida produce otro salto) y comprimir los PNG de `public/cv` y `public/paginas` (cambiar de formato
  cambia URLs que el contenido de la base referencia). El contraste se resuelve con un token nuevo
  `--accent-text` sin tocar `--accent`.
- **L8** (2026-12-31, T2): el texto del hero se oculta antes del primer pintado con `html.anim-pending`
  y cada página lo libera al animar. Si los scripts tardan más de 1,5 s el texto se muestra igual y la
  animación de entrada se saltea, para no volver a esconder lo que ya se está leyendo. Contraste medido:
  `--accent-text #007f62` 4,99:1 sobre blanco (antes 2,66:1), `--text-dim #6e6e6e` 5,10:1 (antes 3,54:1).
- **L9** (2026-12-31, T3, decisiones del dueño): newsletter → «Reemplazar por RSS»; botones del CV →
  «JSON sí, PDF fuera» (`/cv.json` sale de `getCv()` y expone lo mismo que muestra `/cv`, sin los `id`);
  imagen de preview → «Generar una simple» (`public/og-default.png`, 1200×630, reemplazable).
- **L10** (2026-12-31, T3): Astro ya renderiza `src/pages/404.astro` para una respuesta 404 sin cuerpo,
  así que las páginas que devolvían `new Response(null, { status: 404 })` no se tocaron. El buscador
  filtra en la página sobre `getArticles`, sin SQL nuevo. Pendiente para T4: `src/lib/constants.ts`
  conserva `SITE_TITLE = 'Blog Dev'` y `SITE_DESCRIPTION = 'Welcome to my website!'` de la plantilla.
- **L11** (2026-12-31, T4): de las cinco sospechas se reprodujeron y se arreglaron cuatro (URLs y tablas
  largas en artículos, resultados del buscador de docs cortados por el panel en teléfono, ícono del tema
  que parpadeaba, intento «En progreso» sin enlace para continuar); el enlace `/blog//` no ocurre con
  datos reales y quedó con un valor de respaldo. La rama Strapi de `RichTextRenderer.astro` se dejó:
  `body` es JSON libre y no se puede probar que `__component` nunca aparezca. `SITE_TITLE` y
  `SITE_DESCRIPTION` copian los valores que el home ya toma de la base.
- **L12** (2026-12-31, T3): la revisión a ciegas aceptó cuatro hallazgos, corregidos con su test: la
  búsqueda leía solo los 1000 artículos más recientes, un fallo de la base se mostraba como «0
  resultados», una consulta cortada a mitad de un emoji respondía 500, y el placeholder prometía buscar
  en el contenido. Rechazado: agregar caché a las búsquedas (decisión de diseño aparte).
- **L13** (2026-12-31, T4): la evaluación nativa dio riesgo alto porque el commit borra un archivo con
  bit de ejecución (`DynamicContent.astro`); el dueño aceptó la revisión. Aprobada con cinco notas; dos
  se comprobaron y corrigieron (tablas que cortaban palabras en teléfono, redirección de `?page=N` sin
  tope de dígitos).
- **L14** (2026-12-31, cierre de la serie): las cuatro sub-issues quedaron en Done y en producción
  (último merge `f7a7267`). Pendiente, a decisión del dueño:
  - póster estático para la escena 3D y compresión de los PNG de `public/cv` y `public/paginas` (L7);
  - botón de PDF del CV: se quitó hasta que exista `public/cv.pdf`;
  - `public/og-default.png` es una imagen generada, reemplazable por una diseñada;
  - suscripción por correo: el bloque del home enlaza al RSS; un backend de suscripción sería una
    feature nueva;
  - caché para `/blog?q=` y `/cv.json`;
  - la rama Strapi de `RichTextRenderer.astro`, que no se pudo demostrar muerta;
  - el test de exámenes deja un intento de invitado sin enviar por corrida, igual que `exam-flow.spec.ts`.
  Sin verificar: perfilado en producción de la carga del 3D; los estados de error que requieren una
  base caída (aviso del buscador, 503 de `/cv.json`) solo tienen test unitario o ninguno. El tablero no
  tiene columna de pruebas, así que la historia #37 sigue en «In Progress» hasta que el dueño la cierre.
