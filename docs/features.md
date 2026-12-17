# Demo: qué hace y en qué punto está

Una app web para que un comercio de celulares y accesorios controle su mercadería y sus pedidos. Está pensada para usarse en computadora y en celular. Hoy solo se ha probado en tamaño celular; la versión para computadora todavía no está hecha ni probada. Es un **Demo**: todos los productos, clientes, pedidos y costos son inventados, y no se cobra nada real.

Revisado contra el código el 16/12/2026.

## Ya funciona con pantalla

**Entrar con correo y clave**
- Cada persona entra con su propio usuario y puede cerrar sesión.
- Problema que resuelve: que no cualquiera vea el inventario del negocio.

**Ver cuánto hay en cada sucursal**
- Una lista muestra cada producto, en qué sucursal está, cuántas unidades están disponibles y cuántas están apartadas.
- El dueño ve todas las sucursales. Cada sucursal ve solo la suya.
- Problema que resuelve: saber qué hay antes de prometerle algo a un cliente.

## Funciona por dentro, todavía sin pantalla

Estas funciones están construidas y probadas, pero hoy no hay un botón ni una pantalla para usarlas.

**Pedidos**
- Crear un pedido y apartar al instante lo que pide. Si no alcanza, el pedido se rechaza.
- Ver la lista de pedidos y el detalle de cada uno, con su historial.
- Cambiar un pedido de etapa: reservado, pagado, preparado, entregado o cancelado. Solo se permiten los pasos lógicos; por ejemplo, no se puede entregar algo sin pagar.
- Problema que resuelve: que dos clientes no compren lo mismo y que cada pedido tenga un recorrido claro.

**Mercadería apartada que se libera sola**
- Al cancelar un pedido, lo apartado queda libre otra vez.
- Un pedido sin pagar se cancela solo a las 48 horas (el plazo se puede cambiar) y su mercadería vuelve al inventario.
- Al entregar, lo apartado se descuenta del inventario.
- Problema que resuelve: que la mercadería no quede bloqueada por pedidos abandonados.
- Importante: por ahora el vencimiento se revisa cuando alguien consulta o trabaja con pedidos. Falta una tarea que lo haga sin que nadie entre.

**Entradas, salidas y traslados de inventario**
- Recibir mercadería, dar salida y trasladarla entre sucursales.
- Los equipos se manejan uno por uno, con su IMEI o número de serie. El sistema comprueba que el IMEI sea válido y no deja vender el mismo equipo dos veces.
- Problema que resuelve: saber siempre dónde está cada equipo y evitar errores al escribir identificadores.

**Costo de la mercadería**
- Calcula el costo promedio cuando se compra el mismo producto a precios distintos.
- Problema que resuelve: conocer cuánto cuesta realmente lo que se vende.

**Revisión de que las cuentas cuadran**
- Compara las existencias con todos los movimientos registrados y avisa si algo no coincide.
- Problema que resuelve: detectar pérdidas o errores de registro.

**Permisos por rol**
- El dueño puede operar en todas las sucursales. Cada sucursal solo en la suya, y solo puede cancelar pedidos que aún no se pagaron.
- Problema que resuelve: que cada persona haga solo lo que le corresponde.

**Entregas**
- Ya están definidos los pasos de una entrega: pendiente, asignada, en camino, entregada, fallida o cancelada.
- Aún no hay forma de usarlos; solo existe el recorrido permitido.

**Adaptable a otro comercio**
- El nombre, las sucursales y los tipos de producto viven en una configuración, no en el programa. Así se puede usar la misma app para otro negocio.
- La marca y los colores de Waps se aplicarán solo en este Demo, cuando haya más pantallas.

## Próximamente

- **Pantallas internas**: inventario por sucursal con formularios de entrada, salida y traslado; lista y detalle de pedidos con botones para avanzarlos; formulario de pedido nuevo. Se hará primero para celular.
- **Pantallas para computadora**: adaptar y probar todas las pantallas en tamaño de computadora.
- **Marca del comercio en pantalla**: nombre, colores y tipografía, con el aviso "Demo" siempre visible.
- **Tienda para clientes**: catálogo y compra sencilla sin crear cuenta, con seguimiento del pedido y un botón para escribir por WhatsApp.
- **Demo guiado**: recorrido automático con capturas de pantalla para mostrarlo.
- **Carga inicial desde Excel**: subir el inventario existente, con revisión de errores.
- **Avisos de faltantes y simulaciones**: detectar qué productos se van a acabar.
- **Asistente con inteligencia artificial**: propondría compras y acciones; solo el dueño aprueba, con un gasto diario limitado. Hoy es solo un diseño.
- **Entregas con repartidor**: asignar y seguir cada entrega.

## Lo que no incluye

- Pagos en línea ni cuotas.
- Facturación electrónica.
- Conexión automática con WhatsApp.
- Recibir equipos usados como parte de pago.
- App para instalar desde una tienda de aplicaciones.
