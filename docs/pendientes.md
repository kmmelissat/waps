# Pendientes

## Etapa 2: inventario y pedidos
- Los ids (`productoId`, `sucursalId`, `pedidoId`) siguen siendo `string`; un id de producto puede pasarse donde va uno de sucursal. Decidir si se tipan con marcas como `Cantidad`.
- El vencimiento corre dentro de `crearPedido`, `listarPedidos`, `obtenerPedido` y `consultarExistencias`, no dentro de `reservarPorCantidad` ni `reservarUnidad`. Hoy solo `crearPedido` las llama desde la app; si otra función las usa, debe vencer primero.
- Nada impide forjar un valor refinado con `as CantidadPositiva` fuera de `src/dominio/dinero.ts`. Valorar una regla de lint que lo prohíba.

## Tienda pública
- El límite de intentos de las acciones públicas (`src/servidor/limites.ts`) vive en la memoria de un solo proceso y toma la IP de `x-forwarded-for` o `x-real-ip`. Sirve para el demo. En producción hace falta un almacén compartido (por ejemplo la base de datos o Redis) y un proxy de confianza que ponga esa cabecera, porque un cliente puede inventarla si llega directo a la app. Sin eso cada instancia cuenta aparte y se puede esquivar el límite.
- El token de seguimiento viaja en la URL (`/tienda/pedido/[codigo]?t=…`). La página pide `referrer: no-referrer` y `noindex`, pero el enlace puede quedar en el historial del navegador o en un mensaje reenviado. Antes de publicar, valorar caducarlo al entregar o cancelar el pedido.
- "Mi pedido" entrega el enlace a quien conozca el código y el teléfono del pedido; el límite de 10 búsquedas cada 10 minutos es el único freno, y vive en memoria (ver el primer punto). El enlace se guarda además en `localStorage` del navegador, visible para quien use ese dispositivo. Los pedidos creados antes de que `crearPedido` generara siempre un token (con `token_de_seguimiento` vacío) no se pueden buscar.
- El pago de prueba se activa por configuración (`pagos.simulados`); la configuración neutra lo trae apagado. Antes de publicar, comprobar que la configuración real no lo active y que `pagarPedidoDeLaTienda` siga rechazando con `pago_no_disponible`.
- La entrega local guarda dirección y referencia en `entrega.direccion` como un solo texto ("dirección. Referencia: …") y toma la primera sucursal por nombre que tenga todo. Cuando se construya la etapa de entregas, separar los campos y decidir quién despacha.

## Carga desde Excel
- Vista previa de las primeras 5 filas de cada hoja, al lado de las columnas a 1280 px (`docs/diseno-carga-excel.md`, paso 2). La dueña la dejó para después el 19/12/2026. Pide que `leerArchivoDeCarga` devuelva esas filas.
- Revisión: falta el resumen por sucursal y producto (equipos y unidades por sucursal, valor al costo) y la búsqueda por IMEI, SKU o nombre; el servidor no calcula ninguno de los dos.

## Carga desde Excel
- Los borradores sobrantes (cada vez que se vuelve a las columnas y se continúa se crea otro) se dejan convivir: decisión de la dueña del 20/12/2026, igual que en las pruebas de `pruebas/datos/carga-inicial.test.ts`. Si la base crece, limpiar borradores viejos con una tarea aparte.
- Pruebas de pantalla sin cubrir del paso 7: el mensaje «Esta carga ya se aplicó» (doble clic sobre la misma carga) y descargar errores de una carga ya aplicada.
- El aviso al salir mientras se guarda (`beforeunload`) está puesto pero no tiene prueba.

## Herramientas
- `npm run check` puede fallar en "Tipos" con `Type 'Route' does not satisfy the constraint '"/"'` cuando se agrega un `layout.tsx` nuevo y `.next/types` (del último build) quedó viejo frente a `.next/dev/types`: Next declara `LayoutProps` global dos veces. Arreglado el 18/12/2026 con aprobación de la dueña: `npm run typecheck` corre `next typegen` antes de `tsc`, así que `check` regenera los tipos de rutas cada vez.

## Decisiones tomadas
- Los estados de pedido y entrega son `string` configurables por comercio y no se fijan como tipos literales. Un estado desconocido devuelve `Rechazo("transicion_no_permitida")` desde `src/datos/pedidos/cambiar-estado.ts`, con prueba. Los estados de unidad y reserva, que no son configurables, sí están tipados (`EstadoDeUnidad`, `EstadoDeReserva`). Decidido por el dueño.

## Antes de producción
- Tarea programada que venza las reservas sin pagar (`vencerPedidosSegunPlazoDelComercio`, por ejemplo cada 15 minutos). Hoy solo corre cuando alguien consulta existencias, lista o abre pedidos o crea un pedido. Sin tráfico, un pedido vencido sigue en `reservado` con su stock apartado en la base hasta la próxima consulta, y nadie avisa al cliente ni a la tienda. La tarea debe registrar cuántos pedidos venció y tener un límite de duración.
- Límite de intentos de acceso en el inicio de sesión (`src/servidor/auth.ts`).
- `trustHost: true` en `src/servidor/auth.ts` acepta cualquier cabecera Host. Fijar el host permitido con la URL pública de la app.
- Tiempo de respuesta cuando el usuario no existe: hoy no se llama a `bcrypt.compare`, así que responde más rápido que con un usuario existente y se pueden adivinar correos. Comparar contra un hash falso en ese caso.
