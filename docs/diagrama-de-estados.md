# Diagramas de estados

Generado con `npm run diagramas` desde `src/config/estados.ts`. Ningún cambio de estado fuera de estos diagramas es posible.

## Pedidos

```mermaid
stateDiagram-v2
  [*] --> reservado
  reservado --> pagado
  reservado --> cancelado
  pagado --> preparado
  pagado --> cancelado
  preparado --> entregado
  preparado --> cancelado
  entregado --> [*]
  cancelado --> [*]
```

Reservas: se crean con el pedido.
- Al pasar a `cancelado`: libera las reservas del pedido, en la misma transacción.
- Al pasar a `entregado`: consume las reservas y da salida al inventario, en la misma transacción.
- Un pedido en `reservado` que pasa el plazo de pago (`reservas.horasParaPagar`, 48 h por defecto) pasa a `cancelado` y libera su stock.

## Entregas

```mermaid
stateDiagram-v2
  [*] --> pendiente
  pendiente --> asignada
  pendiente --> cancelada
  asignada --> en_camino
  asignada --> pendiente
  asignada --> cancelada
  en_camino --> entregada
  en_camino --> fallida
  fallida --> asignada
  fallida --> cancelada
  entregada --> [*]
  cancelada --> [*]
```

## Cargas iniciales desde Excel

```mermaid
stateDiagram-v2
  [*] --> borrador
  borrador --> aplicada
  borrador --> descartada
  aplicada --> [*]
  descartada --> [*]
```

Una carga `borrador` se revisa y se confirma una sola vez: confirmar la pasa a `aplicada` en la misma transacción que guarda el inventario.

## Propuestas del agente

```mermaid
stateDiagram-v2
  [*] --> propuesta
  propuesta --> aprobada
  propuesta --> rechazada
  propuesta --> vencida
  aprobada --> ejecutada
  aprobada --> fallida
  ejecutada --> [*]
  rechazada --> [*]
  vencida --> [*]
  fallida --> [*]
```

Solo el dueño aprueba o rechaza. Aprobar y ejecutar ocurren en la misma transacción desde los datos guardados; si la ejecución se rechaza (por ejemplo `sin_stock`), la propuesta pasa a `fallida` con el motivo y no queda nada a medias. Una propuesta sin decidir vence a las 48 horas.

## Órdenes de compra

```mermaid
stateDiagram-v2
  [*] --> pedida
  pedida --> recibida
  pedida --> cancelada
  recibida --> [*]
  cancelada --> [*]
```

Aprobar una compra solo crea el registro `pedida`; la compra al proveedor se hace fuera de la app. Recibirla registra la entrada de inventario en la misma transacción.
