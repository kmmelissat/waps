# Correcciones repetidas

Cada corrección que se repite se vuelve regla de lint, tipo o prueba, y se anota aquí con el control que la impide.

| Corrección | Control |
|---|---|
| Pantallas importaban `servidor/` fuera de `acciones/` | Regla `no-restricted-imports` en `eslint.config.mjs` |
| Quedó un `.bak` con código sin usar | Borrado; no dejar copias de respaldo en el repositorio |
| Un comando copió la raíz del disco dentro de `drizzle/` porque una variable de shell quedó vacía (`cp -R $S/. drizzle/`); se limpiaron 11 GB con aprobación | Regla en `AGENTS.md` (solo texto): mostrar y esperar aprobación en todo comando que borre, copie o mueva, con rutas completas y sin variables que puedan quedar vacías. Las migraciones se generan con un archivo de configuración aparte fuera del proyecto y se copian archivo por archivo. Pendiente: un hook de Claude Code que bloquee `cp -R`, `rm -r` y `mv` con variables |
| `drizzle-kit generate` produjo CHECK con `$1, $2` en lugar de los valores | `pruebas/datos/migraciones.test.ts` falla si una migración contiene `$<número>`; `pruebas/datos/restricciones.test.ts` dispara cada CHECK con un valor inválido y falla si algún CHECK no tiene prueba; el esquema usa `sql.raw` con literales |
