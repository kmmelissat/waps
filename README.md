# Comercio con agente

App web (PWA, TypeScript) para controlar inventario, pedidos y entregas, con un agente que propone qué hacer. Ver `docs/reto-comercio-agente.md`. Estado: etapa 1 (reglas, verificaciones y modelo de datos).

## Requisitos
Node 22 o superior y Docker.

## Primer arranque
```
npm install
npm run check
```
`check` levanta Postgres con Docker (puerto 5433, bases `comercio_dev` y `comercio_test`), aplica las migraciones a la base de pruebas y corre todo. Funciona desde cero.

Varias sesiones a la vez: cada una define `BASE_DE_PRUEBA=comercio_<sesión>_test` y corre `npm run db:migrar:test` para tener su propia base de pruebas.

Sin Docker: instala Postgres 16 en el puerto 5433 con usuario y clave `comercio`, y crea las bases `comercio_dev` y `comercio_test`.

## Con datos de prueba
```
npm run demo
```
Carga la semilla en `comercio_dev` (reemplaza lo que haya), levanta la app en http://localhost:3000 y guarda capturas en `evidencia/demo/`. Usuarios: `dueno@ejemplo.test`, `cascadas@ejemplo.test`, `reparto@ejemplo.test`; clave `demo-1234`.

## Protección de bases
Migraciones, semilla, demo y limpieza de pruebas se niegan a correr si el host no es `localhost` o si la base no termina en `_dev` o `_test`.

## Documentos generados
- `docs/mapa-de-funciones.md` (`npm run mapa`)
- `docs/diagrama-de-estados.md` (`npm run diagramas`)

## Tiempos
`npm run tiempos` compara contra `tiempos/linea-base.json`. Si una acción pasa de 3 veces su base y de 5 ms de diferencia, da una advertencia; no falla `check`. Las que no tienen línea base no se comparan.
