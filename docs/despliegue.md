# Despliegue

Estado al 21/12/2026. Cada punto se comprobó leyendo el código; lo que no se ejecutó en un servidor real está marcado como "sin probar".

## Lo que decide la dueña antes de publicar
1. Dónde se aloja la app y qué planificador llama las tareas (ver "Tareas programadas"). Nada de esto está elegido: no hay `vercel.json`, ni `.github/`, ni `Dockerfile` para la app (solo `docker-compose.yml`, que levanta Postgres local).
2. Cómo se crea el primer comercio y sus usuarios en producción (ver "Datos iniciales"). Hoy no hay camino.
3. Si se publica con una sola instancia o con varias (ver "Lo que solo funciona en un proceso").

## Variables de entorno
Se leen y validan en `src/config/entorno.ts`. `src/instrumentation.ts` las valida al arrancar el servidor. El modo producción exige `NODE_ENV=production` y no aplica durante `next build`.

| Variable | Desarrollo | Producción |
|---|---|---|
| `DATABASE_URL` | Opcional; por defecto `postgres://comercio:comercio@localhost:5433/comercio_dev` | Obligatoria |
| `AUTH_SECRET` | Opcional; hay un secreto de desarrollo | Obligatoria, 32 caracteres o más, distinta del secreto de desarrollo |
| `CRON_SECRET` | Opcional | Opcional para arrancar, pero sin ella las dos tareas programadas responden 401. Si se define, 32 caracteres o más |
| `AUTH_URL` | Opcional | Opcional. Sin ella `trustHost` queda en `true` y se acepta cualquier cabecera Host (`src/servidor/auth.ts:52`). Decisión de la dueña del 21/12/2026: se deja opcional; definirla en producción sigue pendiente |
| `OPENAI_API_KEY` | Opcional | Opcional. Sin ella, o sin modelo en la configuración del comercio, el agente no usa IA (`crearClienteSegunEntorno` devuelve `null`) |
| `CABECERA_DE_IP_DE_CONFIANZA` | Opcional | Opcional, pero sin ella todos los clientes comparten la clave `"local"` en los límites de la tienda pública (`src/servidor/ip-del-cliente.ts`) |

Notas:
- `.env.example` no lista `CABECERA_DE_IP_DE_CONFIANZA`. Falta añadirla.
- `CABECERA_DE_IP_DE_CONFIANZA` es el nombre de la cabecera que pone el proxy, por ejemplo `x-forwarded-for` (toma el último valor) u otra (toma el primero). Solo sirve si el proxy la sobrescribe; si la app queda accesible directo, el cliente puede inventarla.
- El inicio de sesión (`src/servidor/auth.ts:77`) no usa esa variable: toma `x-forwarded-for` o `x-real-ip` tal como llegan, así que un cliente directo puede evadir el límite por IP (queda el límite por correo).
- `BASE_DE_PRUEBA` solo es para pruebas (`comercio_<sesión>_test`); no se usa en producción.
- La URL de la base de pruebas está escrita con usuario y clave locales en `src/config/base-de-prueba.ts`.

## Migraciones
- Las migraciones están en `drizzle/` (0000 a 0005) y se versionan. `npm run db:generar` crea una nueva.
- **`npm run db:migrar` no sirve contra producción.** `scripts/migrar.ts` abre la base con `conectarBaseLocal`, que llama a `exigirBaseLocal` y rechaza cualquier base que no esté en `localhost` o cuyo nombre no termine en `_dev` o `_test` (`src/dominio/proteccion-base.ts`). Es una protección deliberada de AGENTS.md.
- Falta definir cómo se aplican en producción. Opciones para decidir: un script aparte, sin la protección local y con su propia confirmación, que llame a `migrate` de `drizzle-orm/postgres-js/migrator` con `./drizzle`; o `drizzle-kit migrate` con la URL de producción. Ninguna está escrita ni probada. No se debe relajar `exigirBaseLocal`, porque también protege la semilla y el demo.
- La app no migra sola al arrancar.
- `drizzle-kit` y `tsx` son dependencias de desarrollo; si se instala con `--omit=dev` no estarán.

## Datos iniciales
- La fila de `comercio` (nombre, moneda, zona horaria y toda la configuración validada por `src/config/esquema-comercio.ts`) y los usuarios solo los crea `scripts/semilla.ts`, que borra la base (`reiniciarBase`) y exige base local. No hay un camino de alta para producción.
- `configuracionDelComercio` lanza "No hay un comercio configurado" si la tabla está vacía; con una base recién migrada, las pantallas y las tareas programadas fallan.
- La configuración que hoy existe es ficticia (`src/config/comercio-ficticio.ts`) y la del demo de Waps (`src/config/tienda-celulares.ts`, con `pagos: { simulados: true }`). Antes de publicar con datos reales hace falta un script de alta, con aprobación de la dueña.
- Cuidado: `pagos.simulados` activo en la configuración real habilitaría el pago de prueba. Comprobar que esté en `false` (el esquema lo trae en `false` por defecto) y que `pagarPedidoDeLaTienda` siga rechazando con `pago_no_disponible` (ver `docs/pendientes.md`).
- El agente crea solo su usuario de sistema (`obtenerActorAgente`, `src/datos/agente/actor.ts`) con `claveHash: "sin-acceso"`; no puede iniciar sesión.

## Tareas programadas
La app no programa nada por sí misma: dos rutas `GET` esperan que un planificador externo las llame con `Authorization: Bearer $CRON_SECRET`. La comparación es de tiempo constante; sin secreto definido o con otro valor responde 401.

| Ruta | Qué hace | Frecuencia sugerida | Límite de duración | Respuestas |
|---|---|---|---|---|
| `/api/tareas/vencer-reservas` | Vence los pedidos reservados sin pagar y libera su inventario | Cada 15 minutos (según `docs/pendientes.md`) | Corta la espera a los 25 s; `maxDuration = 30` | 200 `{ vencidos }`, 401, 504 |
| `/api/tareas/agente` | Revisión diaria del agente: detecta, explica con IA dentro del tope de gasto y guarda propuestas | Una vez al día | Corta la espera a los 55 s; `maxDuration = 60` | 200 `{ guardadas, repetidas, vencidas, usoIa }`, 401, 504, 500 |

- Estado: ningún planificador está configurado. Mientras no lo esté, un pedido vencido sigue en `reservado`. La frecuencia del agente no está fijada en el código; "una vez al día" es lo que dice su nombre y `docs/diseno-agente.md`.
- El límite de duración corta la espera de la respuesta, pero no cancela la consulta en curso. Es seguro porque cada pedido se vence de forma independiente y solo si sigue sin pagar.
- `maxDuration` lo respetan plataformas tipo Vercel; en un servidor propio con `next start` no aplica, pero el corte interno de 25 s y 55 s sí.
- Ambas rutas son `force-dynamic` y registran una línea en la salida estándar.
- Sin `OPENAI_API_KEY` la revisión del agente corre sin IA (cliente `null`). Qué se envía a OpenAI está en `src/servidor/agente/modelo/datos-enviados-a-openai.md`.

## Lo que hoy solo funciona en un proceso
Todo esto vive en la memoria del proceso. Con más de una instancia, o con reinicios, cambia el comportamiento:
1. **Límites de la tienda pública** (`src/servidor/limites.ts`): crear, operar, leer, buscar y buscar por código. Cada instancia cuenta aparte, así que el tope real es el tope por el número de instancias, y un reinicio lo borra.
2. **Límite de intentos de acceso** (`src/servidor/auth.ts:41-42`, 10 por correo y 30 por IP cada 15 minutos): igual. Tras un corte, un empleado legítimo puede quedar bloqueado hasta 15 minutos. El bloqueo por correo sí protege aunque falle la cabecera de IP.
3. **Conexión a la base** (`src/datos/cliente.ts`): se guarda en `globalThis`, con 10 conexiones por proceso. Con N instancias son 10×N conexiones; revisar el máximo de Postgres o usar un agrupador.
4. **Sesión**: es JWT sin estado en servidor (12 horas), así que funciona con varias instancias siempre que compartan `AUTH_SECRET`. No se puede revocar una sesión antes de que venza.
5. Las tareas programadas no guardan estado en memoria; son seguras con varias instancias porque cada pedido se vence de forma independiente. No se probó la ejecución simultánea de dos llamadas.

Para producción con varias instancias hace falta un almacén compartido (la base de datos o Redis) para los puntos 1 y 2, y un proxy de confianza que ponga la cabecera de IP (ver `docs/pendientes.md`, "Tienda pública"). Con una sola instancia detrás de un proxy y `CABECERA_DE_IP_DE_CONFIANZA` definida, el límite funciona, salvo la pérdida al reiniciar.

## Lo que falta antes de publicar
- [ ] Elegir alojamiento y planificador, y programar las dos tareas con `CRON_SECRET`.
- [ ] Escribir y probar el camino de migración a producción (no se puede con `db:migrar`).
- [ ] Escribir el alta del comercio y de los usuarios reales; no usar la semilla.
- [ ] Definir `AUTH_URL` (decisión de la dueña: hoy opcional).
- [ ] Definir `CABECERA_DE_IP_DE_CONFIANZA` y que el proxy la sobrescriba; hacer que el inicio de sesión use la misma regla que la tienda (`origenDeLaPeticion` hoy confía en `x-forwarded-for`).
- [ ] Mover los límites a un almacén compartido si habrá más de una instancia.
- [ ] Añadir `CABECERA_DE_IP_DE_CONFIANZA` a `.env.example`.
- [ ] Comprobar `pagos.simulados` en `false` en la configuración real.
- [ ] Decidir si se caduca el token de seguimiento al entregar o cancelar (`docs/pendientes.md`).
- [ ] Aprobación de la dueña para publicar el demo: debe mostrar "Demo" de forma visible, sin pagos reales (AGENTS.md, "Marca").
- [ ] Copias de seguridad de Postgres: no hay nada en el repositorio.
- [ ] Sin probar: `next build` y `next start` con `NODE_ENV=production` y las variables reales; el service worker (`/sw.js`, ruta en `src/app/sw.js/route.ts`) detrás del dominio y HTTPS reales.
- [ ] Sin probar: tiempos de las tareas contra una base con volumen real (`tiempos/linea-base.json` no se toca sin aprobación).
