# Estado del proyecto

Actualizado el 16/12/2026. Para continuar en otra sesión: leer `AGENTS.md`, `docs/reto-comercio-agente.md` y `docs/pendientes.md`, y correr `npm run check`.

## Hecho
- **Etapa 1** (reglas, verificaciones, modelo de datos): cerrada.
- **Etapa 2, pasos 1 a 3**, con `npm run check` en verde (11 de 11) y 194 pruebas:
  - Reservas ligadas al estado del pedido: cancelar libera, entregar consume. Las reservas sin pagar vencen (48 h, `reservas.horasParaPagar`).
  - Tipos `CantidadPositiva` y `CentavosNoNegativos` en las funciones de inventario; estados de unidad y reserva tipados.
  - Pedidos: crear (con reservas atómicas), listar y ver detalle, con acciones para dueño y sucursal. El vencimiento corre antes de consultar existencias, listar o abrir pedidos y crear un pedido.
  - El hook pide confirmación al escribir archivos del proyecto con un script o redirección.

## Commits locales (rama `master`, sin push)
- `0637766` reservas ligadas al estado del pedido y vencimiento
- `41f04b6` tipos de cantidades y costos
- `d2e98f8` correcciones.md: edición con script
- `2e1dac8` hook de ediciones por script
- `7aa1f71` pedidos: crear, listar, consultar

## Falta
- **Paso 4**: pantallas internas (plan abajo, sin revisar).
- **Paso 5**: catálogo de cliente y compra mínima como invitado, con seguimiento (Hito B).
- **Paso 6**: demo con guion automatizado y capturas en `evidencia/demo/`.
- **Después del Hito B**: carga inicial desde Excel con validación.
- **Etapas 3 a 5** del reto: quiebres, agente (diseño en `docs/diseno-agente.md`), entregas.
- Pendientes técnicos: `docs/pendientes.md`. Supuestos sin confirmar: `docs/supuestos.md`.

## Decisiones aprobadas
- Reservar al crear el pedido, liberar al cancelar, consumir al entregar. Vencen a las 48 h sin pagar (configurable) y liberan el stock.
- El vencimiento corre antes de calcular disponibilidad, listar, abrir pedidos y crear una reserva. En producción hará falta una tarea programada (anotado en `docs/pendientes.md`).
- Estados de pedido y entrega: `string` configurables por comercio; un estado desconocido devuelve `Rechazo`.
- Marca: verde provisional en la configuración del comercio hasta confirmarla con la tienda. Nunca escrita en el código; otra configuración ficticia para probar que la app es genérica.
- WhatsApp: solo un botón con enlace `wa.me` y el número en la configuración, sin integración. El demo usa un número de prueba.
- Sin pedidos desde EE. UU. hasta confirmar que la tienda los ofrece.
- Carga desde Excel: después del Hito B.
- Agente (`docs/diseno-agente.md`): actor propio, solo el dueño aprueba, tope de 1 USD al día, presupuesto de compras ficticio de 5000 USD, orden de compra interna, proveedor de IA OpenAI detrás de una interfaz. Es solo diseño; el modelo sigue sin elegirse.

## Reglas sobre aprobaciones
- Un paso a la vez: `npm run check` en verde, mostrar el resultado y proponer el commit antes de seguir.
- Commit solo con aprobación y con rutas explícitas, nunca `git add .`. Sin push. Sin líneas de atribución de IA en commits ni descripciones.
- Mostrar el plan de cada etapa o paso y esperar aprobación antes de programar.
- Antes de un comando que borre, copie o mueva, mostrarlo y esperar aprobación. Editar con las herramientas de edición, no con scripts ni `sed -i`.
- No crear migraciones: hacer el cambio en el código y decir qué debe hacer la migración.
- No actualizar `tiempos/linea-base.json` sin aprobación.
- No tocar archivos que otra sesión esté editando. No descargar logos: los entrega el dueño.
- El demo no se publica sin aprobación del dueño.

## Paso 4 (plan, pendiente de revisar)
Pantallas internas, mobile-first (375 px), sin ampliar el alcance.
1. **Marca en la configuración**: campo `marca` en `esquema-comercio.ts` (nombre visible, colores, tipografía, tono, texto del logo). Configuración de demo en verde provisional y otra configuración ficticia con paleta distinta. Una acción pública expone la marca a las pantallas.
2. **Estructura**: layout con barra de navegación inferior (Inventario, Pedidos) y estilos desde la marca. Aviso "Demo" visible.
3. **Acciones de inventario** para dueño y sucursal, con control de alcance: entrada, salida y traslado por cantidad; entrada y traslado de equipos; búsqueda por IMEI o serie.
4. **Pantallas**:
   - Inventario por sucursal, con formularios de entrada, salida y traslado.
   - Pedidos: lista con filtro por estado, detalle con historial, botones que solo ofrecen las transiciones permitidas y formulario de pedido nuevo.
5. **Verificación**: Playwright con capturas a 375 px, pruebas de las acciones nuevas, objetivos táctiles de 44 px como mínimo. Las mediciones nuevas de tiempo requieren aprobar la línea base.

Fuera del paso: catálogo de cliente y botón de WhatsApp (paso 5), Excel, entregas y repartidor.
