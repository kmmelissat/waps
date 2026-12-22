# AGENTS.md

Reglas, módulos y etapas: `docs/reto-comercio-agente.md`. Verificación: `npm run check`. Pendientes: `docs/pendientes.md`.

## Comandos
- `npm run check`: tipos, lint, pruebas, mapa, diagramas, build, Playwright y tiempos. Levanta Postgres con Docker.
- `npm run demo`: app con datos de prueba y capturas en `evidencia/demo/`.
- `npm run db:generar`: crea una migración en `drizzle/`; las migraciones se versionan.

## Capas (el lint las hace cumplir)
`src/dominio` cálculo puro → `src/datos` consultas → `src/servidor` acciones (única entrada desde la UI) → `src/app` pantallas. `src/config` es configuración y lectura de entorno.

## Reglas
- Sin comentarios. Única excepción: `/** Área · Tarea */` antes de una función pública; alimenta `docs/mapa-de-funciones.md`.
- Estados de pedidos y entregas: solo `src/config/estados.ts`; se cambian solo con `src/datos/pedidos/cambiar-estado.ts`.
- Existencias, movimientos y reservas: solo con las funciones de `src/datos/inventario/`.
- Migraciones, semilla y demo solo corren en bases locales `_dev` o `_test`.
- No actualices `tiempos/linea-base.json` sin aprobación.
- Edita archivos solo con las herramientas Edit o Write. Nunca con python, sed, redirecciones (`>`, `>>`, `<<EOF`) ni otro script.
- Antes de un comando que borre, copie o mueva: muéstralo y espera aprobación. Nunca con variables que puedan quedar vacías.
- Ninguna sesión hace `git push`.
- Pueden trabajar varias sesiones a la vez, cada una en lo suyo:
  - Cada sesión usa su base de pruebas: `BASE_DE_PRUEBA=comercio_<sesión>_test` (por ejemplo `comercio_a_test`; por defecto `comercio_test`). `npm run db:migrar:test` la crea y migra. `npm test` y `npm run e2e` la usan.
  - Cada sesión toca solo sus archivos y commitea con rutas explícitas. Si encuentras cambios que no son tuyos, no los edites, no los incluyas en tu commit y avisa.
  - `docs/estado.md`, `docs/mapa-de-funciones.md`, `docs/pendientes.md` y `correcciones.md` los edita una sola sesión, al consolidar. Las demás reportan sus líneas en el chat.
  - Una sesión cierra su parte con pruebas, tipos y lint de lo suyo. `npm run check` completo, `build` y `e2e` comparten `.next` y el puerto 3100: se corren una sola vez, al consolidar, sin otra sesión corriendo.
- Un arreglo empieza con una prueba que falla.
- No digas "listo" sin haberlo comprobado. Separa lo comprobado de lo que supones.
- La app funciona en celular y en computadora. Una pantalla está lista cuando la probaste tú misma a 375 px y a 1280 px, sin scroll horizontal, con diseño pensado para cada ancho (no la vista de celular estirada), y revisaste sus capturas. Los botones de 44 px como mínimo se exigen a 375 px. No se las muestres al dueño; avísale solo si algo no se ve bien o necesita su decisión.
- Los reportes son cortos y empiezan por lo que el dueño debe decidir.

## Marca
- Se permiten el nombre, el logo y el estilo de Waps solo en el demo, según la excepción de `docs/reto-comercio-agente.md`.
- La marca va en la configuración del comercio, nunca escrita en el código. Mantener otra configuración ficticia para probar que la app es genérica.
- Guía: `docs/referencia-marca-waps.md`. Los logos los entrega el dueño; no descargarlos.
- Inventario, clientes, pedidos y costos son inventados.
- El demo muestra "Demo" de forma visible, sin pagos reales, y no se publica sin aprobación del dueño.
- Aplicar la marca cuando haya pantallas; no ampliar el alcance de la etapa en curso.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
