# Comercio con agente

App web instalable (PWA, TypeScript) para operar un comercio con una o varias sucursales. Reglas y etapas: `docs/reto-comercio-agente.md`.

## Qué hace
- **Inventario:** existencias por sucursal, entradas, salidas y traslados, con serie o IMEI por equipo. Carga inicial desde Excel con validación.
- **Pedidos:** reservar, pagar, preparar, entregar y cancelar, sin vender dos veces la misma unidad.
- **Entregas:** repartidor, dirección y referencia, estado y enlace de seguimiento.
- **Quiebres:** ventas diarias, días que alcanza el stock y punto de reorden.
- **Agente:** revisión diaria que detecta problemas y guarda propuestas con su explicación. No ejecuta nada sin aprobación; las cantidades y los montos los calcula el código, no la IA.
- **Tienda:** catálogo para clientes.
- Roles: dueño, sucursal y repartidor. Todo se configura por comercio, sin programar para una sola tienda.

## Requisitos
Node 22 o superior y Docker.

## Levantarla desde cero
```
npm install
npm run db:up
npm run db:migrar
npm run dev
```
- `db:up` levanta Postgres con Docker en el puerto 5433 (bases `comercio_dev` y `comercio_test`).
- `db:migrar` aplica las migraciones a `comercio_dev`.
- `dev` sirve la app en http://localhost:3000. Los valores por defecto sirven para desarrollo; `.env.example` lista las variables (`DATABASE_URL`, `AUTH_SECRET`, `OPENAI_API_KEY`, `AUTH_URL`, `CRON_SECRET`, `CABECERA_DE_IP_DE_CONFIANZA`) y `docs/despliegue.md` explica las de producción.
- Para tener usuarios y datos sin la demo completa: `npm run semilla`.

Sin Docker: instala Postgres 16 en el puerto 5433 con usuario y clave `comercio`, y crea las bases `comercio_dev` y `comercio_test`.

## Demo
```
npm run demo
```
Levanta Postgres, migra, carga la semilla en `comercio_dev` (reemplaza lo que haya), levanta la app en http://localhost:3000 y guarda capturas en `evidencia/demo/`. Con `--sin-capturas` (`npm run demo -- --sin-capturas`) no las guarda. Usuarios: `dueno@ejemplo.test`, `cascadas@ejemplo.test`, `reparto@ejemplo.test`; clave `demo-1234`. Todo el contenido es inventado.

En la demo la revisión diaria del agente no corre sola cada mañana: se dispara con el botón «Revisar ahora» de `/agente` (solo el dueño). En producción la dispara un planificador externo que llama a `GET /api/tareas/agente` con `CRON_SECRET`. Si no hay clave de IA ni modelo configurado, la revisión funciona igual con las explicaciones del código, y el chat avisa que el asistente no está conectado.

## Pruebas
- `npm run check`: todo en orden: Postgres, migraciones de la base de pruebas, tipos, lint, pruebas, mapa y diagramas al día, build, Playwright con capturas y tiempos. Funciona desde cero.
- `npm test`: pruebas unitarias, de propiedades y de concurrencia (Vitest).
- `npm run typecheck`, `npm run lint`: tipos y reglas de capas.
- `npm run e2e:instalar` y `npm run e2e`: Chromium para Playwright y pruebas de navegador (puerto 3100, requieren `npm run build` antes).
- `npm run db:migrar:test`: crea y migra la base de pruebas.
- Varias sesiones a la vez: cada una usa `BASE_DE_PRUEBA=comercio_<sesión>_test` y corre `npm run db:migrar:test`.

## Capas del código
El lint hace cumplir el orden; cada capa solo usa las de más abajo:

| Carpeta | Qué contiene |
|---|---|
| `src/dominio` | cálculo puro |
| `src/datos` | consultas a la base |
| `src/servidor` | acciones; única entrada desde la UI |
| `src/app` | pantallas y rutas (Next.js) |
| `src/config` | configuración y lectura del entorno |

Otras carpetas: `pruebas/`, `scripts/`, `drizzle/` (migraciones versionadas; se crean con `npm run db:generar`), `docs/`.

## Base de datos
Migraciones, semilla, demo y limpieza de pruebas se niegan a correr si el host no es `localhost` o si la base no termina en `_dev` o `_test`.

## Documentos generados
- `docs/mapa-de-funciones.md` (`npm run mapa`; `npm run mapa:verificar` comprueba que esté al día)
- `docs/diagrama-de-estados.md` (`npm run diagramas`; `npm run diagramas:verificar`)

## Tiempos
`npm run tiempos` compara contra `tiempos/linea-base.json`. Si una acción pasa de 3 veces su base y de 5 ms de diferencia, da una advertencia; no falla `check`. Las que no tienen línea base no se comparan. `npm run tiempos:base` reescribe la línea base y no se usa sin aprobación.
