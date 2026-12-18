# Diseño de producto del panel

Estado: propuesta para elegir. No toca código. Las maquetas están en `docs/propuestas/` (`concepto-a-cola.html`, `concepto-b-mapa.html`).

Nada de lo de abajo viene de entrevistas con la tienda: son supuestos de diseño sobre cómo trabaja una comercializadora de tecnología con cinco sucursales (`docs/supuestos.md`). Todo se confirma con la dueña antes de construir.

## 1. Quién usa el panel y qué le duele

### La dueña
- **Dónde y cuándo:** en el celular entre las 7:30 y las 8:30, antes de que abran las sucursales; en la computadora de la oficina de Las Cascadas durante el día.
- **Qué decide cada mañana:**
  1. Qué reservas sin pagar se vencen hoy y a quién hay que escribirle para salvarlas.
  2. Qué pedidos pagados siguen sin prepararse, y en qué sucursal.
  3. Qué pedidos listos esperan al cliente desde hace días.
  4. Qué sucursal tiene sobrando lo que otra no tiene (para pedir un traslado) y qué ya no tiene en ninguna.
- **Qué le duele:**
  - Un cliente pregunta por un iPhone 15 en Santa Tecla, no hay, y en Las Cascadas hay siete.
  - Se entera de que una reserva se venció cuando ya se venció y el equipo estuvo apartado dos días sin venderse.
  - Un pedido pagado queda tres días sin que nadie lo prepare y nadie es responsable.

### La encargada o el encargado de sucursal
- **Dónde y cuándo:** celular o la computadora del mostrador, al abrir (9 a 10) y entre ventas. Ve solo su sucursal.
- **Qué decide cada mañana:**
  1. Qué pedidos preparar primero (los más viejos).
  2. A quién avisar que su pedido ya está listo, y qué entregas están pendientes.
  3. Qué reservas de su sucursal liberar o cobrar antes de que venzan.
  4. Qué se le acabó en estante mientras otra sucursal lo tiene.
- **Qué le duele:** no saber qué es urgente; abrir la lista de pedidos y tener que revisar uno por uno; clientes sin teléfono en el pedido.

## 2. Qué pregunta responde cada pantalla

Regla: **todo número lleva a una acción; si no, se quita.** Cada número es un enlace a la lista ya filtrada, y cada fila de esa lista tiene su botón.

| Pantalla | Pregunta que responde en 5 segundos | Acción que sigue |
|---|---|---|
| **Hoy** | ¿Qué tengo que resolver antes de que abran las sucursales? | Resolver cada ítem sin salir de la pantalla: cobrar, preparar, entregar, escribir al cliente |
| **Pedidos** | ¿Cuál es el siguiente pedido que debo mover y en qué punto está cada uno? | Avanzar el estado, abrir el detalle, escribir al cliente |
| **Inventario** | ¿Tengo este producto, dónde, y dónde falta lo que sobra en otra parte? | Ver unidades (IMEI); pedir traslado (etapa posterior) |

### Señales que el diseño necesita (todas en configuración, ninguna en el código)

| Señal | Regla de ejemplo | Dónde se calcula |
|---|---|---|
| Reserva por vencer | Pedido `reservado` con menos de 6 h para vencer | Dominio, a partir de `reservas.horasParaPagar` |
| Pagado sin preparar | Pedido `pagado` con más de 24 h desde el pago | Dominio, a partir del historial del pedido |
| Listo sin entregar | Pedido `preparado` con más de 48 h | Dominio |
| Descuadre | Una sucursal con 0 disponibles y otra con 5 o más del mismo producto | Dominio, sobre `consultarExistencias` |
| Agotado total | 0 disponibles en las cinco sucursales | Dominio |

Los umbrales (6 h, 24 h sin preparar, 24 h sin entregar, 5 unidades sobrantes) son de ejemplo y van en la configuración del comercio. "Stock bajo" y "días que alcanza" dependen de la etapa 3 (quiebres) y no aparecen en las maquetas.

### Números que se quitan
- Ventas del mes, total de pedidos, valor del inventario, cantidad de productos: ninguno cambia lo que la dueña hace esta mañana.
- "Entregados hoy": es una buena noticia pero no pide nada. Queda como texto gris en la pantalla de Pedidos, nunca como número destacado.
- Total de unidades en la sucursal: el número que importa es cuántos productos están en 0 o descuadrados.

### Qué acciones existen hoy y cuáles no
| Acción | Estado |
|---|---|
| Marcar pagado, preparar, entregar, cancelar | Existe (`cambiarEstadoDelPedido`) |
| Escribir al cliente por WhatsApp | Solo un enlace `wa.me` con el teléfono del pedido; sin integración |
| Ver unidades (IMEI) de un equipo | Existe |
| Pedir traslado entre sucursales | Etapa posterior; en las maquetas aparece como "Traslado · pronto" |
| Propuestas del agente | Etapa 4; no aparece en las maquetas |

## 3. Contenido realista

Fecha de las maquetas: jueves 17/12/2026, 8:30. Precios en USD con IVA, inventados. Las existencias por sucursal ya descuentan lo reservado; "Reserv." suma las unidades en pedidos reservados, pagados y preparados.

Casos feos adrede: nombre de producto de 58 caracteres, cliente de 42 caracteres, dos clientes casi homónimos, clientes sin teléfono, un nombre incompleto ("J. Pérez"), un producto agotado en todas las sucursales, un pedido de 4 líneas con 4 unidades por línea, y un total de $2,244.00.

### 3.1 Treinta productos

| # | SKU | Producto | Categoría | Rastreo | Precio | Cascadas | Tecla | Ana | Miguel | Ahuach. | Reserv. |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | IP15-128 | iPhone 15 128 GB Negro | Celulares | IMEI | $729.00 | 7 | 0 | 1 | 2 | 0 | 2 |
| 2 | IP15-256 | iPhone 15 256 GB Azul | Celulares | IMEI | $829.00 | 4 | 3 | 0 | 0 | 0 | 1 |
| 3 | IP15P-256 | iPhone 15 Pro 256 GB Titanio natural | Celulares | IMEI | $1,049.00 | 3 | 1 | 2 | 0 | 0 | 2 |
| 4 | IP14-128LN | iPhone 14 128 GB Like New (batería 92 %) | Celulares | IMEI | $549.00 | 2 | 2 | 3 | 1 | 0 | 1 |
| 5 | IP13-128LN | iPhone 13 128 GB Like New (batería 89 %) | Celulares | IMEI | $449.00 | 3 | 0 | 2 | 4 | 1 | 1 |
| 6 | IP12-64LN | iPhone 12 64 GB Like New (batería 86 %) | Celulares | IMEI | $329.00 | 1 | 1 | 0 | 2 | 0 | 0 |
| 7 | SGA55-128 | Samsung Galaxy A55 128 GB | Celulares | IMEI | $379.00 | 2 | 5 | 0 | 6 | 1 | 1 |
| 8 | SGS24-256 | Samsung Galaxy S24 256 GB | Celulares | IMEI | $799.00 | 2 | 1 | 1 | 0 | 0 | 1 |
| 9 | XRN13-128 | Xiaomi Redmi Note 13 128 GB | Celulares | IMEI | $229.00 | 6 | 4 | 3 | 5 | 2 | 7 |
| 10 | MOTOG84-256 | Motorola Moto G84 256 GB | Celulares | IMEI | $249.00 | 3 | 2 | 0 | 1 | 2 | 0 |
| 11 | MBA-M2-256 | MacBook Air 13" M2 256 GB | MacBook | Serie | $999.00 | 2 | 1 | 1 | 0 | 0 | 1 |
| 12 | MBP-M3-512 | MacBook Pro 14" M3 512 GB | MacBook | Serie | $1,799.00 | 1 | 0 | 0 | 0 | 0 | 0 |
| 13 | IPAD10-64 | iPad 10.ª gen. 64 GB | iPad | Serie | $349.00 | 3 | 2 | 2 | 1 | 0 | 1 |
| 14 | IPADA-M2-128 | iPad Air M2 128 GB | iPad | Serie | $599.00 | 2 | 0 | 1 | 1 | 0 | 1 |
| 15 | AW9-41 | Apple Watch Series 9 41 mm | Apple Watch | Serie | $399.00 | 3 | 1 | 2 | 0 | 0 | 2 |
| 16 | AWSE-40 | Apple Watch SE 40 mm | Apple Watch | Serie | $249.00 | 4 | 2 | 0 | 2 | 1 | 0 |
| 17 | PS5-DISC | PlayStation 5 con lector | Consolas | Serie | $499.00 | 0 | 0 | 0 | 0 | 0 | 0 |
| 18 | NSW-OLED | Nintendo Switch OLED | Consolas | Serie | $349.00 | 2 | 1 | 0 | 3 | 0 | 1 |
| 19 | DJI-MINI3 | DJI Mini 3 Fly More Combo | DJI | Serie | $759.00 | 1 | 1 | 0 | 0 | 0 | 1 |
| 20 | DJI-OSMO-M6 | DJI Osmo Mobile 6 | DJI | Serie | $139.00 | 3 | 0 | 2 | 1 | 0 | 0 |
| 21 | JBL-FLIP6 | JBL Flip 6 | JBL y audio | Cantidad | $99.00 | 8 | 5 | 6 | 4 | 2 | 1 |
| 22 | JBL-GO3 | JBL Go 3 | JBL y audio | Cantidad | $39.00 | 12 | 9 | 7 | 10 | 4 | 4 |
| 23 | JBL-T510 | JBL Tune 510BT | JBL y audio | Cantidad | $35.00 | 6 | 3 | 0 | 5 | 2 | 1 |
| 24 | APP-PODS3 | AirPods 3.ª gen. | JBL y audio | Cantidad | $149.00 | 5 | 3 | 4 | 2 | 0 | 1 |
| 25 | CAR-20W | Cargador USB-C 20 W | Accesorios | Cantidad | $19.00 | 40 | 3 | 25 | 0 | 12 | 8 |
| 26 | CAB-USBC-1M | Cable USB-C a USB-C 1 m | Accesorios | Cantidad | $12.50 | 32 | 18 | 22 | 15 | 9 | 6 |
| 27 | CAB-LIGHT-1M | Cable Lightning 1 m | Accesorios | Cantidad | $14.00 | 28 | 0 | 19 | 16 | 7 | 2 |
| 28 | FUN-MAGS-15PM-AZ | Funda MagSafe de silicón iPhone 15 Pro Max Azul Medianoche | Accesorios | Cantidad | $45.00 | 0 | 0 | 0 | 0 | 0 | 0 |
| 29 | MICA-IP15 | Mica de vidrio templado iPhone 15 | Accesorios | Cantidad | $9.99 | 60 | 0 | 18 | 22 | 0 | 3 |
| 30 | PB-10K | Batería externa 10 000 mAh | Accesorios | Cantidad | $24.00 | 14 | 8 | 0 | 9 | 3 | 1 |

### 3.2 Treinta clientes

| # | Cliente | Teléfono | Zona |
|---|---|---|---|
| 1 | Ana López Reyes | 7000-0101 | Antiguo Cuscatlán |
| 2 | Carlos Martínez | 7000-0102 | Santa Tecla |
| 3 | Carlos Martínez Aguilar | 7000-0103 | San Salvador |
| 4 | María de los Ángeles Hernández de Villalta | 7000-0104 | Santa Ana |
| 5 | José Rivas | 7000-0105 | San Miguel |
| 6 | Wendy Calderón | 7000-0106 | Ahuachapán |
| 7 | Luis Ernesto Peñate | 7000-0107 | Santa Ana |
| 8 | Karla Menjívar | — | Santa Tecla |
| 9 | Roberto Quintanilla | 7000-0109 | Soyapango |
| 10 | Gabriela Ayala | 7000-0110 | Antiguo Cuscatlán |
| 11 | Mauricio Flores | 7000-0111 | San Miguel |
| 12 | Daniela Escobar | 7000-0112 | Santa Ana |
| 13 | Óscar Alfaro | 7000-0113 | La Libertad |
| 14 | Patricia Núñez | 7000-0114 | Santa Tecla |
| 15 | Fernando Cruz | 7000-0115 | Ahuachapán |
| 16 | Rosa Elvira Chávez | 7000-0116 | San Miguel |
| 17 | Jorge Alberto Mejía | 7000-0117 | Santa Ana |
| 18 | Sofía Barrientos | 7000-0118 | Antiguo Cuscatlán |
| 19 | Ángel Muñoz | 7000-0119 | San Salvador |
| 20 | Lourdes Portillo | 7000-0120 | Sonsonate |
| 21 | Hugo Alexander Rosales | 7000-0121 | Santa Tecla |
| 22 | Tatiana Guardado | 7000-0122 | San Miguel |
| 23 | Raúl Henríquez | — | Santa Ana |
| 24 | Elena Pineda | 7000-0124 | Antiguo Cuscatlán |
| 25 | Diego Armando Castaneda | 7000-0125 | Ahuachapán |
| 26 | Marlene Orellana | 7000-0126 | Santa Tecla |
| 27 | Kevin Sandoval | 7000-0127 | San Miguel |
| 28 | Cecilia Aparicio | 7000-0128 | Santa Ana |
| 29 | Distribuidora Los Pinos, S.A. de C.V. | 7000-0129 | Santa Tecla |
| 30 | J. Pérez | 7000-0130 | Antiguo Cuscatlán |

### 3.3 Cuarenta pedidos

Ocho por pagar, siete pagados, cinco preparados, catorce entregados, tres vencidos y tres cancelados. Los pedidos "Vencido" son cancelados por el sistema sin usuario (`docs/diseno-pantallas.md`).

| Código | Cliente | Sucursal | Estado | Creado | Último cambio | Líneas | Total |
|---|---|---|---|---|---|---|---:|
| PED-0140 | Kevin Sandoval | San Miguel | Pagado | hace 2 h | hace 1 h | 2× JBL-GO3, 2× CAB-LIGHT-1M | $106.00 |
| PED-0139 | Carlos Martínez | Santa Tecla | Reservado (vence en 46 h) | hace 2 h | hace 2 h | 1× CAR-20W, 1× CAB-USBC-1M | $31.50 |
| PED-0138 | Patricia Núñez | Santa Tecla | Pagado | hace 5 h | hace 3 h | 1× AW9-41 | $399.00 |
| PED-0137 | Carlos Martínez Aguilar | Las Cascadas | Preparado | hace 6 h | hace 2 h | 1× IP15P-256, 1× APP-PODS3 | $1,198.00 |
| PED-0136 | Daniela Escobar | Santa Ana | Reservado (vence en 40 h) | hace 8 h | hace 8 h | 1× SGA55-128 | $379.00 |
| PED-0135 | Óscar Alfaro | Las Cascadas | Pagado | hace 9 h | hace 6 h | 1× NSW-OLED, 1× JBL-T510 | $384.00 |
| PED-0134 | Diego Armando Castaneda | Ahuachapán | Preparado | hace 12 h | hace 4 h | 1× XRN13-128, 1× CAR-20W | $248.00 |
| PED-0133 | Elena Pineda | Las Cascadas | Reservado (vence en 31 h) | hace 17 h | hace 17 h | 1× IP15-256, 1× MICA-IP15, 1× CAR-20W | $857.99 |
| PED-0132 | Tatiana Guardado | San Miguel | Pagado | hace 20 h | hace 14 h | 1× SGS24-256, 1× MICA-IP15, 1× PB-10K | $832.99 |
| PED-0131 | Sofía Barrientos | Las Cascadas | Entregado | hace 26 h | hace 20 h | 1× IP12-64LN, 1× CAR-20W | $348.00 |
| PED-0130 | Rosa Elvira Chávez | San Miguel | Reservado (vence en 20 h) | hace 28 h | hace 28 h | 1× IP13-128LN, 1× MICA-IP15 | $458.99 |
| PED-0129 | José Rivas | San Miguel | Entregado | hace 30 h | hace 24 h | 1× XRN13-128 | $229.00 |
| PED-0128 | Cecilia Aparicio | Santa Ana | Preparado | hace 30 h | hace 10 h | 1× IP14-128LN | $549.00 |
| PED-0127 | Jorge Alberto Mejía | Santa Ana | Pagado | hace 30 h | hace 26 h | 1× IP15-128 | $729.00 |
| PED-0126 | Wendy Calderón | Ahuachapán | Reservado (vence en 9 h) | hace 39 h | hace 39 h | 2× XRN13-128 | $458.00 |
| PED-0125 | Gabriela Ayala | Las Cascadas | Pagado | hace 40 h | hace 30 h | 1× IPADA-M2-128, 1× JBL-FLIP6 | $698.00 |
| PED-0124 | Distribuidora Los Pinos, S.A. de C.V. | Santa Tecla | Reservado (vence en 5 h) | hace 43 h | hace 43 h | 4× XRN13-128, 4× CAR-20W, 4× CAB-USBC-1M, 2× JBL-GO3 | $1,120.00 |
| PED-0123 | Karla Menjívar | Santa Tecla | Reservado (vence en 3 h) | hace 45 h | hace 45 h | 1× IP15-128 | $729.00 |
| PED-0122 | Raúl Henríquez | Santa Ana | Reservado (vence en 1 h) | hace 47 h | hace 47 h | 1× IP15P-256, 1× AW9-41, 1× CAR-20W | $1,467.00 |
| PED-0121 | Luis Ernesto Peñate | Santa Ana | Entregado | hace 2 d | hace 44 h | 1× IP13-128LN, 1× MICA-IP15, 1× CAB-LIGHT-1M | $472.99 |
| PED-0120 | Hugo Alexander Rosales | Santa Tecla | Preparado | hace 2 d | hace 28 h | 1× IPAD10-64, 1× CAB-USBC-1M | $361.50 |
| PED-0119 | J. Pérez | Las Cascadas | Entregado | hace 2 d | hace 2 d | 2× JBL-FLIP6 | $198.00 |
| PED-0118 | Raúl Henríquez | Santa Ana | Vencido | hace 3 d | hace 12 h | 1× IP14-128LN | $549.00 |
| PED-0117 | Ana López Reyes | Las Cascadas | Pagado | hace 3 d | hace 2 d | 1× MBA-M2-256 | $999.00 |
| PED-0116 | María de los Ángeles Hernández de Villalta | Santa Ana | Entregado | hace 3 d | hace 3 d | 1× AWSE-40, 1× CAB-USBC-1M | $261.50 |
| PED-0115 | Karla Menjívar | Santa Tecla | Vencido | hace 3 d | hace 27 h | 1× AW9-41 | $399.00 |
| PED-0114 | Lourdes Portillo | Santa Tecla | Entregado | hace 4 d | hace 3 d | 1× MOTOG84-256, 1× PB-10K | $273.00 |
| PED-0113 | Kevin Sandoval | San Miguel | Vencido | hace 4 d | hace 2 d | 1× SGS24-256, 1× JBL-T510 | $834.00 |
| PED-0112 | Roberto Quintanilla | Las Cascadas | Preparado | hace 4 d | hace 3 d | 1× DJI-MINI3 | $759.00 |
| PED-0111 | Mauricio Flores | San Miguel | Entregado | hace 5 d | hace 4 d | 1× PS5-DISC | $499.00 |
| PED-0110 | Patricia Núñez | Santa Tecla | Cancelado (el cliente ya no lo quiere) | hace 5 d | hace 4 d | 1× IPAD10-64 | $349.00 |
| PED-0109 | Fernando Cruz | Ahuachapán | Entregado | hace 5 d | hace 5 d | 1× SGA55-128, 1× MICA-IP15 | $388.99 |
| PED-0108 | Ángel Muñoz | Las Cascadas | Entregado | hace 6 d | hace 6 d | 1× MBP-M3-512, 2× CAB-USBC-1M | $1,824.00 |
| PED-0107 | Marlene Orellana | Santa Tecla | Entregado | hace 7 d | hace 7 d | 1× IP15-128, 1× FUN-MAGS-15PM-AZ, 1× MICA-IP15, 1× CAR-20W | $802.99 |
| PED-0106 | Tatiana Guardado | San Miguel | Cancelado (el cliente ya no lo quiere) | hace 8 d | hace 7 d | 2× XRN13-128 | $458.00 |
| PED-0105 | Gabriela Ayala | Las Cascadas | Entregado | hace 8 d | hace 8 d | 1× JBL-GO3 | $39.00 |
| PED-0104 | Ana López Reyes | Las Cascadas | Entregado | hace 10 d | hace 10 d | 1× IP15-256, 1× FUN-MAGS-15PM-AZ | $874.00 |
| PED-0103 | Daniela Escobar | Santa Ana | Entregado | hace 13 d | hace 12 d | 1× NSW-OLED, 1× PB-10K | $373.00 |
| PED-0102 | Carlos Martínez | Santa Tecla | Entregado | hace 14 d | hace 13 d | 3× CAB-LIGHT-1M | $42.00 |
| PED-0101 | Distribuidora Los Pinos, S.A. de C.V. | Santa Tecla | Cancelado (el cliente cambió de modelo; cancela la dueña) | hace 17 d | hace 16 d | 3× IP15-128, 3× CAR-20W | $2,244.00 |

### 3.4 Lo que "Hoy" debe encontrar con estos datos
- **Reservas por vencer (menos de 6 h):** PED-0122 (1 h, Raúl Henríquez, sin teléfono), PED-0123 (3 h, Karla Menjívar, sin teléfono), PED-0124 (5 h, la distribuidora, $1,120.00). Dos de las tres no tienen cómo contactar al cliente.
- **Pagados sin preparar (más de 24 h):** PED-0117 (52 h, $999.00), PED-0125 (30 h), PED-0127 (26 h).
- **Listos sin entregar (más de 24 h):** PED-0112 (70 h, DJI Mini 3), PED-0120 (28 h).
- **Descuadres (8 con la regla de 0 contra 5 o más):** por ejemplo iPhone 15 128 GB, 7 en Cascadas y 0 en Santa Tecla; Cargador 20 W, 40 en Cascadas y 0 en San Miguel; Mica iPhone 15, 60 en Cascadas y 0 en Santa Tecla y Ahuachapán. Con la regla de 3 salían 18 de 30 productos y la señal dejaba de servir.
- **Agotados en las cinco:** PlayStation 5 con lector y la funda MagSafe Azul Medianoche.

## 4. Dos conceptos

Los dos usan la marca desde la configuración del comercio (verde provisional `#5CBA90`, texto oscuro sobre el verde, insignia "Demo" visible) y se diseñan a 375 y a 1280 px con composición propia en cada ancho. Los dos muestran tres pantallas: Hoy, Pedidos e Inventario, y se pueden ver como dueña o como encargada de Santa Ana.

Las referencias se describen de memoria; no se copió nada de esos productos ni se descargaron capturas.

### Concepto A · "La cola del día"
La pantalla de inicio es una lista de cosas por resolver, ordenada por urgencia, cada una con un solo botón. Es una bandeja, no un tablero.

**Qué tomo de cada referencia**
- **Linear:** la bandeja de entrada como pantalla principal; filas densas y todas iguales; el panel de detalle a la derecha en pantalla ancha; el estado como un punto de color más texto, sin etiquetas pesadas; atajos de teclado en computadora.
- **Shopify admin:** la tarjeta "Por hacer" del inicio, las pestañas por estado en la lista de pedidos y los chips de estado de cumplimiento.
- **Stripe:** la sobriedad. Números con cifras tabulares, casi sin color decorativo, una sola acción primaria por fila.

**Ventajas**
- Responde "qué hago ahora" en 5 segundos sin interpretar nada.
- Funciona igual para la dueña y para la encargada: solo cambia el alcance.
- Es la más sencilla de construir en celular: una lista y botones de 44 px.
- Si no hay nada urgente, la pantalla lo dice ("Todo al día") y es una recompensa.

**Desventajas**
- No da vista general; para comparar sucursales hay que ir a Inventario.
- Depende por completo de que las reglas de "urgente" estén bien: si el umbral es malo, la cola miente o se llena.
- Con muchos pendientes la cola se vuelve una lista larga y se pierde el orden de importancia.

### Concepto B · "El mapa de sucursales"
La pantalla de inicio compara las cinco sucursales: una fila por sucursal y un cuadro con los problemas de cada una. El inventario es una matriz producto por sucursal con color.

**Qué tomo de cada referencia**
- **Stripe:** el panel de inicio con métricas en tarjetas, tablas con alineación numérica, filtros que se guardan en la URL.
- **Shopify admin:** el inventario por ubicación (una columna por sucursal) y el flujo de cumplimiento en etapas.
- **Linear:** la vista de tablero (columnas por estado) para los pedidos en computadora, y el filtro rápido en la parte alta.

**Ventajas**
- Hace visible el descuadre: se ve de un vistazo dónde sobra y dónde falta.
- La dueña compara sucursales sin abrir cinco filtros.
- El tablero de pedidos muestra dónde se atoran (una columna llena es un cuello de botella).

**Desventajas**
- Más difícil en celular: una matriz de cinco columnas en 375 px exige rediseñarla como tarjetas.
- Riesgo de ser un tablero bonito: si cada número no abre una lista filtrada, estorba.
- La encargada, con una sola sucursal, ve una matriz de una fila. Hay que darle otra composición.
- Cuesta más de construir y de probar en ambos anchos.

### Cómo se cumple "cada número lleva a una acción"
| Número en pantalla | Concepto A | Concepto B |
|---|---|---|
| Reservas por vencer | Fila con "Marcar pagado" y "Escribir" | Celda de la sucursal; abre Pedidos filtrado por vencer |
| Pagados sin preparar | Fila con "Preparar" | Celda; abre la columna Pagado |
| Listos sin entregar | Fila con "Entregar" | Celda; abre la columna Preparado |
| Descuadres | Fila con "Ver desglose" (y "Traslado · pronto") | Celda roja de la matriz; abre el desglose |
| Agotados | Fila en el grupo "Agotado en todas" | Contador que abre Inventario filtrado |

## 5. Crítica de las maquetas

Cada maqueta se revisó con capturas a 375 y 1280 px, como dueña y como encargada de Santa Ana, con datos feos (nombres largos, clientes sin teléfono, producto agotado en todo) y sin datos. Ninguna tiene scroll horizontal a esos anchos ni errores de JavaScript. Los dos archivos usan `datos-ejemplo.js`, que trae los datos de la sección 3.

Se pueden abrir con `?rol=ana` (encargada de Santa Ana), `?vacio=1` (sin datos) y `?limpio` (sin la barra de la maqueta), y con `#hoy`, `#pedidos` o `#inventario`.

### Concepto A · La cola del día
**Qué responde en 5 segundos:** "¿A quién le escribo o qué muevo primero?" Las tres reservas por vencer están arriba, en rojo, con su botón.

**Lo que sobraba:** el panel de detalle en celular (no existía y tocar la fila no hacía nada), el botón deshabilitado "Traslado · pronto" repetido en cada descuadre y el total del inventario en cada fila.

**Datos feos:** el nombre de 42 caracteres ya no se corta, y los dos pedidos sin teléfono lo dicen en rojo en lugar de mostrar un botón muerto. Sin datos, la pantalla dice "Todo al día" con un texto que explica por qué.

**Cinco defectos de la primera versión y su corrección**
1. **Los descuadres inundaban la cola:** 18 filas con la regla de 3 unidades enterraban los 8 pedidos urgentes. Ahora la regla es 0 contra 5 o más (8 productos), solo se muestran los 3 más graves y un enlace lleva al resto en Inventario. El resumen separa "8 pedidos por mover" de "10 de inventario".
2. **Texto cortado con puntos suspensivos:** "Distribuidora Los Pinos… $1,1…" ocultaba el monto. Ahora el nombre baja de línea y el total tiene su propia columna.
3. **Botón muerto "Sin teléfono":** ocupaba un botón de 44 px que no hacía nada. Ahora es un aviso rojo en la línea de detalle y solo aparece "Escribir" cuando hay teléfono.
4. **Doble botón por descuadre:** "Traslado · pronto" (deshabilitado) junto a "Ver desglose" repetido seis veces. Queda un solo botón por fila; el traslado aparece en el panel de detalle.
5. **Tocar una fila no hacía nada en celular:** el detalle solo existía a 1280 px. Ahora en celular abre una hoja con el detalle y un botón Cerrar.

Además: en Pedidos, el orden por defecto era el más nuevo primero y escondía lo atrasado; ahora van primero los abiertos, del más viejo al más nuevo. Los botones "Marcar pagado" se partían en dos líneas a 1280 px; se ensanchó la columna.

**Defectos que quedan:**
- La cola de Hoy no muestra qué pasó con lo ya resuelto; falta una línea "Resuelto hoy" que no sea un número destacado.
- En Inventario a 375 px cada producto ocupa tres líneas; con 300 productos reales hará falta paginar o agrupar.
- No probado: más de 50 pendientes en la cola.

### Concepto B · El mapa de sucursales
**Qué responde en 5 segundos:** "¿Qué sucursal está atorada y en qué?" La tabla de 5 sucursales por 4 señales muestra los rojos de inmediato.

**Lo que sobraba:** el total de pedidos como número principal de cada etapa y la columna de productos en 0.

**Datos feos:** con la encargada de Santa Ana la matriz de cinco filas se reduce a una tarjeta "Tu sucursal"; sin datos aparece "Aún no hay datos". Los nombres largos bajan de línea.

**Cinco defectos de la primera versión y su corrección**
1. **"Productos en 0" era ruido:** mostraba 16 en Ahuachapán sin indicar qué hacer. Ahora la columna se llama "Descuadres" y cuenta solo los productos que faltan en esa sucursal y sobran (5 o más) en otra, con el mismo rojo que las demás señales.
2. **Jerarquía invertida en las etapas:** el número grande era el total (8, 7, 5) y lo atrasado, que es lo que pide acción, iba en letra chica. Ahora el número grande rojo es lo atrasado, el total queda en el título ("Por pagar · 8") y la tarjeta termina en "Ver →".
3. **Cinco tarjetas casi vacías en celular:** la matriz se volvía 1,200 px de scroll repitiendo guiones. Ahora solo aparecen las sucursales con algo pendiente y las demás van en una línea ("Sin pendientes: San Miguel, Ahuachapán").
4. **Tablero de Pedidos sin márgenes a 1280 px:** las columnas tocaban los bordes. Se alineó con el resto de la página.
5. **Matriz de Inventario con color en todas partes:** 150 celdas pintadas hacían que nada destacara. Ahora solo se colorean los productos con descuadre (rojo donde falta, verde donde sobra); los ceros normales son grises.

Además: el contraste de los guiones de las celdas vacías era menor a 4.5 a 1 por usar transparencia; ahora usan el gris de texto secundario.

**Defectos que quedan:**
- En celular, el tablero de Pedidos muestra una columna a la vez; no se ve de un vistazo dónde se atoran.
- La matriz de Inventario a 375 px son 5 celdas diminutas por producto; los nombres de sucursal se leen como "Ana", "Tecla".
- Los filtros de la URL (sucursal, señal) no se guardan; en la maqueta se pierden al recargar.

### Comparación y recomendación
- **Para el uso de cada mañana, A.** Responde la pregunta de la dueña y de la encargada con una sola lista y es más sencilla de hacer funcionar en celular.
- **B tiene lo único que A no da:** ver todas las sucursales a la vez. Recomiendo la mezcla más barata: A como pantalla Hoy, y de B la matriz de Inventario con color solo en los descuadres.
- Todo esto sigue siendo supuesto. Lo que habría que preguntarle a la dueña antes de construir: si de verdad revisa en celular a las 8, qué umbrales de atraso le parecen urgentes y si la encargada decide traslados o solo los pide.
