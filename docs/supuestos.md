# Supuestos del demo (sin confirmar)

No se pudo consultar a la tienda. Todo lo de este archivo es un supuesto **sin confirmar**. Cuando haya respuesta, se cambia el valor en la configuración, no en el código, y se actualiza la columna de estado.

Regla común: cada supuesto vive en la configuración del comercio (`src/config/`). Ninguno se escribe en el código ni en las pantallas.

| # | Supuesto | Valor | Estado | Dónde se configura |
|---|---|---|---|---|
| 1 | Marca | Verde `#5CBA90` como color principal; azul `#1C68FC` de acento | Sin confirmar | Configuración del comercio (marca). Hoy el esquema no tiene campo de marca: se agrega en la etapa que traiga pantallas |
| 2 | Sucursales | Cinco, según el sitio actual | Sin confirmar | `sucursales` en `src/config/tienda-celulares.ts` (hoy tiene dos de ejemplo) |
| 3 | Cuotas | Hasta 24 con tarjeta; montos de ejemplo | Sin confirmar | Configuración del comercio (cuotas). Hoy el esquema no tiene campo de cuotas |
| 4 | Entrega | Recogida en sucursal y entrega local; sin pedidos desde EE. UU. | Sin confirmar | Configuración del comercio (modalidades de entrega). Hoy el esquema no tiene campo de modalidades |
| 5 | Inventario | Inventado | Inventado, no es un supuesto sobre la tienda | Semilla del demo |

## 1. Marca verde
- Verde del logo `#5CBA90` y azul de acento `#1C68FC`, de `docs/referencia-marca-waps.md`.
- El prototipo de otra propuesta usa morado; se descarta hasta que la tienda diga lo contrario.
- Tipografía: sans geométrica parecida a Montserrat, sin confirmar.
- El logo lo entrega el dueño; mientras tanto se usa un texto "waps" sin imagen.
- Se mantiene la segunda configuración ficticia, con otra paleta, para probar que la app es genérica.

## 2. Cinco sucursales
- Según https://waps.sv/ (revisado el 16/12/2026):
  - Las Cascadas, en Antiguo Cuscatlán (sede).
  - Las Ramblas, en Santa Tecla.
  - Las Ramblas, en Santa Ana.
  - San Miguel.
  - Ahuachapán (kiosco dentro de Prestaditos).
- Siguen sin confirmar con la tienda.
- Una versión indexada del sitio decía cuatro. Si son cuatro, se quita una de la lista.
- Los datos de ejemplo que tenía Soyapango pasan a Ahuachapán.
- Horarios: los de la referencia de marca, sin confirmar.

## 3. Hasta 24 cuotas
- Máximo 24 cuotas con tarjeta, según el sitio actual. El prototipo decía 12.
- Los montos son de ejemplo; no son reglas de la tienda.
  - Ejemplo: iPhone 15 de 128 GB a $729 con tarjeta.
  - 12 cuotas: $60.75. 24 cuotas: $30.38.
  - Sin intereses, solo para el demo.
- Una sola función calcula la cuota y la usan todas las pantallas, con una prueba de que coinciden.
- CrediWaps (cuotas sin tarjeta) queda fuera: no se conocen sus condiciones.
- Precio de oferta en efectivo o transferencia y precio normal con tarjeta: sin confirmar.
- Si el precio incluye IVA y envío: se supone que sí, sin confirmar.

## 4. Recogida y entrega local, sin pedidos desde EE. UU.
- Dos modalidades: recoger en una sucursal o entrega local con repartidor propio.
- Todo lo que se vende está en el inventario de alguna sucursal; no hay pedidos por encargo.
- Los plazos y los costos de envío son de ejemplo.
- Entrega en todo el país: no se supone; solo el área cercana a cada sucursal.
- Plazo para pagar una reserva: 48 horas, ya configurado en `reservas.horasParaPagar`.

## 5. Inventario inventado
- Equipos nuevos y Like New con IMEI inventado y válido, y accesorios por cantidad.
- Clientes, pedidos, costos y precios inventados.
- Los equipos Like New llevan batería y garantía inventadas.
- El detalle de productos y escenarios está en la respuesta del demo, pendiente de pasar a la semilla.

## Qué hacer cuando la tienda responda
1. Cambiar el valor en la configuración.
2. Marcar el supuesto como confirmado o corregido en la tabla de arriba, con la fecha.
3. Revisar que las pruebas y `npm run check` sigan pasando.
