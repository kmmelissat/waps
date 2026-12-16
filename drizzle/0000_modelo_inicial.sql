CREATE TABLE "campo_definicion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"categoria_id" uuid NOT NULL,
	"clave" text NOT NULL,
	"etiqueta" text NOT NULL,
	"tipo" text NOT NULL,
	"obligatorio" boolean DEFAULT false NOT NULL,
	"unico" boolean DEFAULT false NOT NULL,
	"opciones" jsonb,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campo_definicion_tipo_valido" CHECK ("campo_definicion"."tipo" in ('texto', 'numero', 'opcion', 'fecha'))
);
--> statement-breakpoint
CREATE TABLE "categoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"rastreo" text NOT NULL,
	"etiqueta_identificador" text,
	"validacion_identificador" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categoria_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "categoria_rastreo_valido" CHECK ("categoria"."rastreo" in ('por_unidad', 'por_cantidad')),
	CONSTRAINT "categoria_identificador_coherente" CHECK (("categoria"."rastreo" = 'por_unidad') = ("categoria"."etiqueta_identificador" is not null))
);
--> statement-breakpoint
CREATE TABLE "comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"moneda" text DEFAULT 'USD' NOT NULL,
	"localidad" text NOT NULL,
	"zona_horaria" text NOT NULL,
	"configuracion" jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entrega" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pedido_id" uuid NOT NULL,
	"repartidor_id" uuid,
	"direccion" text NOT NULL,
	"estado" text NOT NULL,
	"token_de_seguimiento" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entrega_pedido_id_unique" UNIQUE("pedido_id"),
	CONSTRAINT "entrega_token_de_seguimiento_unique" UNIQUE("token_de_seguimiento")
);
--> statement-breakpoint
CREATE TABLE "existencia" (
	"producto_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"cantidad" integer DEFAULT 0 NOT NULL,
	"reservada" integer DEFAULT 0 NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "existencia_producto_id_sucursal_id_pk" PRIMARY KEY("producto_id","sucursal_id"),
	CONSTRAINT "existencia_cantidad_no_negativa" CHECK ("existencia"."cantidad" >= 0),
	CONSTRAINT "existencia_reservada_no_negativa" CHECK ("existencia"."reservada" >= 0),
	CONSTRAINT "existencia_reservada_cabe_en_cantidad" CHECK ("existencia"."reservada" <= "existencia"."cantidad")
);
--> statement-breakpoint
CREATE TABLE "movimiento_inventario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"producto_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"unidad_id" uuid,
	"cantidad" integer NOT NULL,
	"costo_unitario_centavos" integer,
	"traslado_id" uuid,
	"motivo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimiento_tipo_valido" CHECK ("movimiento_inventario"."tipo" in ('entrada', 'salida', 'traslado_salida', 'traslado_entrada', 'ajuste')),
	CONSTRAINT "movimiento_cantidad_distinta_de_cero" CHECK ("movimiento_inventario"."cantidad" <> 0),
	CONSTRAINT "movimiento_signo_coherente" CHECK (("movimiento_inventario"."tipo" in ('entrada', 'traslado_entrada') and "movimiento_inventario"."cantidad" > 0)
        or ("movimiento_inventario"."tipo" in ('salida', 'traslado_salida') and "movimiento_inventario"."cantidad" < 0)
        or "movimiento_inventario"."tipo" = 'ajuste')
);
--> statement-breakpoint
CREATE TABLE "pedido" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"cliente_nombre" text NOT NULL,
	"cliente_telefono" text,
	"estado" text NOT NULL,
	"creado_por_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pedido_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "pedido_linea" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pedido_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"unidad_id" uuid,
	"cantidad" integer NOT NULL,
	"precio_centavos" integer NOT NULL,
	"costo_centavos" integer NOT NULL,
	CONSTRAINT "pedido_linea_cantidad_positiva" CHECK ("pedido_linea"."cantidad" > 0),
	CONSTRAINT "pedido_linea_unidad_es_una" CHECK ("pedido_linea"."unidad_id" is null or "pedido_linea"."cantidad" = 1)
);
--> statement-breakpoint
CREATE TABLE "producto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"categoria_id" uuid NOT NULL,
	"proveedor_id" uuid,
	"sku" text NOT NULL,
	"nombre" text NOT NULL,
	"atributos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"precio_centavos" integer NOT NULL,
	"costo_promedio_centavos" integer DEFAULT 0 NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producto_sku_unique" UNIQUE("sku"),
	CONSTRAINT "producto_precio_no_negativo" CHECK ("producto"."precio_centavos" >= 0),
	CONSTRAINT "producto_costo_no_negativo" CHECK ("producto"."costo_promedio_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "proveedor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"dias_de_entrega" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proveedor_dias_positivos" CHECK ("proveedor"."dias_de_entrega" > 0)
);
--> statement-breakpoint
CREATE TABLE "regla_de_reorden" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid,
	"categoria_id" uuid,
	"dias_de_entrega_proveedor" integer NOT NULL,
	"reserva" integer DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "regla_de_reorden_un_solo_alcance" CHECK (("regla_de_reorden"."producto_id" is null) <> ("regla_de_reorden"."categoria_id" is null)),
	CONSTRAINT "regla_de_reorden_valores_validos" CHECK ("regla_de_reorden"."dias_de_entrega_proveedor" > 0 and "regla_de_reorden"."reserva" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reserva" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"unidad_id" uuid,
	"pedido_linea_id" uuid,
	"cantidad" integer NOT NULL,
	"estado" text DEFAULT 'activa' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reserva_estado_valido" CHECK ("reserva"."estado" in ('activa', 'liberada', 'consumida')),
	CONSTRAINT "reserva_cantidad_positiva" CHECK ("reserva"."cantidad" > 0),
	CONSTRAINT "reserva_unidad_es_una" CHECK ("reserva"."unidad_id" is null or "reserva"."cantidad" = 1)
);
--> statement-breakpoint
CREATE TABLE "sucursal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sucursal_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "transicion_de_estado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entidad" text NOT NULL,
	"entidad_id" uuid NOT NULL,
	"de" text,
	"a" text NOT NULL,
	"usuario_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transicion_entidad_valida" CHECK ("transicion_de_estado"."entidad" in ('pedido', 'entrega'))
);
--> statement-breakpoint
CREATE TABLE "unidad" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"identificador" text NOT NULL,
	"condicion" text NOT NULL,
	"estado" text DEFAULT 'disponible' NOT NULL,
	"costo_centavos" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unidad_identificador_unique" UNIQUE("identificador"),
	CONSTRAINT "unidad_condicion_valida" CHECK ("unidad"."condicion" in ('nuevo', 'usado')),
	CONSTRAINT "unidad_estado_valido" CHECK ("unidad"."estado" in ('disponible', 'reservada', 'vendida', 'baja')),
	CONSTRAINT "unidad_costo_no_negativo" CHECK ("unidad"."costo_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"correo" text NOT NULL,
	"clave_hash" text NOT NULL,
	"rol" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_correo_unique" UNIQUE("correo"),
	CONSTRAINT "usuario_rol_valido" CHECK ("usuario"."rol" in ('dueno', 'sucursal', 'repartidor'))
);
--> statement-breakpoint
CREATE TABLE "usuario_sucursal" (
	"usuario_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	CONSTRAINT "usuario_sucursal_usuario_id_sucursal_id_pk" PRIMARY KEY("usuario_id","sucursal_id")
);
--> statement-breakpoint
ALTER TABLE "campo_definicion" ADD CONSTRAINT "campo_definicion_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categoria"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_pedido_id_pedido_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedido"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entrega" ADD CONSTRAINT "entrega_repartidor_id_usuario_id_fk" FOREIGN KEY ("repartidor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "existencia" ADD CONSTRAINT "existencia_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "existencia" ADD CONSTRAINT "existencia_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_unidad_id_unidad_id_fk" FOREIGN KEY ("unidad_id") REFERENCES "public"."unidad"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_creado_por_id_usuario_id_fk" FOREIGN KEY ("creado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_linea" ADD CONSTRAINT "pedido_linea_pedido_id_pedido_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedido"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_linea" ADD CONSTRAINT "pedido_linea_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_linea" ADD CONSTRAINT "pedido_linea_unidad_id_unidad_id_fk" FOREIGN KEY ("unidad_id") REFERENCES "public"."unidad"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producto" ADD CONSTRAINT "producto_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categoria"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producto" ADD CONSTRAINT "producto_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regla_de_reorden" ADD CONSTRAINT "regla_de_reorden_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "regla_de_reorden" ADD CONSTRAINT "regla_de_reorden_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categoria"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_unidad_id_unidad_id_fk" FOREIGN KEY ("unidad_id") REFERENCES "public"."unidad"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_pedido_linea_id_pedido_linea_id_fk" FOREIGN KEY ("pedido_linea_id") REFERENCES "public"."pedido_linea"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transicion_de_estado" ADD CONSTRAINT "transicion_de_estado_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unidad" ADD CONSTRAINT "unidad_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unidad" ADD CONSTRAINT "unidad_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_sucursal" ADD CONSTRAINT "usuario_sucursal_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_sucursal" ADD CONSTRAINT "usuario_sucursal_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "campo_definicion_clave_por_categoria" ON "campo_definicion" USING btree ("categoria_id","clave");--> statement-breakpoint
CREATE INDEX "movimiento_producto_sucursal" ON "movimiento_inventario" USING btree ("producto_id","sucursal_id");--> statement-breakpoint
CREATE INDEX "pedido_sucursal_estado" ON "pedido" USING btree ("sucursal_id","estado");--> statement-breakpoint
CREATE UNIQUE INDEX "reserva_una_activa_por_unidad" ON "reserva" USING btree ("unidad_id") WHERE "reserva"."estado" = 'activa' and "reserva"."unidad_id" is not null;--> statement-breakpoint
CREATE INDEX "transicion_entidad" ON "transicion_de_estado" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "unidad_producto_sucursal" ON "unidad" USING btree ("producto_id","sucursal_id","estado");