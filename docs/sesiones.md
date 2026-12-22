# Sesiones en paralelo (21/12/2026)

Lee `AGENTS.md`, las reglas comunes y **solo tu sección**.

## Reglas comunes
- Antes de programar lee `docs/estado.md` y los documentos que cite tu sección.
- Base propia: `BASE_DE_PRUEBA=comercio_<letra>_test npm run db:migrar:test`, y usa la misma variable en `npm test`.
- Toca solo tus archivos. Si necesitas uno de otra sesión, no lo edites: dilo en el chat.
- No corras `npm run check`, `build`, `e2e` ni `demo` (salvo A y G). Corre tus pruebas, `npm run typecheck` y `eslint` sobre tus archivos. Un error de tipos en un archivo ajeno se ignora y se reporta.
- Commit solo si tu dueña lo autorizó, con `git commit -m "..." -- <tus rutas>`. Un archivo nuevo necesita antes `git add <ruta>`. Sin push.
- No edites `docs/estado.md`, `docs/mapa-de-funciones.md`, `docs/pendientes.md` ni `correcciones.md` (salvo A antes de que arranquen las demás, y G): entrega tus líneas en el chat.
- No instales librerías ni toques `package.json`.
- Sin migraciones ni cambios en `src/datos/esquema.ts` (salvo D).
- Al terminar reporta: qué quedó, qué comprobaste, qué no, y qué debe decidir la dueña.

## A: cerrar quiebres (la que ya está trabajando)
- Terminar la pantalla `/quiebres` (sub-pasos 7 y 8) a 375 y 1280 px.
- Con `npm run check` en verde, commitear en commits separados todo lo que está sin commit (seguridad de acceso, tarea de vencimiento, varias bases de prueba, quiebres).
- Avisar al terminar: C y E esperan esto.

## B: detectores del agente (puede arrancar ya)
- Leer `docs/diseno-agente.md`, secciones 1 y 4.
- Cálculo puro: propuestas de compra, traslado y aviso a partir de quiebres, sobrantes, pedidos atrasados y discrepancias; explicación de plantilla; tope de presupuesto de compras recibido como parámetro.
- Pruebas con propiedades: cantidades enteras y positivas, un traslado nunca deja al origen bajo su reorden, faltan datos da aviso.
- Tuyo: `src/dominio/agente/`, `pruebas/dominio/agente-*.test.ts`.

## C: cliente del modelo (cuando A haya commiteado)
- Leer `docs/diseno-agente.md`, sección 5 y "Cambios de entorno".
- Interfaz `ClienteDeModelo`, cliente falso, adaptador de OpenAI con `fetch` (sin SDK), topes de pasos y de gasto, tabla de precios configurable, modelo sin fijar en el código. Todo se prueba sin llamar a la API.
- Tuyo: `src/servidor/agente/modelo/`, `src/config/agente.ts`, `src/config/esquema-comercio.ts`, `src/config/entorno.ts`, `src/config/tienda-celulares.ts`, `src/config/comercio-ficticio.ts`, `.env.example`, sus pruebas.

## D: datos del agente (puede arrancar ya)
- Leer `docs/diseno-agente.md`, secciones 3 y 6.
- Tablas de propuestas, corridas y órdenes de compra; actor agente; estados y su puerta única; consultas de pedidos atrasados. Aprobar dos veces ejecuta una sola vez.
- Migración solo si la dueña la autorizó. Cambia el esquema y genera la migración en el mismo paso, para no romper las pruebas de las demás.
- Tuyo: `src/datos/esquema.ts`, `drizzle/`, `src/datos/agente/`, `src/config/estados.ts`, `src/dominio/tipos.ts`, `src/dominio/permisos.ts`, `docs/diagrama-de-estados.md`, sus pruebas.

## E: entregas (cuando A haya commiteado)
- Leer el módulo 3 de `docs/reto-comercio-agente.md`.
- Asignar repartidor, dirección, estados y enlace de seguimiento; vista del repartidor a 375 y 1280 px.
- Si hace falta cambiar el esquema, describe el cambio y pásaselo a D.
- Tuyo: `src/datos/entregas/`, `src/dominio/entregas.ts`, `src/config/entregas.ts`, `src/servidor/acciones/entregas.ts`, `src/app/entregas/`, `src/app/_componentes/panel/panel-shell.tsx`, sus pruebas. El e2e se escribe y lo corre G.

## F: pendientes de la carga desde Excel (puede arrancar ya)
- Leer "Carga desde Excel" en `docs/pendientes.md`: vista previa de 5 filas, resumen por sucursal y producto, búsqueda por IMEI, SKU o nombre.
- Tuyo: `src/app/inventario/carga/`, `src/datos/cargas/`, `src/dominio/carga-*.ts`, `src/servidor/acciones/carga.ts`, `src/servidor/carga/`, sus pruebas. El e2e se escribe y lo corre G.

## G: consolidar (sola, cuando B a F terminen)
- `npm run check`, arreglar lo que falle, `npm run demo` (pide el puerto 3000 libre).
- Actualizar estado, pendientes, correcciones y mapa. Commit con aprobación.

## Después de G
Segunda tanda: unir B, C y D (revisión diaria, aprobar y rechazar, pantalla de propuestas).
