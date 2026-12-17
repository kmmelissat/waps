---
description: Revisa en solo lectura los cambios actuales contra las reglas de AGENTS.md y reporta primero lo que hay que decidir
argument-hint: [commit, rango o ruta; por defecto los cambios sin commitear]
allowed-tools: Read, Grep, Glob, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git show:*), Bash(npm run check:*)
---

Revisa los cambios de este proyecto sin modificar nada. Alcance: $ARGUMENTS (si está vacío, los cambios sin commitear y los commits locales posteriores a `origin/master`).

## Qué revisar
Lee `AGENTS.md` y el diff, y busca incumplimientos concretos:
- **Capas**: `dominio` → `datos` → `servidor` → `app`; las pantallas solo entran por `src/servidor/acciones`.
- **Comentarios**: ninguno, salvo `/** Área · Tarea */` antes de una función pública.
- **Estados** de pedidos y entregas: solo en `src/config/estados.ts` y se cambian solo con `src/datos/pedidos/cambiar-estado.ts`.
- **Inventario**: existencias, movimientos y reservas solo con las funciones de `src/datos/inventario/`; sin SQL crudo fuera de esa puerta.
- **Marca**: nada de nombre, logo o colores de Waps escritos en el código; van en la configuración del comercio.
- **Arreglos**: un arreglo trae su prueba que primero falló y su fila en `correcciones.md` (control o "Sin control") en el mismo commit.
- **Intocables**: `tiempos/linea-base.json` sin aprobación; migraciones nuevas creadas por la sesión (no deben existir: se describe qué debe hacer la migración).
- **Pantallas**: si el cambio toca pantallas, revísalas a **375 px** (celular, la medida principal) y a **1280 px** (escritorio). Abre las capturas de ambos tamaños (las que deja `npm run check` y las de `evidencia/`) y comprueba en cada una: nada cortado ni desbordado, sin scroll horizontal, texto legible, objetivos táctiles de 44 px como mínimo a 375 px, y a 1280 px un diseño que aproveche el ancho sin estirarse. Si falta la captura de un tamaño, repórtalo como hallazgo; no generes capturas con `npm run demo`, porque escribe en `evidencia/demo/`. Las capturas no se me muestran: avísame solo si algo no se ve bien o necesita mi decisión.
- **Cambios ajenos**: archivos modificados que no corresponden al trabajo en curso.

Corre `npm run check` y usa su resultado real. Distingue lo que viste fallar o pasar de lo que solo lees en el código.

## Reporte
Corto. Empieza por lo que debo decidir.
1. **Para decidir**: hallazgos que cambian el alcance, el diseño o piden aprobación mía. Si no hay, una línea.
2. **Problemas** ordenados por gravedad, cada uno con archivo y línea (`ruta:línea`), la regla que rompe y el arreglo mínimo propuesto.
3. **Comprobado** / **Supongo**: separados.

## Reglas
- Solo lectura: no edites, no arregles, no hagas commit. Propón los arreglos y espera.
- No hagas `git push`, no borres, copies ni muevas nada, no crees migraciones.
