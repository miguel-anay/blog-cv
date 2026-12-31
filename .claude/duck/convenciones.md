# Convenciones del proyecto para duck

Lo leen los agentes y `/duck:tomar` (`duck.json` → `convenciones`). Las reglas del repositorio, los
prefijos de rama, la arquitectura y los gotchas están en `CLAUDE.md`: no se repiten acá.

## Tipos de ticket

- Un solo repositorio. El tipo del issue (`feat`, `fix`, `refactor`, `docs`, `chore`) decide el prefijo de
  la rama: `<prefijo>/N-slug`.
- Un documento por feature, versionado en `odd/tasks/`. No hay plan separado.
- La implementación no espera a que la spec esté mergeada: viaja en el mismo PR que el código.

## Tests por alcance

- Mientras se itera: `pnpm exec vitest run <archivo>` para unit;
  `pnpm exec playwright test <spec> --project=mobile-sm` para pantalla.
- Al cerrar, la suite completa de `CLAUDE.md`: `pnpm check && pnpm test:unit && pnpm test && pnpm build`.

## Verde que no es verde

- Playwright falla en todos los tests si el Chromium en caché no es el de la versión instalada:
  `pnpm exec playwright install chromium`.
- `pnpm build` consulta Turso: sin `TURSO_URL` y `TURSO_TOKEN` no prueba nada del sitio.

## Comentario de cierre

- Lo lee Miguel, único mantenedor.
