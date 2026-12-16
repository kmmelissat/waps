# AGENTS.md

Reglas, módulos y etapas: `docs/reto-comercio-agente.md`. Verificación: `npm run check`.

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
- Edita con las herramientas de edición, no con `sed -i`.
- Antes de un comando que borre, copie o mueva: muéstralo y espera aprobación. Nunca con variables que puedan quedar vacías.

## Marca
- Se permiten el nombre, el logo y el estilo de Waps solo en el demo, según la excepción de `docs/reto-comercio-agente.md`.
- La marca va en la configuración del comercio, nunca escrita en el código. Mantener otra configuración ficticia para probar que la app es genérica.
- Guía: `docs/referencia-marca-waps.md`. Los logos los entrega el dueño; no descargarlos.
- Inventario, clientes, pedidos y costos son inventados.
- El demo muestra "Demo" de forma visible, sin pagos reales, y no se publica sin aprobación del dueño.
- Aplicar la marca cuando haya pantallas; no ampliar el alcance de la etapa en curso.
