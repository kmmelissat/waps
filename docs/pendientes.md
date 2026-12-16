# Pendientes

## Etapa 2: inventario y pedidos
- Los ids (`productoId`, `sucursalId`, `pedidoId`) siguen siendo `string`; un id de producto puede pasarse donde va uno de sucursal. Decidir si se tipan con marcas como `Cantidad`.
- Nada impide forjar un valor refinado con `as CantidadPositiva` fuera de `src/dominio/dinero.ts`. Valorar una regla de lint que lo prohíba.

## Decisiones tomadas
- Los estados de pedido y entrega son `string` configurables por comercio y no se fijan como tipos literales. Un estado desconocido devuelve `Rechazo("transicion_no_permitida")` desde `src/datos/pedidos/cambiar-estado.ts`, con prueba. Los estados de unidad y reserva, que no son configurables, sí están tipados (`EstadoDeUnidad`, `EstadoDeReserva`). Decidido por el dueño.

## Antes de producción
- Límite de intentos de acceso en el inicio de sesión (`src/servidor/auth.ts`).
- `trustHost: true` en `src/servidor/auth.ts` acepta cualquier cabecera Host. Fijar el host permitido con la URL pública de la app.
- Tiempo de respuesta cuando el usuario no existe: hoy no se llama a `bcrypt.compare`, así que responde más rápido que con un usuario existente y se pueden adivinar correos. Comparar contra un hash falso en ese caso.
