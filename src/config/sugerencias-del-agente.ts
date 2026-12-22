export type SeccionConAsistente = "resumen" | "inventario" | "pedidos" | "entregas" | "quiebres" | "agente";

export const sugerenciasPorSeccion: Readonly<Record<SeccionConAsistente, readonly string[]>> = {
  resumen: ["¿Qué debo atender hoy?", "¿Qué productos están por agotarse?", "¿Qué pedidos llevan más tiempo sin avanzar?", "¿Hay propuestas esperando mi decisión?"],
  inventario: ["¿Qué debo reponer primero?", "¿Qué productos están agotados?", "¿Qué productos no cuadran con sus movimientos?", "¿Cuántos días me alcanza el stock de cada producto?"],
  pedidos: ["¿Qué pedidos llevan más tiempo sin avanzar?", "¿Hay pedidos pagados que no se han preparado?", "¿Qué pedidos están atrasados en cada sucursal?"],
  entregas: ["¿Qué entregas no tienen repartidor asignado?", "¿Qué entregas están atrasadas?", "¿Qué entregas llevan más horas sin avanzar?"],
  quiebres: ["¿Qué productos se agotan primero?", "¿Cuánto debería comprar de cada producto en quiebre?", "¿En qué sucursal está peor el stock?"],
  agente: ["¿Qué propuestas están por vencer?", "¿Por qué me propones comprar eso?", "¿Qué debo reponer primero?"],
};
