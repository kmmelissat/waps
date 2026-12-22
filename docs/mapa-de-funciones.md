# Mapa de funciones

Generado con `npm run mapa` a partir de las líneas `/** Área · Tarea */` del código. No se edita a mano.

## Acceso

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Cerrar sesión | `cerrarSesion` | [src/servidor/acciones/sesion.ts](../src/servidor/acciones/sesion.ts) |
| Iniciar sesión con correo y clave | `iniciarSesion` | [src/servidor/acciones/sesion.ts](../src/servidor/acciones/sesion.ts) |
| Saber desde qué estados puede una persona llevar un pedido a otro estado | `estadosDeOrigenPermitidos` | [src/dominio/permisos.ts](../src/dominio/permisos.ts) |
| Saber qué cambios de estado ofrecer a una persona y si piden motivo | `accionesOfrecidas` | [src/dominio/permisos.ts](../src/dominio/permisos.ts) |
| Saber quién soy y qué rol tengo | `quienSoy` | [src/servidor/acciones/sesion.ts](../src/servidor/acciones/sesion.ts) |
| Saber si una persona puede operar en una sucursal | `puedeOperarEnSucursal` | [src/dominio/permisos.ts](../src/dominio/permisos.ts) |

## Cantidad

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Crear una cantidad entera mayor que cero | `cantidadPositiva` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Crear una cantidad entera no negativa | `cantidad` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |

## Carga

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Aceptar las sucursales sugeridas que el dueño confirma y volver a revisar el borrador guardado, sin volver a subir el archivo | `aceptarSucursalesDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Armar el texto del contenido a cargar, igual aunque cambie el orden o las mayúsculas, para reconocer una carga repetida | `contenidoCanonico` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Confirmar una carga revisada: volver a revisarla y guardar las filas que entran, una sola vez | `confirmarCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Contar cuántos cambios de letra separan dos textos | `distanciaDeEdicion` | [src/dominio/carga-texto.ts](../src/dominio/carga-texto.ts) |
| Contar las filas por resultado de modo que siempre sumen el total leído | `resumirCarga` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Decir por qué el asistente no puede avanzar desde su paso actual, o nada si puede | `bloqueoDeAvance` | [src/dominio/carga-asistente.ts](../src/dominio/carga-asistente.ts) |
| Decir si una fila coincide con lo que se busca por IMEI, SKU o nombre, sin importar mayúsculas, tildes, espacios ni guiones | `coincideConBusqueda` | [src/dominio/carga-busqueda.ts](../src/dominio/carga-busqueda.ts) |
| Dejar un identificador escrito en una celda en la forma en que se compara con el inventario | `identificadorDeCelda` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Dejar un SKU escrito en una celda en su forma de guardar, sin espacios de más y en mayúsculas | `normalizarSku` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Dejar un texto leído del archivo sin espacios de más y con las tildes en una pieza | `limpiarTexto` | [src/dominio/carga-texto.ts](../src/dominio/carga-texto.ts) |
| Descargar el Excel con las filas que no entraron y su problema, para corregirlas y volver a subirlas | `descargarErroresDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Descargar la plantilla de Excel armada con la configuración del comercio | `descargarPlantillaDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Encontrar la fila de encabezados de una hoja, que no siempre es la primera | `detectarFilaDeEncabezados` | [src/dominio/carga-columnas.ts](../src/dominio/carga-columnas.ts) |
| Leer un archivo de Excel y proponer la categoría de cada hoja y el emparejamiento de sus columnas, sin guardar nada | `leerArchivoDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Leer un monto de una celda y pasarlo a centavos enteros sin números decimales de computadora | `leerMontoEnCentavos` | [src/dominio/carga-texto.ts](../src/dominio/carga-texto.ts) |
| Leer una cantidad entera de una celda: vale 5 y 5.0, no vale 5.5, un texto ni vacío | `leerCantidad` | [src/dominio/carga-texto.ts](../src/dominio/carga-texto.ts) |
| Leer una hoja: encontrar los encabezados, emparejar las columnas y sacar las filas con su número de fila del Excel | `leerHoja` | [src/dominio/carga-hojas.ts](../src/dominio/carga-hojas.ts) |
| Listar cada sucursal sugerida distinta de una revisión con el código propuesto y cuántas filas la escriben así | `sucursalesSugeridasDe` | [src/dominio/carga-sucursales.ts](../src/dominio/carga-sucursales.ts) |
| Obtener la forma con la que se comparan dos textos, sin mayúsculas, tildes, guiones ni espacios dobles | `claveDeComparacion` | [src/dominio/carga-texto.ts](../src/dominio/carga-texto.ts) |
| Pasar el asistente de la carga desde Excel al estado siguiente según lo que ocurrió, sin tocar nada fuera de él | `reducirAsistente` | [src/dominio/carga-asistente.ts](../src/dominio/carga-asistente.ts) |
| Pasar las filas de una hoja a filas con nombre de columna y número de fila del Excel | `filasLeidasDeLaHoja` | [src/dominio/carga-columnas.ts](../src/dominio/carga-columnas.ts) |
| Proponer de qué categoría es una hoja según su nombre, solo cuando no hay duda | `adivinarCategoria` | [src/dominio/carga-hojas.ts](../src/dominio/carga-hojas.ts) |
| Proponer qué es cada columna del archivo y qué columnas obligatorias faltan | `emparejarColumnas` | [src/dominio/carga-columnas.ts](../src/dominio/carga-columnas.ts) |
| Proponer un SKU a partir del nombre cuando la fila no trae uno | `skuPropuestoDe` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Reconocer a qué sucursal se refiere el texto de una celda, sin adivinar cuando hay duda | `buscarSucursal` | [src/dominio/carga-sucursales.ts](../src/dominio/carga-sucursales.ts) |
| Resumir las filas que entran por sucursal y producto: equipos, unidades y valor al costo | `resumirPorSucursalYProducto` | [src/dominio/carga-resumen.ts](../src/dominio/carga-resumen.ts) |
| Resumir por sucursal y producto las filas que entran de una carga revisada, con su valor al costo | `resumenPorSucursalDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Revisar cada fila leída del archivo y decir si entra, si tiene un error o si falta confirmar algo | `validarFilas` | [src/dominio/carga-validacion.ts](../src/dominio/carga-validacion.ts) |
| Revisar un archivo de Excel con la categoría y las columnas elegidas y guardar la revisión como borrador, sin tocar el inventario | `previsualizarCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |
| Sacar las primeras filas con datos de una hoja, con su número del Excel, para que el dueño las vea antes de revisar | `primerasFilas` | [src/dominio/carga-hojas.ts](../src/dominio/carga-hojas.ts) |
| Ver las filas de una carga revisada, filtradas por resultado y por partes | `filasDeCarga` | [src/servidor/acciones/carga.ts](../src/servidor/acciones/carga.ts) |

## Carrito

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Revisar cada línea contra el catálogo y decir qué sucursales tienen todo junto | `evaluarCarrito` | [src/dominio/carrito.ts](../src/dominio/carrito.ts) |

## Compra

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Cancelar un pedido propio que todavía no se paga y liberar su stock | `cancelarPedidoDeLaTienda` | [src/servidor/acciones/compra.ts](../src/servidor/acciones/compra.ts) |
| Confirmar el pago de prueba de un pedido propio, solo si el comercio lo tiene activo | `pagarPedidoDeLaTienda` | [src/servidor/acciones/compra.ts](../src/servidor/acciones/compra.ts) |
| Crear el pedido de quien compra sin cuenta, reservar su stock y darle su enlace de seguimiento | `crearPedidoDeLaTienda` | [src/servidor/acciones/compra.ts](../src/servidor/acciones/compra.ts) |
| Recuperar el enlace de un pedido propio con su código y el teléfono con el que se hizo | `buscarPedidoDeLaTienda` | [src/servidor/acciones/compra.ts](../src/servidor/acciones/compra.ts) |
| Revisar y limpiar los datos que escribe quien compra sin cuenta | `validarDatosDeCompra` | [src/dominio/compra.ts](../src/dominio/compra.ts) |
| Ver un pedido propio con el enlace que recibió quien compró | `pedidoDeLaTienda` | [src/servidor/acciones/compra.ts](../src/servidor/acciones/compra.ts) |

## Configuración

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Dibujar un diagrama de estados | `aMermaid` | [src/dominio/maquina-estados.ts](../src/dominio/maquina-estados.ts) |
| Revisar que un diagrama de estados esté bien armado | `validarMaquina` | [src/dominio/maquina-estados.ts](../src/dominio/maquina-estados.ts) |

## Contacto

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Ver los teléfonos del comercio | `contactosDelComercio` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |

## Dinero

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Crear un monto en centavos de dólar | `centavos` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Crear un monto en centavos que no sea negativo | `centavosNoNegativos` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Mostrar un monto en dólares | `formatearUsd` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |

## Entregas

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Agregar entrega a domicilio a un pedido de mis sucursales | `agregarEntrega` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |
| Asignar repartidor a una entrega de mis sucursales | `asignarRepartidorDeEntrega` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |
| Avanzar, fallar o cancelar una entrega | `cambiarEstadoDeLaEntrega` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |
| Cambiar el estado de una entrega solo por caminos permitidos | `cambiarEstadoDeEntrega` | [src/datos/pedidos/cambiar-estado.ts](../src/datos/pedidos/cambiar-estado.ts) |
| Cambiar la dirección de una entrega de mis sucursales | `cambiarDireccionDeEntrega` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |
| Guardar el repartidor o la dirección de una entrega sin tocar su estado | `guardarDatosDeEntrega` | [src/datos/pedidos/cambiar-estado.ts](../src/datos/pedidos/cambiar-estado.ts) |
| Saber qué cambios de estado ofrecer a una persona en una entrega | `accionesDeEntrega` | [src/dominio/entregas.ts](../src/dominio/entregas.ts) |
| Saber si el pedido ya permite salir a entregarlo o darlo por entregado | `pedidoListoParaSalir` | [src/dominio/entregas.ts](../src/dominio/entregas.ts) |
| Saber si una entrega está detenida porque el pedido aún no está preparado | `esperaQueElPedidoEsteListo` | [src/dominio/entregas.ts](../src/dominio/entregas.ts) |
| Saber si una persona puede asignar repartidor a una entrega | `sePuedeAsignar` | [src/dominio/entregas.ts](../src/dominio/entregas.ts) |
| Saber si una persona puede cambiar la dirección de una entrega | `sePuedeCambiarDireccion` | [src/dominio/entregas.ts](../src/dominio/entregas.ts) |
| Ver en qué va mi entrega con el enlace que me compartieron, sin iniciar sesión | `seguimientoDeEntrega` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |
| Ver las entregas que me tocan, listas para mostrar | `entregasDelPanel` | [src/servidor/acciones/entregas.ts](../src/servidor/acciones/entregas.ts) |

## Inventario

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Agrupar las existencias en una fila por producto con sus sucursales | `agruparExistencias` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Calcular el costo promedio al recibir mercadería | `costoPromedioPonderado` | [src/dominio/costo-promedio.ts](../src/dominio/costo-promedio.ts) |
| Completar un IMEI de 14 dígitos con su dígito de control | `completarImei` | [src/dominio/imei.ts](../src/dominio/imei.ts) |
| Comprobar que el identificador de un equipo cumple la validación de su categoría | `identificadorCumpleValidacion` | [src/dominio/identificador.ts](../src/dominio/identificador.ts) |
| Comprobar que las existencias cuadran con los movimientos | `conciliar` | [src/datos/inventario/conciliar.ts](../src/datos/inventario/conciliar.ts) |
| Comprobar que un IMEI sea válido | `esImeiValido` | [src/dominio/imei.ts](../src/dominio/imei.ts) |
| Dar salida a mercadería por cantidad sin tocar lo reservado | `registrarSalidaPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Elegir al azar una unidad disponible de un producto en una sucursal, para repartir la demanda | `elegirUnidadDisponible` | [src/datos/inventario/consultas.ts](../src/datos/inventario/consultas.ts) |
| Fechar en el pasado las entradas, las reposiciones y las salidas por entrega de una base de demostración | `fecharMovimientos` | [src/datos/inventario/fechar.ts](../src/datos/inventario/fechar.ts) |
| Recibir de una vez los equipos y las cantidades de una carga inicial, todo en la transacción que ya está abierta | `registrarEntradasDeCarga` | [src/datos/inventario/por-lote.ts](../src/datos/inventario/por-lote.ts) |
| Recibir mercadería por cantidad dentro de una transacción que ya está abierta | `recibirPorCantidadEn` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Recibir mercadería por cantidad en una sucursal | `registrarEntradaPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Recibir un equipo con su IMEI o serie | `registrarEntradaDeUnidad` | [src/datos/inventario/por-unidad.ts](../src/datos/inventario/por-unidad.ts) |
| Resumir lo disponible, lo reservado y lo que se está agotando | `resumirExistencias` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Sugerir mover producto de una sucursal que tiene de sobra a una que no tiene | `sugerirTraslados` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Sumar lo que cuesta lo que hay en las sucursales a las que tengo acceso | `valorEnInventarioACosto` | [src/datos/inventario/consultas.ts](../src/datos/inventario/consultas.ts) |
| Trasladar mercadería por cantidad entre sucursales | `trasladarPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Trasladar un equipo disponible a otra sucursal | `trasladarUnidad` | [src/datos/inventario/por-unidad.ts](../src/datos/inventario/por-unidad.ts) |
| Validar los campos propios de un producto | `validarAtributos` | [src/dominio/atributos.ts](../src/dominio/atributos.ts) |
| Ver las existencias de las sucursales a las que tengo acceso | `consultarExistenciasPermitidas` | [src/servidor/acciones/existencias.ts](../src/servidor/acciones/existencias.ts) |
| Ver lo disponible y lo reservado por producto y sucursal | `consultarExistencias` | [src/datos/inventario/consultas.ts](../src/datos/inventario/consultas.ts) |
| Ver los productos que una sucursal puede vender ahora, con precio y unidades | `productosVendibles` | [src/datos/inventario/consultas.ts](../src/datos/inventario/consultas.ts) |
| Ver una fila por producto con lo disponible en cada una de mis sucursales | `inventarioPorProducto` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |

## Marca

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Convertir la marca del comercio en las variables de estilo de la interfaz | `variablesDeMarca` | [src/dominio/marca.ts](../src/dominio/marca.ts) |
| Leer el nombre, el logo y los colores del comercio | `marcaDelComercio` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |
| Medir el contraste entre dos colores hexadecimales | `contraste` | [src/dominio/marca.ts](../src/dominio/marca.ts) |

## Pedidos

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Buscar el código y el token de un pedido ya creado con la misma clave de creación | `buscarPedidoPorClave` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Calcular el total de un pedido | `totalDelPedido` | [src/dominio/pedidos.ts](../src/dominio/pedidos.ts) |
| Calcular lo que cuesta una línea del pedido | `totalDeLinea` | [src/dominio/pedidos.ts](../src/dominio/pedidos.ts) |
| Cambiar el estado de un pedido y mover sus reservas en la misma transacción | `cambiarEstadoDePedido` | [src/datos/pedidos/cambiar-estado.ts](../src/datos/pedidos/cambiar-estado.ts) |
| Cancelar los pedidos sin pagar que pasaron su plazo y liberar su stock | `vencerPedidosSinPagar` | [src/datos/pedidos/vencer-sin-pagar.ts](../src/datos/pedidos/vencer-sin-pagar.ts) |
| Confirmar la venta de lo reservado y dar salida al inventario | `consumirReserva` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Crear el código legible con el que se reconoce un pedido | `codigoDePedido` | [src/dominio/pedidos.ts](../src/dominio/pedidos.ts) |
| Crear un pedido de una sucursal y reservar lo que pide | `crearPedidoDeSucursal` | [src/servidor/acciones/pedidos.ts](../src/servidor/acciones/pedidos.ts) |
| Crear un pedido y reservar lo que pide sin vender de más | `crearPedido` | [src/datos/pedidos/crear.ts](../src/datos/pedidos/crear.ts) |
| Decir cuánto falta para que venza la reserva de un pedido | `plazoRestante` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Decir hace cuánto se creó un pedido | `antiguedad` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Decir hace cuánto terminó el plazo para pagar un pedido | `plazoVencidoHace` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Elegir las reservas cuyo plazo para pagar termina pronto, la más urgente primero | `reservasPorVencer` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Encontrar el teléfono y el enlace de un pedido por su código, para comprobar quién lo pide | `buscarPedidoParaSeguimiento` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Encontrar un pedido por su código y su token de seguimiento | `idDePedidoDeCliente` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Liberar una reserva y devolver lo apartado al inventario | `liberarReserva` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Mostrar una fecha con día, mes y hora en la zona del comercio | `fechaCorta` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Pasar un pedido de mis sucursales a otro estado permitido | `cambiarEstadoDelPedido` | [src/servidor/acciones/pedidos.ts](../src/servidor/acciones/pedidos.ts) |
| Reservar mercadería por cantidad sin vender de más | `reservarPorCantidad` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Reservar un equipo concreto sin venderlo dos veces | `reservarUnidad` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Resumir los productos de un pedido con el principal y cuántos más lleva | `resumirProductos` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Saber si un pedido cancelado lo canceló el sistema al vencer su plazo | `esPedidoVencido` | [src/dominio/panel.ts](../src/dominio/panel.ts) |
| Saber si un pedido pertenece a una sucursal a la que tengo acceso | `pedidoEstaEnElAlcance` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Vencer los pedidos sin pagar con el plazo configurado del comercio | `vencerPedidosSegunPlazoDelComercio` | [src/datos/pedidos/vencer-sin-pagar.ts](../src/datos/pedidos/vencer-sin-pagar.ts) |
| Ver el detalle de un pedido con sus líneas y su historial | `obtenerPedido` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Ver el detalle de un pedido de mis sucursales | `verPedido` | [src/servidor/acciones/pedidos.ts](../src/servidor/acciones/pedidos.ts) |
| Ver los pedidos de las sucursales a las que tengo acceso | `listarPedidosPermitidos` | [src/servidor/acciones/pedidos.ts](../src/servidor/acciones/pedidos.ts) |
| Ver los pedidos de las sucursales a las que tengo acceso | `listarPedidos` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Ver los pedidos de mis sucursales por partes, del más reciente al más antiguo | `listarPedidosPorPartes` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Ver los productos que puedo ofrecer en un pedido nuevo de una sucursal mía | `productosParaPedido` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |
| Ver un pedido de mis sucursales completo, con su historial, listo para mostrar | `detalleDelPedido` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |
| Ver un pedido propio con su código y su token, sin datos internos | `obtenerPedidoDeCliente` | [src/datos/pedidos/consultas.ts](../src/datos/pedidos/consultas.ts) |
| Ver una parte de los pedidos de mis sucursales, ya lista para mostrar | `pedidosDelPanel` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |

## Quiebres

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Calcular los días que alcanza el stock, el punto de reorden y cuánto reponer | `evaluarQuiebre` | [src/dominio/quiebres.ts](../src/dominio/quiebres.ts) |
| Elegir la regla de reorden de un producto entre las leídas | `reglaDeUnProducto` | [src/datos/inventario/quiebres.ts](../src/datos/inventario/quiebres.ts) |
| Elegir los días del proveedor y la reserva: producto, categoría, proveedor o valores por defecto | `resolverReglaDeReorden` | [src/dominio/reglas-de-reorden.ts](../src/dominio/reglas-de-reorden.ts) |
| Medir con el pasado cuánto acertaron los avisos de quiebre | `simulacionDeQuiebres` | [src/servidor/acciones/quiebres.ts](../src/servidor/acciones/quiebres.ts) |
| Ordenar los productos del más urgente al menos urgente | `compararQuiebres` | [src/dominio/quiebres.ts](../src/dominio/quiebres.ts) |
| Reconstruir el stock y las ventas de cada día pasado por producto y sucursal | `reconstruirSeries` | [src/datos/inventario/simulacion.ts](../src/datos/inventario/simulacion.ts) |
| Saber a qué día local pertenece un instante | `diaLocal` | [src/dominio/zona-horaria.ts](../src/dominio/zona-horaria.ts) |
| Simular con el historial real y la regla de reorden de cada producto | `simularConHistorial` | [src/datos/inventario/simulacion.ts](../src/datos/inventario/simulacion.ts) |
| Simular con el pasado qué habría avisado el cálculo y qué pasó | `simularQuiebres` | [src/dominio/simulacion-de-quiebres.ts](../src/dominio/simulacion-de-quiebres.ts) |
| Ver por producto y sucursal cuánto alcanza el stock y qué reponer | `quiebresDelPanel` | [src/servidor/acciones/quiebres.ts](../src/servidor/acciones/quiebres.ts) |
| Ver por producto y sucursal cuánto alcanza el stock y qué reponer, del más urgente al menos urgente | `leerQuiebres` | [src/datos/inventario/quiebres.ts](../src/datos/inventario/quiebres.ts) |

## Resumen

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Ver las cifras del día de mis sucursales | `resumenDelPanel` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |

## Seguimiento

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Dejar un código de pedido escrito a mano en su forma estándar | `normalizarCodigoDePedido` | [src/dominio/seguimiento.ts](../src/dominio/seguimiento.ts) |
| Marcar cada paso de un pedido como hecho, actual o pendiente según su estado | `pasosDelSeguimiento` | [src/dominio/seguimiento.ts](../src/dominio/seguimiento.ts) |
| Saber si dos teléfonos escritos distinto son el mismo número | `telefonosCoinciden` | [src/dominio/seguimiento.ts](../src/dominio/seguimiento.ts) |

## Seguridad

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Calcular cuántas lecturas debe permitir un límite para que varias pantallas sondeando no se rechacen entre sí | `cupoDeLecturas` | [src/dominio/limite-de-intentos.ts](../src/dominio/limite-de-intentos.ts) |
| Crear un limitador que corta a quien intenta demasiadas veces en una ventana de tiempo | `crearLimitador` | [src/dominio/limite-de-intentos.ts](../src/dominio/limite-de-intentos.ts) |

## Sucursales

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Ver las sucursales a las que tengo acceso con su dirección y horario | `sucursalesDelPanel` | [src/servidor/acciones/panel.ts](../src/servidor/acciones/panel.ts) |

## Tiempos

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Decidir si una acción empeoró respecto a su línea base | `empeoroElTiempo` | [src/dominio/tiempos.ts](../src/dominio/tiempos.ts) |

## Tienda

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Armar el enlace de WhatsApp con un mensaje, si el comercio tiene número | `enlaceDeWhatsapp` | [src/dominio/tienda.ts](../src/dominio/tienda.ts) |
| Decir si un producto está disponible hoy, en la sucursal elegida o en otra | `disponibilidadDeProducto` | [src/dominio/tienda.ts](../src/dominio/tienda.ts) |
| Elegir los productos destacados del inicio, de categorías distintas primero | `elegirDestacados` | [src/dominio/tienda.ts](../src/dominio/tienda.ts) |
| Elegir qué datos del producto se muestran, con las etiquetas de su categoría | `filasDeDatos` | [src/dominio/tienda.ts](../src/dominio/tienda.ts) |
| Leer los productos activos de un carrito con lo disponible en cada sucursal | `leerProductosDelCarrito` | [src/datos/inventario/catalogo.ts](../src/datos/inventario/catalogo.ts) |
| Revisar el carrito: precios, existencias y total calculados por el servidor, sin iniciar sesión | `validarCarritoDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver el título y el subtítulo de la portada, sin iniciar sesión | `portadaDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver la ficha de un producto con su disponibilidad por sucursal, sin iniciar sesión | `productoDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver las categorías con cuántos productos tienen y cuántos hay hoy | `listarCategoriasDeCatalogo` | [src/datos/inventario/catalogo.ts](../src/datos/inventario/catalogo.ts) |
| Ver las categorías con sus productos, sin iniciar sesión | `categoriasDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver las sucursales con su dirección y horario, sin iniciar sesión | `sucursalesDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver los productos con existencias hoy, los más caros primero | `listarDisponiblesHoy` | [src/datos/inventario/catalogo.ts](../src/datos/inventario/catalogo.ts) |
| Ver los productos destacados del inicio, sin iniciar sesión | `destacadosDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |
| Ver un producto activo con lo disponible en cada sucursal, sin identificadores de equipo | `obtenerFichaDeProducto` | [src/datos/inventario/catalogo.ts](../src/datos/inventario/catalogo.ts) |
| Ver una parte de los productos de una categoría, con su disponibilidad | `listarCatalogo` | [src/datos/inventario/catalogo.ts](../src/datos/inventario/catalogo.ts) |
| Ver una parte de los productos de una categoría, sin iniciar sesión | `catalogoDeLaTienda` | [src/servidor/acciones/tienda.ts](../src/servidor/acciones/tienda.ts) |

## Ventas

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Resumir lo vendido en el mes, frente al mes pasado, y en los últimos 7 días | `resumirVentas` | [src/dominio/ventas.ts](../src/dominio/ventas.ts) |
| Ver los pedidos pagados, y no cancelados, de mis sucursales en un rango de fechas | `ventasPagadas` | [src/datos/pedidos/ventas.ts](../src/datos/pedidos/ventas.ts) |

