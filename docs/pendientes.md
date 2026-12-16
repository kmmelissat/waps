# Pendientes

## Etapa 2: inventario y pedidos
- Liberar o consumir reservas al cambiar el estado de un pedido. Hoy `cambiarEstadoDePedido` solo cambia el estado: cancelar un pedido deja la reserva activa y entregarlo no da salida al inventario. Decidir en qué transición se llama a `liberarReserva` y a `consumirReserva`, y hacerlo en la misma transacción que el cambio de estado, con una prueba.
- Tipos de dominio en `src/datos/`. Las funciones de inventario y pedidos reciben `number` y `string`; deben recibir `Cantidad`, `Centavos` y estados tipados (hoy solo los protegen las restricciones CHECK de la base, que fallan con una excepción y no con un `Rechazo`).

## Antes de producción
- Límite de intentos de acceso en el inicio de sesión (`src/servidor/auth.ts`).
- `trustHost: true` en `src/servidor/auth.ts` acepta cualquier cabecera Host. Fijar el host permitido con la URL pública de la app.
- Tiempo de respuesta cuando el usuario no existe: hoy no se llama a `bcrypt.compare`, así que responde más rápido que con un usuario existente y se pueden adivinar correos. Comparar contra un hash falso en ese caso.
