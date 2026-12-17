---
description: Cierra un paso: verifica, actualiza el estado y las correcciones, y propone el commit sin hacerlo hasta que lo apruebe
allowed-tools: Read, Edit, Grep, Glob, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(npm run check:*)
---

Cierra el paso en curso. Nada de esto se hace sin comprobarlo.

## 1. Verifica
- `git status` y `git diff`: si hay cambios que no son de este paso, detente y avísame; no los incluyas.
- Corre `npm run check` y muestra el resultado real. Si algo falla, no sigas: repórtalo.
- Si el paso incluye pantallas, confirma que las probaste a 375 px y revisaste sus capturas (no me las muestres; avísame solo si algo no se ve bien).

## 2. Actualiza los documentos (con las herramientas de edición)
- `docs/estado.md`: fecha, qué quedó hecho, conteo de pruebas y verificaciones **de esta corrida**, commits locales nuevos y lo que falta. Mantén el formato y la brevedad actuales.
- `correcciones.md`, si el paso fue un arreglo: una fila con la corrección, el control que la vigila y su cobertura (Completa, Parcial o **⚠ Sin control** con lo que falta). Va en el mismo commit del arreglo.
- `docs/pendientes.md` y `docs/supuestos.md`, solo si surgió algo nuevo.
- No toques `tiempos/linea-base.json` sin mi aprobación.

## 3. Propón el commit, no lo hagas
Muéstrame:
- Los archivos exactos que entrarán (rutas explícitas, nunca `git add .` ni `-A`).
- El mensaje, en el estilo del historial (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), sin ninguna línea de atribución de IA ni "Co-Authored-By".
- Si hizo falta un cambio de esquema: qué debe hacer la migración. No la crees; la genero yo con `npm run db:generar`.

Espera mi aprobación. Solo entonces haz `git add` con esas rutas y `git commit`.

## Reporte
Corto. Empieza por lo que debo decidir (aprobar el commit, algo que falló, algo fuera de alcance). Después **Comprobado** y **Supongo**, separados.

## Reglas
- Nunca `git push`: las subidas las hago yo.
- No borres, copies ni muevas archivos; no uses `rm`, `mv`, `cp` ni `git clean`. Si algo sobra, dímelo.
- No amplíes el alcance del paso ni empieces el siguiente.
