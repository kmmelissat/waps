---
description: Retoma el proyecto en una sesión nueva: lee el estado, verifica y propone el siguiente paso sin programar todavía
allowed-tools: Read, Grep, Glob, Bash(git status:*), Bash(git log:*), Bash(git diff:*), Bash(npm run check:*)
---

Retoma el trabajo en este proyecto. No cambies código ni archivos en este comando.

## 1. Lee, en este orden
1. `AGENTS.md` (reglas) y `docs/estado.md` (qué se hizo, qué falta, decisiones aprobadas).
2. `docs/reto-comercio-agente.md`, `docs/pendientes.md` y `correcciones.md`.
3. Si el paso que sigue tiene diseño propio, el documento de `docs/` que lo describe.

## 2. Comprueba el terreno
- `git status` y `git log --oneline -10`. Compara con la sección "Commits locales" de `docs/estado.md`.
- Si hay cambios que no son tuyos (archivos modificados o sin seguimiento que `docs/estado.md` no explica), **detente y avísalo**: solo una sesión cambia código a la vez. No los toques ni los incluyas en nada.
- Corre `npm run check` y anota el resultado real (cuántas verificaciones pasan, cuántas pruebas). No repitas las cifras de `docs/estado.md` como si las hubieras comprobado.

## 3. Reporte
Corto. Empieza por lo que debo decidir, no por lo que hiciste. Orden:
1. **Para decidir**: cambios ajenos encontrados, un `check` en rojo, diferencias entre `docs/estado.md` y la realidad, o la aprobación del plan del paso que sigue. Si no hay nada, dilo en una línea.
2. **Comprobado**: lo que verificaste en esta sesión (resultado de `check`, rama, commits sin subir).
3. **Supongo**: lo que sale de los documentos y no verificaste.
4. **Siguiente paso**: cuál es según `docs/estado.md` y su plan en pocas líneas.

## Reglas
- No programes el paso siguiente: muestra el plan y espera mi aprobación.
- No hagas `git push`, no borres, copies ni muevas nada, no crees migraciones.
- No toques `tiempos/linea-base.json`.
- No digas "listo" sin haberlo comprobado.
