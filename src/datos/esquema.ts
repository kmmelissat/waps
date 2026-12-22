import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { canalesDePedidoInterno, formasDePago } from "@/config/pedido-interno";
import { condiciones, rolesGuardados, tiposDeRastreo } from "@/dominio/tipos";

const marcasDeTiempo = {
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
};

const id = () => uuid("id").primaryKey().defaultRandom();

function valoresPermitidos(columna: AnyPgColumn, valores: readonly string[]): SQL {
  const lista = sql.raw(valores.map((valor) => `'${valor}'`).join(", "));
  return sql`${columna} in (${lista})`;
}

export const tiposDeMovimiento = [
  "entrada",
  "salida",
  "traslado_salida",
  "traslado_entrada",
  "ajuste",
] as const;
export const estadosDeUnidad = ["disponible", "reservada", "vendida", "baja"] as const;
export const estadosDeReserva = ["activa", "liberada", "consumida"] as const;
export type EstadoDeUnidad = (typeof estadosDeUnidad)[number];
export type EstadoDeReserva = (typeof estadosDeReserva)[number];
export const tiposDeCampo = ["texto", "numero", "opcion", "fecha"] as const;
export const estadosDeCargaInicial = ["borrador", "aplicada", "descartada"] as const;
export const resultadosDeFilaDeCarga = ["lista", "aviso", "error", "por_confirmar", "ignorada"] as const;
export const entidadesConHistorial = ["pedido", "entrega", "carga", "propuesta", "orden_de_compra"] as const;
export const tiposDePropuesta = ["compra", "traslado", "aviso", "cancelar_pedido", "reasignar_entrega"] as const;
export const estadosDePropuestaGuardados = ["propuesta", "aprobada", "ejecutada", "rechazada", "vencida", "fallida"] as const;
export const estadosDeOrdenDeCompraGuardados = ["pedida", "recibida", "cancelada"] as const;

export const comercio = pgTable("comercio", {
  id: id(),
  nombre: text("nombre").notNull(),
  moneda: text("moneda").notNull().default("USD"),
  localidad: text("localidad").notNull(),
  zonaHoraria: text("zona_horaria").notNull(),
  configuracion: jsonb("configuracion").notNull(),
  ...marcasDeTiempo,
});

export const sucursal = pgTable("sucursal", {
  id: id(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  activa: boolean("activa").notNull().default(true),
  ...marcasDeTiempo,
});

export const usuario = pgTable(
  "usuario",
  {
    id: id(),
    nombre: text("nombre").notNull(),
    correo: text("correo").notNull().unique(),
    claveHash: text("clave_hash").notNull(),
    rol: text("rol").notNull(),
    activo: boolean("activo").notNull().default(true),
    ...marcasDeTiempo,
  },
  (tabla) => [check("usuario_rol_valido", valoresPermitidos(tabla.rol, rolesGuardados))],
);

export const usuarioSucursal = pgTable(
  "usuario_sucursal",
  {
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuario.id, { onDelete: "cascade" }),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id, { onDelete: "cascade" }),
  },
  (tabla) => [primaryKey({ columns: [tabla.usuarioId, tabla.sucursalId] })],
);

export const proveedor = pgTable(
  "proveedor",
  {
    id: id(),
    nombre: text("nombre").notNull(),
    diasDeEntrega: integer("dias_de_entrega").notNull(),
    ...marcasDeTiempo,
  },
  (tabla) => [check("proveedor_dias_positivos", sql`${tabla.diasDeEntrega} > 0`)],
);

export const categoria = pgTable(
  "categoria",
  {
    id: id(),
    codigo: text("codigo").notNull().unique(),
    nombre: text("nombre").notNull(),
    rastreo: text("rastreo").notNull(),
    etiquetaIdentificador: text("etiqueta_identificador"),
    validacionIdentificador: text("validacion_identificador"),
    ...marcasDeTiempo,
  },
  (tabla) => [
    check("categoria_rastreo_valido", valoresPermitidos(tabla.rastreo, tiposDeRastreo)),
    check(
      "categoria_identificador_coherente",
      sql`(${tabla.rastreo} = 'por_unidad') = (${tabla.etiquetaIdentificador} is not null)`,
    ),
  ],
);

export const campoDefinicion = pgTable(
  "campo_definicion",
  {
    id: id(),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoria.id, { onDelete: "cascade" }),
    clave: text("clave").notNull(),
    etiqueta: text("etiqueta").notNull(),
    tipo: text("tipo").notNull(),
    obligatorio: boolean("obligatorio").notNull().default(false),
    unico: boolean("unico").notNull().default(false),
    opciones: jsonb("opciones"),
    ...marcasDeTiempo,
  },
  (tabla) => [
    uniqueIndex("campo_definicion_clave_por_categoria").on(tabla.categoriaId, tabla.clave),
    check("campo_definicion_tipo_valido", valoresPermitidos(tabla.tipo, tiposDeCampo)),
  ],
);

export const producto = pgTable(
  "producto",
  {
    id: id(),
    categoriaId: uuid("categoria_id")
      .notNull()
      .references(() => categoria.id),
    proveedorId: uuid("proveedor_id").references(() => proveedor.id),
    sku: text("sku").notNull().unique(),
    nombre: text("nombre").notNull(),
    atributos: jsonb("atributos").notNull().default({}),
    descripcion: text("descripcion"),
    colores: jsonb("colores").notNull().default([]),
    especificaciones: jsonb("especificaciones").notNull().default([]),
    precioCentavos: integer("precio_centavos").notNull(),
    costoPromedioCentavos: integer("costo_promedio_centavos").notNull().default(0),
    activo: boolean("activo").notNull().default(true),
    ...marcasDeTiempo,
  },
  (tabla) => [
    check("producto_precio_no_negativo", sql`${tabla.precioCentavos} >= 0`),
    check("producto_costo_no_negativo", sql`${tabla.costoPromedioCentavos} >= 0`),
  ],
);

const bytes = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const productoFoto = pgTable(
  "producto_foto",
  {
    id: id(),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id, { onDelete: "cascade" }),
    orden: integer("orden").notNull().default(0),
    color: text("color"),
    tipo: text("tipo").notNull(),
    contenido: bytes("contenido").notNull(),
    tamano: integer("tamano").notNull(),
    ...marcasDeTiempo,
  },
  (tabla) => [
    index("producto_foto_producto_orden").on(tabla.productoId, tabla.orden),
    check("producto_foto_tipo_valido", sql`${tabla.tipo} in ('image/jpeg', 'image/png', 'image/webp')`),
    check("producto_foto_tamano_positivo", sql`${tabla.tamano} > 0`),
  ],
);

export const unidad = pgTable(
  "unidad",
  {
    id: id(),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    identificador: text("identificador").notNull().unique(),
    condicion: text("condicion").notNull(),
    estado: text("estado").$type<EstadoDeUnidad>().notNull().default("disponible"),
    grado: text("grado"),
    costoCentavos: integer("costo_centavos").notNull(),
    ...marcasDeTiempo,
  },
  (tabla) => [
    index("unidad_producto_sucursal").on(tabla.productoId, tabla.sucursalId, tabla.estado),
    check("unidad_condicion_valida", valoresPermitidos(tabla.condicion, condiciones)),
    check("unidad_estado_valido", valoresPermitidos(tabla.estado, estadosDeUnidad)),
    check("unidad_costo_no_negativo", sql`${tabla.costoCentavos} >= 0`),
  ],
);

export const existencia = pgTable(
  "existencia",
  {
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    cantidad: integer("cantidad").notNull().default(0),
    reservada: integer("reservada").notNull().default(0),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    primaryKey({ columns: [tabla.productoId, tabla.sucursalId] }),
    check("existencia_cantidad_no_negativa", sql`${tabla.cantidad} >= 0`),
    check("existencia_reservada_no_negativa", sql`${tabla.reservada} >= 0`),
    check("existencia_reservada_cabe_en_cantidad", sql`${tabla.reservada} <= ${tabla.cantidad}`),
  ],
);

export const movimientoInventario = pgTable(
  "movimiento_inventario",
  {
    id: id(),
    tipo: text("tipo").notNull(),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    unidadId: uuid("unidad_id").references(() => unidad.id),
    cantidad: integer("cantidad").notNull(),
    costoUnitarioCentavos: integer("costo_unitario_centavos"),
    trasladoId: uuid("traslado_id"),
    cargaId: uuid("carga_id").references(() => cargaInicial.id),
    pedidoId: uuid("pedido_id").references(() => pedido.id),
    motivo: text("motivo"),
    usuarioId: uuid("usuario_id").references(() => usuario.id),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    index("movimiento_producto_sucursal").on(tabla.productoId, tabla.sucursalId),
    index("movimiento_carga").on(tabla.cargaId),
    index("movimiento_creado_en").on(tabla.creadoEn),
    check("movimiento_tipo_valido", valoresPermitidos(tabla.tipo, tiposDeMovimiento)),
    check("movimiento_cantidad_distinta_de_cero", sql`${tabla.cantidad} <> 0`),
    check(
      "movimiento_signo_coherente",
      sql`(${tabla.tipo} in ('entrada', 'traslado_entrada') and ${tabla.cantidad} > 0)
        or (${tabla.tipo} in ('salida', 'traslado_salida') and ${tabla.cantidad} < 0)
        or ${tabla.tipo} = 'ajuste'`,
    ),
  ],
);

export const pedido = pgTable(
  "pedido",
  {
    id: id(),
    codigo: text("codigo").notNull().unique(),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    clienteNombre: text("cliente_nombre").notNull(),
    clienteTelefono: text("cliente_telefono"),
    estado: text("estado").notNull(),
    creadoPorId: uuid("creado_por_id").references(() => usuario.id),
    tokenDeSeguimiento: text("token_de_seguimiento").unique(),
    claveDeCreacion: text("clave_de_creacion").unique(),
    canal: text("canal"),
    formaDePago: text("forma_de_pago"),
    descuentoCentavos: integer("descuento_centavos").notNull().default(0),
    motivoDeDescuento: text("motivo_de_descuento"),
    ...marcasDeTiempo,
  },
  (tabla) => [
    index("pedido_sucursal_estado").on(tabla.sucursalId, tabla.estado),
    check("pedido_descuento_no_negativo", sql`${tabla.descuentoCentavos} >= 0`),
    check("pedido_descuento_con_motivo", sql`${tabla.descuentoCentavos} = 0 or length(trim(coalesce(${tabla.motivoDeDescuento}, ''))) > 0`),
    check("pedido_canal_valido", sql`${tabla.canal} is null or ${valoresPermitidos(tabla.canal, canalesDePedidoInterno)}`),
    check("pedido_forma_de_pago_valida", sql`${tabla.formaDePago} is null or ${valoresPermitidos(tabla.formaDePago, formasDePago)}`),
  ],
);

export const pedidoLinea = pgTable(
  "pedido_linea",
  {
    id: id(),
    pedidoId: uuid("pedido_id")
      .notNull()
      .references(() => pedido.id, { onDelete: "cascade" }),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    unidadId: uuid("unidad_id").references(() => unidad.id),
    cantidad: integer("cantidad").notNull(),
    precioCentavos: integer("precio_centavos").notNull(),
    costoCentavos: integer("costo_centavos").notNull(),
  },
  (tabla) => [
    check("pedido_linea_cantidad_positiva", sql`${tabla.cantidad} > 0`),
    check("pedido_linea_unidad_es_una", sql`${tabla.unidadId} is null or ${tabla.cantidad} = 1`),
  ],
);

export const reserva = pgTable(
  "reserva",
  {
    id: id(),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    unidadId: uuid("unidad_id").references(() => unidad.id),
    pedidoLineaId: uuid("pedido_linea_id")
      .notNull()
      .references(() => pedidoLinea.id),
    cantidad: integer("cantidad").notNull(),
    estado: text("estado").$type<EstadoDeReserva>().notNull().default("activa"),
    ...marcasDeTiempo,
  },
  (tabla) => [
    uniqueIndex("reserva_una_activa_por_unidad")
      .on(tabla.unidadId)
      .where(sql`${tabla.estado} = 'activa' and ${tabla.unidadId} is not null`),
    check("reserva_estado_valido", valoresPermitidos(tabla.estado, estadosDeReserva)),
    check("reserva_cantidad_positiva", sql`${tabla.cantidad} > 0`),
    check("reserva_unidad_es_una", sql`${tabla.unidadId} is null or ${tabla.cantidad} = 1`),
  ],
);

export const entrega = pgTable("entrega", {
  id: id(),
  pedidoId: uuid("pedido_id")
    .notNull()
    .unique()
    .references(() => pedido.id),
  repartidorId: uuid("repartidor_id").references(() => usuario.id),
  direccion: text("direccion").notNull(),
  referencia: text("referencia"),
  estado: text("estado").notNull(),
  tokenDeSeguimiento: text("token_de_seguimiento").notNull().unique(),
  ...marcasDeTiempo,
});

export const transicionDeEstado = pgTable(
  "transicion_de_estado",
  {
    id: id(),
    entidad: text("entidad").notNull(),
    entidadId: uuid("entidad_id").notNull(),
    de: text("de"),
    a: text("a").notNull(),
    usuarioId: uuid("usuario_id").references(() => usuario.id),
    motivo: text("motivo"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [
    index("transicion_entidad").on(tabla.entidad, tabla.entidadId),
    check("transicion_entidad_valida", valoresPermitidos(tabla.entidad, entidadesConHistorial)),
  ],
);

export const cargaInicial = pgTable(
  "carga_inicial",
  {
    id: id(),
    nombreArchivo: text("nombre_archivo").notNull(),
    huellaArchivo: text("huella_archivo").notNull(),
    huellaContenido: text("huella_contenido").notNull(),
    estado: text("estado").notNull().default("borrador"),
    subidaPorId: uuid("subida_por_id")
      .notNull()
      .references(() => usuario.id),
    resumen: jsonb("resumen").notNull().default({}),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    aplicadoEn: timestamp("aplicado_en", { withTimezone: true }),
  },
  (tabla) => [
    check("carga_inicial_estado_valido", valoresPermitidos(tabla.estado, estadosDeCargaInicial)),
    uniqueIndex("carga_inicial_huella_archivo_aplicada").on(tabla.huellaArchivo).where(sql`${tabla.estado} = 'aplicada'`),
    uniqueIndex("carga_inicial_huella_contenido_aplicada").on(tabla.huellaContenido).where(sql`${tabla.estado} = 'aplicada'`),
  ],
);

export const cargaInicialFila = pgTable(
  "carga_inicial_fila",
  {
    id: id(),
    cargaId: uuid("carga_id")
      .notNull()
      .references(() => cargaInicial.id, { onDelete: "cascade" }),
    hoja: text("hoja").notNull(),
    numero: integer("numero").notNull(),
    datosOriginales: jsonb("datos_originales").notNull(),
    resultado: text("resultado").notNull(),
    problemas: jsonb("problemas").notNull().default([]),
    unidadId: uuid("unidad_id").references(() => unidad.id),
    movimientoId: uuid("movimiento_id").references(() => movimientoInventario.id),
  },
  (tabla) => [
    index("carga_inicial_fila_carga").on(tabla.cargaId),
    check("carga_inicial_fila_resultado_valido", valoresPermitidos(tabla.resultado, resultadosDeFilaDeCarga)),
  ],
);

export const reglaDeReorden = pgTable(
  "regla_de_reorden",
  {
    id: id(),
    productoId: uuid("producto_id").references(() => producto.id),
    categoriaId: uuid("categoria_id").references(() => categoria.id),
    diasDeEntregaProveedor: integer("dias_de_entrega_proveedor").notNull(),
    reserva: integer("reserva").notNull().default(0),
    ...marcasDeTiempo,
  },
  (tabla) => [
    check(
      "regla_de_reorden_un_solo_alcance",
      sql`(${tabla.productoId} is null) <> (${tabla.categoriaId} is null)`,
    ),
    check("regla_de_reorden_valores_validos", sql`${tabla.diasDeEntregaProveedor} > 0 and ${tabla.reserva} >= 0`),
  ],
);

export const corridaAgente = pgTable(
  "corrida_agente",
  {
    id: id(),
    inicio: timestamp("inicio", { withTimezone: true }).notNull().defaultNow(),
    fin: timestamp("fin", { withTimezone: true }),
    completa: boolean("completa"),
    llamadasAlModelo: integer("llamadas_al_modelo").notNull().default(0),
    llamadasAHerramientas: integer("llamadas_a_herramientas").notNull().default(0),
    tokensDeEntrada: integer("tokens_de_entrada").notNull().default(0),
    tokensDeSalida: integer("tokens_de_salida").notNull().default(0),
    costoCentavos: integer("costo_centavos").notNull().default(0),
    usoIa: boolean("uso_ia").notNull().default(false),
    motivoSinIa: text("motivo_sin_ia"),
  },
  (tabla) => [
    index("corrida_agente_inicio").on(tabla.inicio),
    check(
      "corrida_agente_valores_no_negativos",
      sql`${tabla.llamadasAlModelo} >= 0 and ${tabla.llamadasAHerramientas} >= 0 and ${tabla.tokensDeEntrada} >= 0 and ${tabla.tokensDeSalida} >= 0 and ${tabla.costoCentavos} >= 0`,
    ),
    check("corrida_agente_sin_ia_con_motivo", sql`${tabla.usoIa} or ${tabla.motivoSinIa} is not null`),
  ],
);

export const propuestaAgente = pgTable(
  "propuesta_agente",
  {
    id: id(),
    corridaId: uuid("corrida_id")
      .notNull()
      .references(() => corridaAgente.id),
    tipo: text("tipo").notNull(),
    estado: text("estado").notNull().default("propuesta"),
    clave: text("clave").notNull(),
    datos: jsonb("datos").notNull(),
    explicacion: text("explicacion").notNull(),
    productoId: uuid("producto_id").references(() => producto.id),
    sucursalOrigenId: uuid("sucursal_origen_id").references(() => sucursal.id),
    sucursalDestinoId: uuid("sucursal_destino_id").references(() => sucursal.id),
    propuestaPorId: uuid("propuesta_por_id")
      .notNull()
      .references(() => usuario.id),
    decididaPorId: uuid("decidida_por_id").references(() => usuario.id),
    decididaEn: timestamp("decidida_en", { withTimezone: true }),
    resultado: jsonb("resultado"),
    motivoDeFallo: text("motivo_de_fallo"),
    venceEn: timestamp("vence_en", { withTimezone: true }).notNull(),
    ...marcasDeTiempo,
  },
  (tabla) => [
    uniqueIndex("propuesta_agente_abierta_unica").on(tabla.clave).where(sql`${tabla.estado} = 'propuesta'`),
    index("propuesta_agente_estado").on(tabla.estado, tabla.venceEn),
    index("propuesta_agente_corrida").on(tabla.corridaId),
    check("propuesta_agente_tipo_valido", valoresPermitidos(tabla.tipo, tiposDePropuesta)),
    check("propuesta_agente_estado_valido", valoresPermitidos(tabla.estado, estadosDePropuestaGuardados)),
    check(
      "propuesta_agente_decision_registrada",
      sql`${tabla.estado} not in ('aprobada', 'ejecutada', 'rechazada') or (${tabla.decididaPorId} is not null and ${tabla.decididaEn} is not null)`,
    ),
    check("propuesta_agente_fallo_con_motivo", sql`${tabla.estado} <> 'fallida' or ${tabla.motivoDeFallo} is not null`),
  ],
);

export const ordenDeCompra = pgTable(
  "orden_de_compra",
  {
    id: id(),
    propuestaId: uuid("propuesta_id")
      .unique()
      .references(() => propuestaAgente.id),
    proveedorId: uuid("proveedor_id")
      .notNull()
      .references(() => proveedor.id),
    productoId: uuid("producto_id")
      .notNull()
      .references(() => producto.id),
    sucursalId: uuid("sucursal_id")
      .notNull()
      .references(() => sucursal.id),
    cantidad: integer("cantidad").notNull(),
    costoUnitarioCentavos: integer("costo_unitario_centavos").notNull(),
    costoEstimadoCentavos: integer("costo_estimado_centavos").notNull(),
    estado: text("estado").notNull().default("pedida"),
    fechaEsperada: timestamp("fecha_esperada", { withTimezone: true }).notNull(),
    recibidaEn: timestamp("recibida_en", { withTimezone: true }),
    creadaPorId: uuid("creada_por_id")
      .notNull()
      .references(() => usuario.id),
    ...marcasDeTiempo,
  },
  (tabla) => [
    index("orden_de_compra_producto_sucursal").on(tabla.productoId, tabla.sucursalId, tabla.estado),
    check("orden_de_compra_estado_valido", valoresPermitidos(tabla.estado, estadosDeOrdenDeCompraGuardados)),
    check("orden_de_compra_cantidad_positiva", sql`${tabla.cantidad} > 0`),
    check("orden_de_compra_costos_no_negativos", sql`${tabla.costoUnitarioCentavos} >= 0 and ${tabla.costoEstimadoCentavos} >= 0`),
    check("orden_de_compra_recibida_con_fecha", sql`(${tabla.estado} = 'recibida') = (${tabla.recibidaEn} is not null)`),
  ],
);

export const claveDeAjustesDelComercio = "principal";

export const ajustesComercio = pgTable(
  "ajustes_comercio",
  {
    id: id(),
    clave: text("clave").notNull().unique().default(claveDeAjustesDelComercio),
    ajustes: jsonb("ajustes").notNull().default({}),
    actualizadoPorId: uuid("actualizado_por_id").references(() => usuario.id),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (tabla) => [check("ajustes_comercio_clave_principal", sql`${tabla.clave} = 'principal'`)],
);
