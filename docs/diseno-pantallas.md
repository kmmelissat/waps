# Diseño de pantallas internas (paso 4)

Pantallas del panel para el dueño y la sucursal: inventario por sucursal, lista de pedidos y detalle de pedido. Pensadas para celular (375 px primero). Nada de esto está construido.

## Alcance y base

- Marca: nombre "Demo" y verde provisional `#5CBA90` (`docs/supuestos.md`, supuesto 1). El nombre, el color y los textos salen de la configuración del comercio, nunca del código. Se prueba también con la segunda configuración ficticia.
- Contraste: el texto blanco sobre `#5CBA90` da cerca de 2.4 a 1 y no cumple AA. Todo botón o franja con fondo verde lleva texto oscuro (por ejemplo el casi negro `#1C1C1E`), nunca blanco. El color del texto sobre el color principal no es fijo: cada configuración de comercio define el suyo (`textoSobrePrimario`), porque otra paleta puede necesitar otro. La prueba de contraste de 4.5 a 1 aplica a todas las configuraciones, incluida la ficticia.
- Pagos: simulados. No hay cobro real ni datos de tarjeta; "Marcar pagado" solo registra el cambio de estado y no pide ninguna referencia.
- Inventario en el paso 4: solo lectura.
- Celular y computadora: se diseña para 375 px primero y también para 1280 px, con composición propia en cada ancho y no la vista de celular estirada. En pantallas anchas el contenido va en un contenedor de ancho máximo; el inventario y los pedidos usan rejilla o tabla de varias columnas, y la barra inferior pasa a navegación lateral o superior. Sin scroll horizontal en ninguno de los dos. Los 44 px de objetivo táctil se exigen a 375 px. `npm run check` toma capturas a ambos anchos en `evidencia/`.
- Idioma: español neutro, sin tono de marca por ahora.
- Insignia "Demo" visible en la barra superior de todas las pantallas. Sin pagos reales.
- Roles con acceso: `dueno` (todas las sucursales) y `sucursal` (solo las suyas). El `repartidor` no entra a estas pantallas; sus pantallas son de la etapa 5.
- Los datos salen de las acciones que ya existen (`consultarExistenciasPermitidas`, `listarPedidosPermitidos`, `verPedido`, `cambiarEstadoDelPedido`, `crearPedidoDeSucursal`). La UI solo llama a `src/servidor`.
- Montos y cantidades se muestran tal como las entrega el servidor (`formatearUsd`); la pantalla no calcula.
- Los botones que el rol no puede usar no se muestran. El servidor valida igual y su rechazo se muestra como error.

### Estados y reglas de pedido

Estados (`src/config/estados.ts`): `reservado → pagado → preparado → entregado`, y `cancelado` desde reservado, pagado o preparado. Entregado y cancelado son finales.

| Regla | Efecto en pantalla |
|---|---|
| Un pedido vencido no se paga | "Vencido" no es un estado: es un pedido `cancelado` por el sistema, con motivo "venció el plazo" y sin usuario en el historial. La pantalla lo muestra con la insignia "Vencido" y sin botón Pagar |
| El pago es simulado | Marcar pagado lo hace el dueño o la sucursal del pedido; no hay cobro real ni se pide referencia |
| La sucursal avanza hasta entregado | Sucursal ve Marcar pagado, Preparar y Entregar |
| La sucursal cancela solo si no está pagado | Sucursal ve Cancelar únicamente en `reservado` |
| Cancelar un pedido pagado o preparado es solo del dueño | Dueño ve Cancelar en `pagado` y `preparado`, con motivo obligatorio; sucursal no |
| El demo no devuelve dinero | Al cancelar un pedido pagado, la pantalla avisa que el demo no maneja devoluciones |

Plazo de reserva: 48 h (`reservas.horasParaPagar`). Se muestra como "Vence en 5 h" o "Venció hace 2 h". No hay avisos de vencimiento aparte: basta ese texto en la lista y en el detalle.

### Piezas comunes

- **Barra superior:** título grande, insignia "Demo", menú con cerrar sesión.
- **Barra inferior:** Inventario · Pedidos. Dos pestañas, objetivos táctiles de 44 px.
- **Selector de sucursal:** dueño ve "Todas" y las sucursales; sucursal con una sola no ve selector, y con varias ve solo las suyas.
- **Insignias de estado:** color más texto, nunca solo color, con texto oscuro sobre los fondos verdes. Reservado (ámbar), Pagado (azul), Preparado (verde claro), Entregado (verde), Cancelado (gris), Vencido (gris, con la etiqueta "Vencido"; es un cancelado con motivo "venció el plazo").
- **Errores de acción:** aviso en la parte baja con texto claro y botón Reintentar si aplica. Mapa de errores: `sin_sesion` lleva a iniciar sesión; `no_autorizado` dice "No tienes permiso para esto"; `rechazado` muestra el motivo en palabras (mapa de textos en la configuración); `entrada_invalida` no debería ocurrir desde la UI.

---

## 1. Inventario por sucursal (`/inventario`)

**Para quién:** dueño y sucursal.

**Qué muestra:** por cada producto, lo disponible y lo reservado en la sucursal elegida. Con "Todas" (solo dueño), una fila por producto con el total y, al abrirla, el desglose por sucursal. Búsqueda por nombre o SKU y filtro por categoría. Productos con disponible 0 al final y marcados "Agotado".

Dato de origen: `consultarExistencias` entrega producto, sku, categoría, sucursal, disponible y reservada.

```
┌─────────────────────────────┐
│ Inventario            [Demo]│
│ Sucursal: [Las Cascadas  ▾] │
│ 🔍 Buscar producto o SKU    │
│ [Todas] [Celulares] [Acces.]│
├─────────────────────────────┤
│ iPhone 15 128 GB            │
│ IP15-128          Disp. 4   │
│ Celulares         Reserv. 1 │
├─────────────────────────────┤
│ Cargador USB-C 20 W         │
│ CAR-20W           Disp. 12  │
│ Accesorios        Reserv. 0 │
├─────────────────────────────┤
│ Funda iPhone 15   Agotado   │
│ FUN-IP15          Disp. 0   │
├─────────────────────────────┤
│  [Inventario]   [Pedidos]   │
└─────────────────────────────┘
```

Vista "Todas" del dueño, fila abierta:

```
│ iPhone 15 128 GB   Disp. 9  │
│ ▾ Las Cascadas     4 · R 1  │
│   Las Ramblas ST   3 · R 0  │
│   San Miguel       2 · R 1  │
```

**Botones por rol:**

| Botón | Dueño | Sucursal |
|---|---|---|
| Buscar y filtrar | sí | sí |
| Cambiar de sucursal | sí | solo entre las suyas |
| Ver unidades (IMEI) de un equipo | sí | sí, de sus sucursales |

Pantalla solo de lectura: sin botones de entrada, salida ni traslado. Registrar entradas y trasladar mercadería van en un paso posterior.

**Estados:**

- **Vacía:** "No hay productos en esta sucursal todavía." Con filtro o búsqueda sin resultados: "Nada coincide con tu búsqueda" y botón Quitar filtros. Para el dueño se añade "Carga inicial pendiente" si no hay existencias en ninguna sucursal.
- **Cargando:** cuatro filas esqueleto con la forma de la fila. El selector y el buscador se ven desde el inicio.
- **Falla:** en lugar de la lista, "No pudimos cargar el inventario" y Reintentar. Si falla con datos ya mostrados, se conservan y aparece un aviso "Datos de hace X min".
- **Sin acceso:** una sucursal sin sucursales asignadas ve "Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una." (`listarPedidos` ya devuelve vacío en ese caso).

---

## 2. Lista de pedidos (`/pedidos`)

**Para quién:** dueño y sucursal.

**Qué muestra:** pedidos más recientes primero. Por fila: código, cliente, sucursal (solo si el usuario ve más de una), total, cantidad de líneas, estado y, si está reservado, el tiempo que le queda. Filtro por estado con pestañas sin contadores: Por pagar, Pagados, Preparados, Entregados, Cancelados. Los vencidos aparecen en Cancelados con la insignia "Vencido". La lista carga por partes (20 pedidos) y al final tiene el botón "Ver más", que añade la siguiente parte sin perder el lugar.

```
┌─────────────────────────────┐
│ Pedidos               [Demo]│
│ Sucursal: [Todas         ▾] │
│ [Por pagar][Pagados]        │
│ [Preparados][Entregados]... │
├─────────────────────────────┤
│ PED-0042          Reservado │
│ Ana López         $729.00   │
│ Las Cascadas · 1 línea      │
│ Vence en 5 h                │
├─────────────────────────────┤
│ PED-0041            Pagado  │
│ Luis Pérez        $59.00    │
│ San Miguel · 2 líneas       │
├─────────────────────────────┤
│ PED-0038            Vencido │
│ Marta Ruiz        $319.00   │
│ Venció hace 2 h             │
├─────────────────────────────┤
│        [ Ver más ]          │
│                    [+ Nuevo]│
│  [Inventario]   [Pedidos]   │
└─────────────────────────────┘
```

**Botones por rol:**

| Botón | Dueño | Sucursal |
|---|---|---|
| Abrir un pedido | sí | sí, de sus sucursales |
| Filtrar por estado y sucursal | sí | sí |
| Nuevo pedido (último sub-paso del paso 4) | sí | sí, en sus sucursales |
| Ver más | sí | sí |
| Acciones rápidas en la fila | no (se hace en el detalle) | no |

Sin acciones en la lista: evita toques accidentales sobre pedidos y dinero.

**Estados:**

- **Vacía:** sin pedidos en absoluto: "Aún no hay pedidos" y botón Nuevo pedido. Pestaña sin pedidos: "No hay pedidos por pagar".
- **Cargando:** filas esqueleto; las pestañas se ven desde el inicio. Al pulsar "Ver más", el botón muestra un indicador y las filas ya cargadas se quedan.
- **Falla:** "No pudimos cargar los pedidos" con Reintentar; las pestañas siguen activas. Si falla "Ver más", se conservan las filas y aparece "No pudimos cargar más" con Reintentar.
- **Sin más pedidos:** cuando ya no hay más, el botón "Ver más" desaparece.
- **Orden vencido:** al abrir la lista, el servidor vence primero lo que corresponde (`listarPedidos` lo hace antes de leer), así que ninguna fila "Reservado" tiene el plazo pasado.

### Nuevo pedido (hoja desde la lista)

Lo pueden crear el dueño y la sucursal (en las suyas). Es el último sub-paso del paso 4. Elige sucursal (fija si solo tiene una), nombre del cliente, teléfono opcional y productos con cantidad, o la unidad por IMEI en equipos. Solo se ofrecen productos de la sucursal elegida: un pedido con productos de otra sucursal queda fuera. Botón Reservar. Resultado: "Pedido PED-0043 reservado. Vence en 48 h" y abre su detalle. Errores esperables: sin existencias suficientes, unidad ya reservada. Se muestra el motivo y la hoja queda abierta con lo escrito.

---

## 3. Detalle de pedido (`/pedidos/[id]`)

**Para quién:** dueño y sucursal.

**Qué muestra:** código, estado, cliente, teléfono, sucursal, líneas (producto, SKU, IMEI si lo tiene, cantidad, precio unitario, subtotal), total, plazo para pagar si está reservado, e historial de cambios con fecha y quién lo hizo (o "Sistema" cuando venció).

```
┌─────────────────────────────┐
│ ‹ Pedidos             [Demo]│
│ PED-0042                    │
│ ● Reservado · vence en 5 h  │
├─────────────────────────────┤
│ Ana López · 7000-0000       │
│ Las Cascadas                │
├─────────────────────────────┤
│ iPhone 15 128 GB            │
│ IMEI 35…  1 × $729  $729.00 │
│ Funda iPhone 15             │
│ 2 × $15   $30.00            │
├─────────────────────────────┤
│ Total               $759.00 │
├─────────────────────────────┤
│ Historial                   │
│ Reservado · 15 dic 10:02    │
│   por Carla                 │
├─────────────────────────────┤
│ [ Marcar pagado           ] │
│ [ Cancelar pedido         ] │
└─────────────────────────────┘
```

**Botones según rol y estado:**

| Estado | Dueño | Sucursal |
|---|---|---|
| Reservado, plazo vigente | Marcar pagado · Cancelar | Marcar pagado · Cancelar |
| Reservado, plazo vencido (cancelado con motivo "venció el plazo") | ninguno | ninguno |
| Pagado | Preparar · Cancelar (con motivo) | Preparar |
| Preparado | Entregar · Cancelar (con motivo) | Entregar |
| Entregado | ninguno | ninguno |
| Cancelado o vencido | ninguno | ninguno |

Reglas visibles:

- El botón principal (verde, texto oscuro) es siempre el siguiente paso del flujo; Cancelar es secundario, en rojo, al final.
- Cancelar un pedido `reservado` pide confirmación: "Se liberan las unidades reservadas." El motivo es opcional, en texto libre.
- El motivo obligatorio y el aviso de que el demo no devuelve dinero aplican solo a pagado y preparado, y solo las ve el dueño.
- Cancelar un pedido `pagado` o `preparado` (solo dueño) abre una hoja con un campo de motivo obligatorio, en texto libre; el botón Cancelar pedido queda deshabilitado hasta escribirlo. Aviso fijo en la hoja: "El demo no maneja devoluciones de dinero. Cancelar solo libera las unidades; cualquier reembolso se hace aparte."
- Entregar sirve igual para recogida en sucursal y para entrega local; pide confirmación: "El stock reservado se descuenta del inventario." Asignar repartidor y seguimiento son de la etapa 5.
- Sucursal en pedido pagado o preparado: sin Cancelar, con una nota: "Solo el dueño puede cancelar un pedido pagado o preparado."
- Marcar pagado dice "Pago simulado" en la confirmación; no hay datos de tarjeta ni cobro.
- El motivo de la cancelación se muestra en el detalle y en el historial. En el vencido: "Venció el plazo" y autor "Sistema".
- En el pedido vencido, en lugar de botones, una franja: "Venció el 15 dic 10:02. Las unidades volvieron al inventario. Crea un pedido nuevo."

Mientras se envía una acción el botón queda deshabilitado con indicador. Si el servidor rechaza por el plazo, la pantalla se recarga y muestra el pedido ya como vencido.

**Estados:**

- **Vacía (sin líneas):** no debe existir; un pedido siempre tiene al menos una línea. Si llegara así, "Este pedido no tiene productos" y se avisa como error de datos.
- **Cargando:** cabecera con el código y esqueletos para cliente, líneas e historial; los botones no se muestran hasta saber estado y rol.
- **Falla de carga:** "No pudimos cargar este pedido" y Reintentar. Si el pedido no existe o es de otra sucursal: "Pedido no encontrado" (el servidor responde igual en ambos casos, sin revelar si existe) y volver a la lista.
- **Falla de acción:** aviso con el motivo; el pedido se recarga para mostrar el estado real (puede haber cambiado en otra pantalla).

---

## Acciones de servidor que faltan

Ya existen: `consultarExistenciasPermitidas`, `crearPedidoDeSucursal`, `listarPedidosPermitidos`, `verPedido`, `cambiarEstadoDelPedido`.

| Falta | Para qué | Nota |
|---|---|---|
| Reglas por rol y estado dentro de `cambiarEstadoDelPedido` | Que la sucursal no cancele un pedido pagado o preparado y que nadie pague uno vencido | Hoy `dueno` y `sucursal` pueden pedir cualquier transición del diagrama. Es lo que otra sesión está cambiando; este diseño asume que quedará así |
| Motivo en la cancelación | Motivo obligatorio al cancelar un pedido pagado o preparado, y "venció el plazo" al vencer | La acción debe recibir `motivo` y rechazar si falta en esos estados. El vencimiento automático debe guardar "venció el plazo" |
| Dónde guardar el motivo | Mostrarlo en el detalle y el historial | `transicion_de_estado` no tiene columna de motivo (solo `de`, `a`, `usuarioId`, `creadoEn`). Hace falta una migración que agregue una columna `motivo` de texto, opcional, a `transicion_de_estado`. No la creé: la generas tú con tu comando. `cambiarEstadoDePedido` y `vencer-sin-pagar` deben escribirla |
| Datos para pintar los botones | La UI debe saber qué acciones ofrecer sin duplicar reglas | `verPedido` y `listarPedidosPermitidos` deberían devolver las transiciones permitidas para el usuario, si el motivo es obligatorio, y `vencido` como dato (cancelado con motivo "venció el plazo"), calculado en el servidor |
| Motivos de rechazo con texto | Mostrar "No hay existencias" o "Venció" en palabras | `rechazado(motivo)` devuelve un código; falta un mapa de códigos a textos en la configuración |
| Paginación de `listarPedidosPermitidos` | Cargar por partes con "Ver más" | Hoy devuelve todos los pedidos. Debe recibir un límite y un punto de partida (por fecha e id) y decir si hay más |
| Productos para el formulario de nuevo pedido | Elegir producto, precio y unidades disponibles de la sucursal elegida | `crearPedidoDeSucursal` pide ids y cantidades; falta una acción que liste productos con precio y unidades por IMEI de una sucursal |
| Sucursales del usuario | Selector de sucursal | Falta una acción que devuelva nombre e id de las sucursales a las que tiene acceso |
| Listar unidades por IMEI de un producto | Detalle de equipo en inventario (lectura) | No hay consulta |

Fuera del paso 4, para después: acciones de registrar entradas (`registrarEntradaPorCantidad`, `registrarEntradaDeUnidad`) y de trasladar (`trasladarPorCantidad`, `trasladarUnidad`). Las funciones existen en `src/datos/inventario/`; falta la acción de servidor y la pantalla.

## Dudas que decides tú

Decididas y ya reflejadas arriba: pago simulado sin referencia; vencido es un cancelado del sistema; cancelar pagado o preparado es solo del dueño con motivo obligatorio; inventario de solo lectura; la sucursal crea pedidos; pedidos con productos de otra sucursal quedan fuera; Entregar sirve para recogida y entrega local; sin avisos de vencimiento aparte; sin contadores y con "Ver más"; español neutro; texto oscuro sobre el verde.

También cerradas: el motivo es opcional al cancelar un pedido `reservado` y obligatorio si está pagado o preparado; el motivo es texto libre; "Ver más" carga de a 20; el color del texto sobre el verde no es fijo, cada configuración de comercio define el suyo y la prueba de contraste 4.5 a 1 aplica a todas.

No quedan dudas abiertas.

## Orden de sub-pasos del paso 4

Cada sub-paso se entrega y se comprueba por separado, antes de empezar el siguiente. Cada uno añade pruebas de acciones de servidor y capturas de Playwright; `npm run check` debe pasar al cerrarlo.

| # | Sub-paso | Qué incluye | Cómo se comprueba por separado |
|---|---|---|---|
| 1 | Base de pantallas | Barra superior con "Demo", barra inferior, marca desde la configuración con texto oscuro sobre el verde, sesión y acceso por rol, acción de sucursales del usuario y selector | Prueba de contraste 4.5 a 1 en cada configuración; captura de las dos configuraciones; dueño ve todas las sucursales, sucursal solo las suyas, repartidor no entra |
| 2 | Inventario de solo lectura | Pantalla 1 completa: búsqueda, filtro, desglose por sucursal, estados vacía, cargando y falla | Con la semilla, las cifras de disponible y reservada coinciden con `consultarExistencias`; sucursal no ve otras sucursales; capturas de los cuatro estados |
| 3 | Lista de pedidos | Pantalla 2 sin "Nuevo": pestañas por estado sin contadores, "Ver más" (paginación en `listarPedidosPermitidos`), "Vence en X h", insignia "Vencido" | Prueba de paginación con más de 20 pedidos (sin repetir ni saltar filas); un pedido vencido aparece en Cancelados; capturas de los estados |
| 4 | Detalle de pedido, solo lectura | Pantalla 3 sin botones: líneas, total, historial con motivo y autor "Sistema" | Un pedido de cada estado se ve completo; un pedido de otra sucursal da "Pedido no encontrado" |
| 5 | Reglas por rol y estado, y motivo | Reglas en `cambiarEstadoDelPedido`, motivo en la cancelación, columna `motivo` (migración que generas tú), vencido sin pago | Pruebas de la matriz rol × estado × transición; sucursal rechazada al cancelar un pedido pagado o preparado; pagar uno vencido se rechaza; cancelar pagado sin motivo se rechaza |
| 6 | Botones de avance y cancelación | Marcar pagado, Preparar, Entregar, Cancelar con confirmaciones, hoja de motivo y aviso de que no hay devoluciones | Playwright recorre el flujo completo como sucursal y como dueño; el stock baja al entregar y se libera al cancelar |
| 7 | Nuevo pedido | Hoja de nuevo pedido, acción de productos de una sucursal, errores de existencias | Crear el pedido reserva stock; dos sucursales a la vez no reservan la misma unidad; un producto de otra sucursal no se puede elegir |

Dependencias: 1 antes de todo; 2 y 3 son independientes entre sí; 4 usa la navegación del 3; 5 va antes de 6; 7 es el último.

La migración del sub-paso 5 no se crea desde el código: se cambia la entidad en `src/datos/esquema.ts` y el dueño genera y corre la migración con `npm run db:generar`. Debe agregar una columna `motivo` de texto, opcional, a `transicion_de_estado`.
