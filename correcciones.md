# Correcciones repetidas

Cada corrección que se repite se vuelve regla de lint, tipo o prueba, y se anota aquí con el control que la impide. Se actualiza en el mismo commit de cada arreglo.

Cobertura: **Completa** (una herramienta automática la impide), **Parcial** (hay un control, pero deja pasar casos que se indican) o **Sin control** (solo texto o nada).

## Corregidas

| Corrección | Control | Cobertura |
|---|---|---|
| Pantallas importaban `servidor/` fuera de `acciones/` | Regla `no-restricted-imports` en `eslint.config.mjs` | Completa |
| El agente borró `src/datos/inventario/reservas.ts.bak` (sin seguir en git) sin aprobación. Su única diferencia con `reservas.ts` eran dos líneas: `import { descontarExistenciaLibre } from "./por-cantidad"` y `export { descontarExistenciaLibre }` al final; la función sigue definida y usada en `por-cantidad.ts`, así que no se perdió nada | Regla de texto en `AGENTS.md` (mostrar y esperar aprobación antes de borrar, copiar o mover). Hook `PreToolUse` en `.claude/settings.json` (`.claude/hooks/pedir-confirmacion.mjs`) que pide confirmación antes de `rm`, `mv`, `cp` y similares; `pruebas/arquitectura/hook.test.ts` lo prueba y falla si hay archivos `.bak` u `.orig` en el repositorio | Parcial: el hook reconoce una lista de comandos y patrones; un comando fuera de la lista no pide confirmación |
| Un comando copió la raíz del disco dentro de `drizzle/` porque una variable de shell quedó vacía (`cp -R $S/. drizzle/`); se limpiaron 11 GB con aprobación | Regla en `AGENTS.md` (solo texto): mostrar y esperar aprobación en todo comando que borre, copie o mueva, con rutas completas y sin variables que puedan quedar vacías. Las migraciones se generan con un archivo de configuración aparte fuera del proyecto y se copian archivo por archivo. El hook de `.claude/settings.json` pide confirmación para todo `rm`, `mv`, `cp`, `rsync`, `find -delete`, `git clean` y `sed -i`, con o sin variables | Parcial: el hook pide confirmación, pero no comprueba que la variable tenga valor; eso depende de la regla de texto |
| `drizzle-kit generate` produjo CHECK con `$1, $2` en lugar de los valores | `pruebas/datos/migraciones.test.ts` falla si una migración contiene `$<número>`; `pruebas/datos/restricciones.test.ts` dispara cada CHECK con un valor inválido y falla si algún CHECK no tiene prueba; el esquema usa `sql.raw` con literales. La prueba revisa todas las migraciones e instantáneas y también una generación desde cero | Completa |
| Un script se conectaba a la base con `crearConexion` y dependía de acordarse de llamar `exigirBaseLocal` | Los scripts y las pruebas se conectan con `conectarBaseLocal`, que rechaza bases no locales. `reiniciarBase` solo acepta el tipo `BaseLocal`. Lint prohíbe `crearConexion`, `baseDeDatos` y `postgres` en `scripts/` y `pruebas/` | Completa |
| `AUTH_SECRET` y `DATABASE_URL` tenían valor por defecto también en producción | En producción `leerEntorno` exige ambos (secreto de al menos 32 caracteres y distinto del de desarrollo) y `src/instrumentation.ts` lo comprueba al arrancar; cubierto por `pruebas/dominio/entorno.test.ts` | Completa |
| El agente editó `src/config/estados.ts` con un script de Python (`python3 - <<EOF ... open(p,'w')`) en lugar de las herramientas de edición, contra la regla de `AGENTS.md` (la regla solo nombra `sed -i`). El cambio era correcto y se detectó al revisar, pero ninguna herramienta lo frenó | `.claude/hooks/pedir-confirmacion.mjs` pide confirmación cuando un comando de Bash escribe en `src/`, `pruebas/`, `scripts/`, `docs/`, `eslint/` o `drizzle/` con un intérprete (`python`, `perl -i`, `ruby -i`, `node -e` o `tsx -e` con escritura de archivos) o con redirecciones (`>`, `>>`, `tee`); `pruebas/arquitectura/hook.test.ts` cubre los casos que deben pedir y los que no | Parcial: es una revisión de texto y no atrapa toda forma de escribir un archivo; solo vigila la herramienta Bash, no `Write` ni `Edit` |
| Una acción de servidor podía olvidar validar la sucursal | `definirAccion` exige declarar `sucursales` (el tipo lo obliga) y valida con `puedeOperarEnSucursal`; `pruebas/arquitectura/reglas.test.ts` exige una función cuando la entrada nombra una sucursal; `pruebas/servidor/definir-accion.test.ts` cubre los casos; `pruebas/datos/acciones-de-pedidos.test.ts` prueba el alcance de cada acción de pedidos | Parcial: `reglas.test.ts` revisa el texto (por ejemplo, que aparezca `usuario.sucursalesIds`), no que se use bien; una acción nueva con `"no_aplica"` no se cuestiona |
| Las funciones de inventario recibían `number` y un valor que violaba un CHECK solo fallaba en la base | Tipos `CantidadPositiva` y `CentavosNoNegativos` en las funciones de inventario; `pruebas/dominio/dinero.test.ts` comprueba que los constructores aceptan exactamente lo que acepta la base | Parcial: un valor se puede forjar con `as CantidadPositiva` fuera de `src/dominio/dinero.ts` y nada lo impide (anotado en `docs/pendientes.md`) |
| Dos pedidos simultáneos con las mismas líneas en orden opuesto podían bloquearse entre sí | `crearPedido` ordena las líneas antes de reservar; `pruebas/datos/pedidos.test.ts` («pedidos simultáneos con las mismas líneas en orden opuesto no se bloquean entre sí») | Parcial: cubre la creación de pedidos; traslados, entregas y cancelaciones siguen sin orden fijo (ver abajo) |
| Un estado fuera del diagrama, o desconocido, podía asignarse a un pedido o entrega | `cambiarEstadoDePedido` y `cambiarEstadoDeEntrega` son la única puerta y devuelven `transicion_no_permitida`; `pruebas/datos/estados.test.ts` comprueba que se permite exactamente lo que dibuja el diagrama; `pruebas/arquitectura/reglas.test.ts` busca por texto otros `update` de pedido o entrega | Parcial: la prueba de la única puerta busca `.update(pedido\|entrega\|tabla)` y no ve una escritura con SQL crudo (ver abajo) |
| Entregar un pedido cuyas reservas ya no estaban activas, o cancelar uno que se pagó justo antes del vencimiento | `reserva_no_vigente` y el guard `soloSiEstaEn` en `src/datos/pedidos/cambiar-estado.ts`; `pruebas/datos/reservas-de-pedido.test.ts` («si la reserva ya no está activa, no se entrega» y la carrera entre pago y vencimiento) | Completa |
| Un pedido que ya había pasado su plazo de pago todavía se podía pagar, según si alguien había consultado antes (revisión, 2.1) | `cambiarEstadoDelPedido` vence los pedidos atrasados antes de cambiar el estado; `pruebas/datos/acciones-de-pedidos.test.ts` prueba un pedido de 49 horas (rechazado, cancelado, stock liberado) y uno de 47 horas (se paga) | Parcial: el control está en la acción; quien llame a `cambiarEstadoDePedido` directamente desde `src/datos` no vence antes y nada lo detecta |
| Se podía registrar un equipo con un IMEI inválido, o un producto con el tipo de rastreo equivocado (revisión, 2.5) | `registrarEntradaDeUnidad` y `registrarEntradaPorCantidad` validan el producto, su rastreo y el identificador con la regla de su categoría (`src/dominio/identificador.ts`); `pruebas/datos/entradas.test.ts` | Completa para las dos funciones; un `insert` directo en `unidad` desde otra parte de `src/datos/inventario/` no pasaría por la validación |

## Detectadas en la revisión y todavía sin corregir

Pasan a la tabla de arriba, con su control, cuando se corrijan.

| Problema | Control hoy | Arreglo previsto |
|---|---|---|
| Un traslado por cantidad acepta el mismo origen y destino (2.4) | Sin control | Arreglo 3 |
| Traslados, entregas y cancelaciones bloquean filas en orden distinto y pueden bloquearse entre sí (2.3, supuesto sin reproducir) | Sin control | Arreglo 3 |
| Se puede crear una reserva sin pedido, y esa reserva nunca vence (2.2) | Sin control | Arreglo 4 |
| Cualquier sucursal puede cancelar un pedido ya pagado o preparado (2.7) | Sin control | Arreglo 5 |
| Crear pedidos, cambiar su estado y vencerlos no se miden en `npm run tiempos`; el paso de tiempos solo advierte y no hace fallar `check` (2.10) | Sin control | Arreglo 6 |
| La prueba de la única puerta no ve las escrituras con SQL crudo en `existencia`, `reserva`, `unidad`, `movimiento_inventario`, `pedido` y `entrega` | Sin control | Arreglo 7 |
| El inicio de sesión no limita intentos, acepta cualquier Host y responde más rápido si el correo no existe (2.9) | Sin control; anotado en `docs/pendientes.md` | Obligatorio antes de publicar el demo |

## Reglas de `AGENTS.md` que ninguna herramienta vigila

- La marca de Waps vive solo en la configuración del comercio y no en el código.
- El demo muestra «Demo» de forma visible y no procesa pagos reales.
- Las reglas de commits: rutas explícitas, sin push y sin líneas de atribución de IA.
- No actualizar `tiempos/linea-base.json` sin aprobación. `scripts/tiempos.ts` pide la bandera `--aprobado-por-el-dueno`, pero quien ejecute el comando puede pasarla.
- Las reglas del hook cubren solo la herramienta Bash.
