import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeAll(async () => {
  await limpiarBase(db);
});
beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

async function restriccionQueRechaza(consulta: string): Promise<string | undefined> {
  try {
    await conexion.unsafe(consulta);
    return undefined;
  } catch (error) {
    return (error as { constraint_name?: string }).constraint_name;
  }
}

function invalidos(): Record<string, string> {
  return {
    usuario_rol_valido: `insert into usuario (nombre, correo, clave_hash, rol) values ('x','x@ejemplo.test','h','gerente')`,
    proveedor_dias_positivos: `insert into proveedor (nombre, dias_de_entrega) values ('x', 0)`,
    categoria_rastreo_valido: `insert into categoria (codigo, nombre, rastreo) values ('c1','x','otro')`,
    categoria_identificador_coherente: `insert into categoria (codigo, nombre, rastreo) values ('c2','x','por_unidad')`,
    campo_definicion_tipo_valido: `insert into campo_definicion (categoria_id, clave, etiqueta, tipo) values ('${e.categoriaEquiposId}','k','k','fecha_hora')`,
    producto_precio_no_negativo: `insert into producto (categoria_id, sku, nombre, precio_centavos) values ('${e.categoriaAccesoriosId}','P-1','x',-1)`,
    producto_costo_no_negativo: `insert into producto (categoria_id, sku, nombre, precio_centavos, costo_promedio_centavos) values ('${e.categoriaAccesoriosId}','P-2','x',1,-1)`,
    producto_foto_tipo_valido: `insert into producto_foto (producto_id, tipo, contenido, tamano) values ('${e.accesorioId}','image/svg+xml','\\x01',1)`,
    producto_foto_tamano_positivo: `insert into producto_foto (producto_id, tipo, contenido, tamano) values ('${e.accesorioId}','image/png','\\x01',0)`,
    unidad_condicion_valida: `insert into unidad (producto_id, sucursal_id, identificador, condicion, costo_centavos) values ('${e.equipoId}','${e.centroId}','U-1','reacondicionado',1)`,
    unidad_estado_valido: `insert into unidad (producto_id, sucursal_id, identificador, condicion, estado, costo_centavos) values ('${e.equipoId}','${e.centroId}','U-2','nuevo','perdida',1)`,
    unidad_costo_no_negativo: `insert into unidad (producto_id, sucursal_id, identificador, condicion, costo_centavos) values ('${e.equipoId}','${e.centroId}','U-3','nuevo',-1)`,
    existencia_cantidad_no_negativa: `insert into existencia (producto_id, sucursal_id, cantidad) values ('${e.accesorioId}','${e.centroId}',-1)`,
    existencia_reservada_no_negativa: `insert into existencia (producto_id, sucursal_id, cantidad, reservada) values ('${e.accesorioId}','${e.centroId}',5,-1)`,
    existencia_reservada_cabe_en_cantidad: `insert into existencia (producto_id, sucursal_id, cantidad, reservada) values ('${e.accesorioId}','${e.centroId}',5,6)`,
    movimiento_tipo_valido: `insert into movimiento_inventario (tipo, producto_id, sucursal_id, cantidad) values ('robo','${e.accesorioId}','${e.centroId}',1)`,
    movimiento_cantidad_distinta_de_cero: `insert into movimiento_inventario (tipo, producto_id, sucursal_id, cantidad) values ('ajuste','${e.accesorioId}','${e.centroId}',0)`,
    movimiento_signo_coherente: `insert into movimiento_inventario (tipo, producto_id, sucursal_id, cantidad) values ('entrada','${e.accesorioId}','${e.centroId}',-3)`,
    pedido_linea_cantidad_positiva: `insert into pedido_linea (pedido_id, producto_id, cantidad, precio_centavos, costo_centavos) values ('${PEDIDO}','${e.accesorioId}',0,1,1)`,
    pedido_linea_unidad_es_una: `insert into pedido_linea (pedido_id, producto_id, unidad_id, cantidad, precio_centavos, costo_centavos) values ('${PEDIDO}','${e.equipoId}','${UNIDAD}',2,1,1)`,
    reserva_estado_valido: `insert into reserva (producto_id, sucursal_id, pedido_linea_id, cantidad, estado) values ('${e.accesorioId}','${e.centroId}','${LINEA}',1,'dormida')`,
    reserva_cantidad_positiva: `insert into reserva (producto_id, sucursal_id, pedido_linea_id, cantidad) values ('${e.accesorioId}','${e.centroId}','${LINEA}',0)`,
    reserva_unidad_es_una: `insert into reserva (producto_id, sucursal_id, pedido_linea_id, unidad_id, cantidad) values ('${e.equipoId}','${e.centroId}','${LINEA}','${UNIDAD}',2)`,
    transicion_entidad_valida: `insert into transicion_de_estado (entidad, entidad_id, a) values ('factura', gen_random_uuid(), 'x')`,
    carga_inicial_estado_valido: `insert into carga_inicial (nombre_archivo, huella_archivo, huella_contenido, estado, subida_por_id) values ('x.xlsx','h1','c1','revisada','${e.usuarioId}')`,
    carga_inicial_fila_resultado_valido: `with c as (insert into carga_inicial (nombre_archivo, huella_archivo, huella_contenido, subida_por_id) values ('x.xlsx','h2','c2','${e.usuarioId}') returning id) insert into carga_inicial_fila (carga_id, hoja, numero, datos_originales, resultado) select id, 'H', 1, '{}', 'rara' from c`,
    corrida_agente_valores_no_negativos: `insert into corrida_agente (tokens_de_entrada, motivo_sin_ia) values (-1, 'x')`,
    corrida_agente_sin_ia_con_motivo: `insert into corrida_agente (uso_ia) values (false)`,
    propuesta_agente_tipo_valido: `insert into propuesta_agente (corrida_id, tipo, clave, datos, explicacion, propuesta_por_id, vence_en) values ('${CORRIDA}','robo','k','{}','x','${e.usuarioId}', now())`,
    propuesta_agente_estado_valido: `insert into propuesta_agente (corrida_id, tipo, estado, clave, datos, explicacion, propuesta_por_id, vence_en) values ('${CORRIDA}','aviso','dormida','k','{}','x','${e.usuarioId}', now())`,
    propuesta_agente_decision_registrada: `insert into propuesta_agente (corrida_id, tipo, estado, clave, datos, explicacion, propuesta_por_id, vence_en) values ('${CORRIDA}','aviso','aprobada','k','{}','x','${e.usuarioId}', now())`,
    propuesta_agente_fallo_con_motivo: `insert into propuesta_agente (corrida_id, tipo, estado, clave, datos, explicacion, propuesta_por_id, vence_en) values ('${CORRIDA}','aviso','fallida','k','{}','x','${e.usuarioId}', now())`,
    orden_de_compra_estado_valido: `insert into orden_de_compra (proveedor_id, producto_id, sucursal_id, cantidad, costo_unitario_centavos, costo_estimado_centavos, estado, fecha_esperada, creada_por_id) values ('${e.proveedorId}','${e.accesorioId}','${e.centroId}',1,1,1,'perdida',now(),'${e.usuarioId}')`,
    orden_de_compra_cantidad_positiva: `insert into orden_de_compra (proveedor_id, producto_id, sucursal_id, cantidad, costo_unitario_centavos, costo_estimado_centavos, fecha_esperada, creada_por_id) values ('${e.proveedorId}','${e.accesorioId}','${e.centroId}',0,1,1,now(),'${e.usuarioId}')`,
    orden_de_compra_costos_no_negativos: `insert into orden_de_compra (proveedor_id, producto_id, sucursal_id, cantidad, costo_unitario_centavos, costo_estimado_centavos, fecha_esperada, creada_por_id) values ('${e.proveedorId}','${e.accesorioId}','${e.centroId}',1,-1,1,now(),'${e.usuarioId}')`,
    orden_de_compra_recibida_con_fecha: `insert into orden_de_compra (proveedor_id, producto_id, sucursal_id, cantidad, costo_unitario_centavos, costo_estimado_centavos, estado, fecha_esperada, creada_por_id) values ('${e.proveedorId}','${e.accesorioId}','${e.centroId}',1,1,1,'recibida',now(),'${e.usuarioId}')`,
    regla_de_reorden_un_solo_alcance: `insert into regla_de_reorden (dias_de_entrega_proveedor) values (3)`,
    regla_de_reorden_valores_validos: `insert into regla_de_reorden (producto_id, dias_de_entrega_proveedor) values ('${e.accesorioId}', 0)`,
  };
}

const PEDIDO = "00000000-0000-0000-0000-0000000000a1";
const UNIDAD = "00000000-0000-0000-0000-0000000000b1";
const LINEA = "00000000-0000-0000-0000-0000000000c1";
const CORRIDA = "00000000-0000-0000-0000-0000000000d1";

async function prepararFilasAuxiliares() {
  await conexion.unsafe(`insert into corrida_agente (id, motivo_sin_ia) values ('${CORRIDA}','prueba')`);
  await conexion.unsafe(
    `insert into pedido (id, codigo, sucursal_id, cliente_nombre, estado) values ('${PEDIDO}','P-1','${e.centroId}','Cliente Uno','reservado')`,
  );
  await conexion.unsafe(
    `insert into unidad (id, producto_id, sucursal_id, identificador, condicion, costo_centavos) values ('${UNIDAD}','${e.equipoId}','${e.centroId}','AUX-1','nuevo',100)`,
  );
  await conexion.unsafe(
    `insert into pedido_linea (id, pedido_id, producto_id, cantidad, precio_centavos, costo_centavos) values ('${LINEA}','${PEDIDO}','${e.accesorioId}',1,1,1)`,
  );
}

describe("restricciones CHECK de la base", () => {
  it("cada restricción CHECK de la base tiene una prueba que la dispara", async () => {
    const filas = await db.execute<{ conname: string }>(
      sql`select conname from pg_constraint where contype = 'c' and connamespace = 'public'::regnamespace order by conname`,
    );
    const enBase = [...filas].map((fila) => fila.conname);
    await prepararFilasAuxiliares();
    expect(Object.keys(invalidos()).sort()).toEqual(enBase);
  });

  it("cada CHECK rechaza un valor inválido y lo hace con su propio nombre", async () => {
    await prepararFilasAuxiliares();
    for (const [nombre, consulta] of Object.entries(invalidos())) {
      const aceptadas = nombre === "movimiento_tipo_valido" ? [nombre, "movimiento_signo_coherente"] : [nombre];
      expect(aceptadas, nombre).toContain(await restriccionQueRechaza(consulta));
    }
  });
});

describe("índice de reserva única por unidad", () => {
  it("no permite dos reservas activas de la misma unidad, pero sí una liberada y otra activa", async () => {
    await prepararFilasAuxiliares();
    const insertar = (estado: string) =>
      `insert into reserva (producto_id, sucursal_id, pedido_linea_id, unidad_id, cantidad, estado) values ('${e.equipoId}','${e.centroId}','${LINEA}','${UNIDAD}',1,'${estado}')`;
    await conexion.unsafe(insertar("activa"));
    expect(await restriccionQueRechaza(insertar("activa"))).toBe("reserva_una_activa_por_unidad");
    await conexion.unsafe(insertar("liberada"));
    await conexion.unsafe(`update reserva set estado = 'liberada' where estado = 'activa'`);
    await conexion.unsafe(insertar("activa"));
  });
});
