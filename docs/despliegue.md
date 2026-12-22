# Despliegue

Estado al 21/12/2026. Cada punto se comprobó leyendo el código; lo que no se ejecutó en un servidor real está marcado como "sin probar".

## Lo que decide la dueña antes de publicar
1. Dónde se aloja la app y qué planificador llama las tareas (ver "Tareas programadas"). Para el demo hay un `vercel.json` listo (ver "Demo en Vercel"); para un comercio real nada está elegido: no hay `.github/` ni `Dockerfile` para la app (solo `docker-compose.yml`, que levanta Postgres local).
2. Cómo se crea el primer comercio y sus usuarios en producción (ver "Datos iniciales"). Hoy no hay camino.
3. Si se publica con una sola instancia o con varias (ver "Lo que solo funciona en un proceso").

## Demo en Vercel (plan gratis) con Postgres en la nube
Preparado, sin desplegar y sin conectar a ninguna base remota. Lo que se comprobó: pruebas de la protección, de la configuración ficticia y de la carga de datos sobre una base local de pruebas. Sin probar: `next build` en Vercel, la conexión a una base real y la ejecución de los cron.

Qué hay en el repo:
- `vercel.json`: dos cron diarios. `/api/tareas/vencer-reservas` a las 06:00 UTC (medianoche en El Salvador) y `/api/tareas/agente` a las 12:00 UTC (6 a. m. en El Salvador). Vercel manda `Authorization: Bearer $CRON_SECRET` solo si la variable existe.
- `npm run demo:nube` (`scripts/demo-nube.ts`): aplica las migraciones y carga datos inventados en una base remota. Lee la URL de `DATABASE_URL_NUBE` (no de `DATABASE_URL`). Rechaza: URL local, sin `?sslmode=require`, base con tablas (solo carga bases vacías y nunca borra), y ejecución sin terminal. Pide escribir el anfitrión de la base antes de tocar nada.
- Los scripts locales (`db:migrar`, `semilla`, `demo`) siguen rechazando todo lo que no sea localhost con `_dev` o `_test`. La única excepción de lint es para `scripts/demo-nube.ts` en `eslint.config.mjs`.
- Marca: Casa Boreal (`src/config/demo-en-la-nube.ts`), con sucursales y direcciones ficticias. Nada de Waps. La demo trae pagos simulados activos (sin cobro real) y la insignia "Demo".

Pasos (los hace la dueña):
1. Crea una base Postgres vacía en un proveedor con plan gratis (por ejemplo Neon) en la región más cercana a las funciones de Vercel. Copia la cadena de conexión directa (no la del agrupador) con `?sslmode=require`.
2. En tu terminal, con la cadena entre comillas simples: `DATABASE_URL_NUBE='postgres://…?sslmode=require' npm run demo:nube`. Escribe el anfitrión que te pide. Apunta los usuarios y la clave que imprime.
3. Sube el repositorio a GitHub (la sesión no hace push) e impórtalo en Vercel. Next.js se detecta solo; Node 22.
4. En Vercel, Production, define: `DATABASE_URL` (la misma cadena), `AUTH_SECRET` (`openssl rand -base64 48`), `CRON_SECRET` (`openssl rand -hex 32`). Opcionales: `AUTH_URL` con la URL final `https://…`, `OPENAI_API_KEY`. `CABECERA_DE_IP_DE_CONFIANZA` (por ejemplo `x-real-ip`, que Vercel sobrescribe) sin probar.
5. Despliega. Los cron se registran solo en el despliegue de Production. En Settings → Cron Jobs se pueden ejecutar a mano.
6. Comprueba: entra con el usuario dueño, abre la tienda pública y ejecuta los dos cron desde Vercel (deben responder 200).

Límites del plan gratis que cambian el comportamiento:
- Los cron corren como máximo una vez al día y Vercel los ejecuta en cualquier minuto de la hora indicada. Una reserva vencida puede seguir en `reservado` hasta un día (la frecuencia sugerida era cada 15 minutos).
- Cada instancia abre hasta 10 conexiones (`src/datos/cliente.ts`). Con la cadena directa, revisa el máximo de conexiones del plan gratis. La cadena con agrupador no se probó: `cliente.ts` usa sentencias preparadas y manda `jit=off` al conectar, y un agrupador en modo transacción puede rechazar ambas cosas.
- Los límites en memoria de la tienda y del inicio de sesión cuentan por instancia (ver "Lo que hoy solo funciona en un proceso").
- Los usuarios de la demo comparten una clave de prueba que está en el repositorio: quien conozca el repo y la URL puede entrar como dueño. No cargues datos reales en esa base.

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
- Para el demo en la nube, `npm run demo:nube` migra una base remota vacía con su propia confirmación (ver "Demo en Vercel"); no sirve para un comercio real, porque también carga datos de prueba y rechaza bases con tablas. Para producción real falta un camino de solo migración. No se debe relajar `exigirBaseLocal`, porque también protege la semilla y el demo.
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

- Estado: `vercel.json` programa las dos tareas una vez al día (sin probar en Vercel); fuera de Vercel ningún planificador está configurado. Mientras no lo esté, un pedido vencido sigue en `reservado`. La frecuencia del agente no está fijada en el código; "una vez al día" es lo que dice su nombre y `docs/diseno-agente.md`.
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
- [ ] Elegir alojamiento y planificador para un comercio real. Demo: `vercel.json` listo, falta desplegar y definir `CRON_SECRET`.
- [ ] Escribir y probar el camino de migración a producción real (el demo usa `npm run demo:nube`).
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
