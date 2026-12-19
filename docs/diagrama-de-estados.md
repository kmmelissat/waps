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
