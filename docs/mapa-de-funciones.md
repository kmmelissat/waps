# Mapa de funciones

Generado con `npm run mapa` a partir de las líneas `/** Área · Tarea */` del código. No se edita a mano.

## Acceso

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Cerrar sesión | `cerrarSesion` | [src/servidor/acciones/sesion.ts](../src/servidor/acciones/sesion.ts) |
| Iniciar sesión con correo y clave | `iniciarSesion` | [src/servidor/acciones/sesion.ts](../src/servidor/acciones/sesion.ts) |
| Saber si una persona puede operar en una sucursal | `puedeOperarEnSucursal` | [src/dominio/permisos.ts](../src/dominio/permisos.ts) |

## Cantidad

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Crear una cantidad entera mayor que cero | `cantidadPositiva` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Crear una cantidad entera no negativa | `cantidad` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |

## Configuración

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Dibujar un diagrama de estados | `aMermaid` | [src/dominio/maquina-estados.ts](../src/dominio/maquina-estados.ts) |
| Revisar que un diagrama de estados esté bien armado | `validarMaquina` | [src/dominio/maquina-estados.ts](../src/dominio/maquina-estados.ts) |

## Dinero

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Crear un monto en centavos de dólar | `centavos` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Crear un monto en centavos que no sea negativo | `centavosNoNegativos` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |
| Mostrar un monto en dólares | `formatearUsd` | [src/dominio/dinero.ts](../src/dominio/dinero.ts) |

## Entregas

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Cambiar el estado de una entrega solo por caminos permitidos | `cambiarEstadoDeEntrega` | [src/datos/pedidos/cambiar-estado.ts](../src/datos/pedidos/cambiar-estado.ts) |

## Inventario

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Calcular el costo promedio al recibir mercadería | `costoPromedioPonderado` | [src/dominio/costo-promedio.ts](../src/dominio/costo-promedio.ts) |
| Completar un IMEI de 14 dígitos con su dígito de control | `completarImei` | [src/dominio/imei.ts](../src/dominio/imei.ts) |
| Comprobar que las existencias cuadran con los movimientos | `conciliar` | [src/datos/inventario/conciliar.ts](../src/datos/inventario/conciliar.ts) |
| Comprobar que un IMEI sea válido | `esImeiValido` | [src/dominio/imei.ts](../src/dominio/imei.ts) |
| Dar salida a mercadería por cantidad sin tocar lo reservado | `registrarSalidaPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Recibir mercadería por cantidad en una sucursal | `registrarEntradaPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Recibir un equipo con su IMEI o serie | `registrarEntradaDeUnidad` | [src/datos/inventario/por-unidad.ts](../src/datos/inventario/por-unidad.ts) |
| Trasladar mercadería por cantidad entre sucursales | `trasladarPorCantidad` | [src/datos/inventario/por-cantidad.ts](../src/datos/inventario/por-cantidad.ts) |
| Trasladar un equipo disponible a otra sucursal | `trasladarUnidad` | [src/datos/inventario/por-unidad.ts](../src/datos/inventario/por-unidad.ts) |
| Validar los campos propios de un producto | `validarAtributos` | [src/dominio/atributos.ts](../src/dominio/atributos.ts) |
| Ver las existencias de las sucursales a las que tengo acceso | `consultarExistenciasPermitidas` | [src/servidor/acciones/existencias.ts](../src/servidor/acciones/existencias.ts) |
| Ver lo disponible y lo reservado por producto y sucursal | `consultarExistencias` | [src/datos/inventario/consultas.ts](../src/datos/inventario/consultas.ts) |

## Pedidos

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Cambiar el estado de un pedido y mover sus reservas en la misma transacción | `cambiarEstadoDePedido` | [src/datos/pedidos/cambiar-estado.ts](../src/datos/pedidos/cambiar-estado.ts) |
| Cancelar los pedidos sin pagar que pasaron su plazo y liberar su stock | `vencerPedidosSinPagar` | [src/datos/pedidos/vencer-sin-pagar.ts](../src/datos/pedidos/vencer-sin-pagar.ts) |
| Confirmar la venta de lo reservado y dar salida al inventario | `consumirReserva` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Liberar una reserva y devolver lo apartado al inventario | `liberarReserva` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Reservar mercadería por cantidad sin vender de más | `reservarPorCantidad` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |
| Reservar un equipo concreto sin venderlo dos veces | `reservarUnidad` | [src/datos/inventario/reservas.ts](../src/datos/inventario/reservas.ts) |

## Quiebres

| Lo que hace la persona | Función | Archivo |
|---|---|---|
| Saber a qué día local pertenece un instante | `diaLocal` | [src/dominio/zona-horaria.ts](../src/dominio/zona-horaria.ts) |

