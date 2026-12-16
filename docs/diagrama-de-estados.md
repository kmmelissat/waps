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
