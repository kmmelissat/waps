# Demo: qué hace y en qué punto está

Una app web para que un comercio de celulares y accesorios controle su mercadería, sus pedidos y sus entregas, y para que sus clientes compren en una tienda en línea. Se usa en computadora y en celular. Es un **Demo**: todos los productos, clientes, pedidos y costos son inventados, y no se cobra nada real.

Revisado contra el código el 21/12/2026.

## Ya funciona con pantalla

**Entrar con correo y clave**
- Cada persona entra con su propio usuario y puede cerrar sesión.
- Hay tres tipos de usuario: dueño, sucursal y repartidor. Cada uno ve y hace solo lo suyo.
- Si alguien falla la clave muchas veces seguidas, se le pide esperar unos minutos. Los intentos correctos no cuentan.
- Problema que resuelve: que no cualquiera vea el negocio.

**Resumen**
- Pantalla de inicio con lo que conviene atender hoy, los pedidos más recientes, lo que está por agotarse y las unidades disponibles en cada sucursal.
- Problema que resuelve: saber en un vistazo qué hacer antes de cerrar el día.

**Inventario**
- Lista de cada producto, en qué sucursal está, cuántas unidades hay disponibles y cuántas están apartadas.
- El dueño ve todas las sucursales. Cada sucursal ve solo la suya.
- Problema que resuelve: saber qué hay antes de prometerle algo a un cliente.

**Carga inicial desde Excel**
- Se sube el inventario que el comercio ya tiene en una hoja de cálculo.
- La app ayuda a emparejar las columnas, muestra una vista previa de las primeras filas y revisa todo antes de guardar: marca los errores y se pueden descargar.
- Muestra un resumen por sucursal y producto, y permite buscar por IMEI, código (SKU) o nombre.
- Antes de guardar pide confirmación, y avisa si intentas salir mientras se guarda.
- Soporta archivos grandes (probado con 5 000 filas).
- Problema que resuelve: empezar a usar la app sin escribir el inventario a mano.

**Pedidos**
- Lista con búsqueda y filtro por sucursal, y detalle de cada pedido con su historial.
- Crear un pedido nuevo desde el panel: aparta al instante lo que pide; si no alcanza, se rechaza.
- Botones para avanzar el pedido: reservado, pagado, preparado, entregado o cancelado. Solo se permiten los pasos lógicos; por ejemplo, no se puede entregar algo sin pagar. Al cancelar se pide el motivo.
- La sucursal solo puede cancelar pedidos que aún no se pagaron.
- Problema que resuelve: que dos clientes no compren lo mismo y que cada pedido tenga un recorrido claro.

**Mercadería apartada que se libera sola**
- Al cancelar un pedido, lo apartado queda libre otra vez.
- Un pedido sin pagar se cancela solo a las 48 horas (el plazo se puede cambiar) y su mercadería vuelve al inventario.
- Al entregar, lo apartado se descuenta del inventario.
- Esto ocurre también sin que nadie entre a la app: una tarea programada lo revisa, y solo la puede lanzar quien tenga la clave de la tarea.
- Problema que resuelve: que la mercadería no quede bloqueada por pedidos abandonados.

**Tienda para clientes**
- Catálogo con categorías, ficha de cada producto y carrito, sin crear cuenta.
- El cliente elige sucursal, compra y paga con un pago de prueba (no se cobra nada).
- Puede seguir su pedido con su código, cancelarlo mientras no esté pagado, y escribir por WhatsApp al comercio.
- Muestra la marca del comercio y el aviso "Demo" siempre visible.
- Problema que resuelve: vender sin depender de que el cliente llame o escriba.

**Entregas**
- Pantalla para dar de alta una entrega de un pedido, con su dirección, y asignarle repartidor.
- Pasos de la entrega: pendiente, asignada, en camino, entregada, fallida o cancelada. Solo se permiten los pasos lógicos.
- El repartidor entra y ve solo sus entregas.
- Cada entrega tiene un enlace de seguimiento que el cliente abre sin cuenta.
- Problema que resuelve: saber quién lleva cada pedido y en qué punto va.

**Quiebres (productos por agotarse)**
- Para cada producto calcula cuántos días le alcanza según lo que se vendió en las últimas 4 semanas, cuándo conviene reponer y cuántas unidades pedir.
- Estados: quebrado, reponer ya, por reponer, bien, o sin historial suficiente (en ese caso no inventa un número).
- Se puede filtrar por estado y por sucursal; lo más urgente sale primero.
- **Simulación con el pasado**: prueba la regla sobre 30, 90 o 180 días de historial y cuenta cuántas veces acertó, cuántas dio falsa alarma y cuántos quiebres no detectó.
- Problema que resuelve: enterarse de que algo se acaba antes de quedarse sin él.

**Demo guiado**
- Un comando levanta la app con datos de prueba y recorre las pantallas sacando capturas para mostrarlas.

**App instalable en el celular**
- Se puede instalar en la pantalla de inicio, con el nombre, colores e ícono del comercio.

## Funciona por dentro, todavía sin pantalla

**Entradas, salidas y traslados de inventario**
- Recibir mercadería, dar salida y trasladarla entre sucursales.
- Los equipos se manejan uno por uno, con su IMEI o número de serie. El sistema comprueba que el IMEI sea válido y no deja vender el mismo equipo dos veces.
- Todavía no hay formularios para hacerlo a mano: se hace con la carga desde Excel, con los pedidos y con la entrega.
- Problema que resuelve: saber siempre dónde está cada equipo y evitar errores al escribir identificadores.

**Costo de la mercadería**
- Calcula el costo promedio cuando se compra el mismo producto a precios distintos.
- Problema que resuelve: conocer cuánto cuesta realmente lo que se vende.

**Revisión de que las cuentas cuadran**
- Compara las existencias con todos los movimientos registrados y avisa si algo no coincide.
- Problema que resuelve: detectar pérdidas o errores de registro.

**Cerebro del asistente (solo el cálculo)**
- Ya existe la parte que, a partir de quiebres, sobrantes, pedidos atrasados y cuentas que no cuadran, arma propuestas de compra, de traslado entre sucursales o de aviso, con una explicación en palabras simples. Si faltan datos, avisa en vez de inventar.
- También existe la conexión con el modelo de inteligencia artificial, con tope de pasos y de gasto, probada solo con un modelo falso (sin llamar a la API real).
- Nadie lo usa todavía desde la app.

**Adaptable a otro comercio**
- El nombre, las sucursales, los tipos de producto y la marca viven en una configuración, no en el programa. Así se puede usar la misma app para otro negocio.
- La marca y los colores de Waps se usan solo en este Demo.

## Próximamente

- **Asistente con inteligencia artificial en pantalla**: revisión diaria, lista de propuestas y botones para aprobar o rechazar. Solo el dueño aprueba, con un gasto diario limitado. Aprobar dos veces ejecuta una sola vez. Falta guardar las propuestas en la base de datos.
- **Formularios de inventario**: entrada, salida y traslado a mano desde la pantalla de inventario.
- **Quiebres por sucursal**: reglas de reposición propias de cada sucursal y pantalla para editarlas.

## Lo que no incluye

- Pagos en línea ni cuotas.
- Facturación electrónica.
- Conexión automática con WhatsApp (solo un botón que abre la conversación).
- Recibir equipos usados como parte de pago.
- App para instalar desde una tienda de aplicaciones (sí se puede instalar desde el navegador).
