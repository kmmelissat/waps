CREATE TABLE "corrida_agente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inicio" timestamp with time zone DEFAULT now() NOT NULL,
	"fin" timestamp with time zone,
	"completa" boolean,
	"llamadas_al_modelo" integer DEFAULT 0 NOT NULL,
	"llamadas_a_herramientas" integer DEFAULT 0 NOT NULL,
	"tokens_de_entrada" integer DEFAULT 0 NOT NULL,
	"tokens_de_salida" integer DEFAULT 0 NOT NULL,
	"costo_centavos" integer DEFAULT 0 NOT NULL,
	"uso_ia" boolean DEFAULT false NOT NULL,
	"motivo_sin_ia" text,
	CONSTRAINT "corrida_agente_valores_no_negativos" CHECK ("corrida_agente"."llamadas_al_modelo" >= 0 and "corrida_agente"."llamadas_a_herramientas" >= 0 and "corrida_agente"."tokens_de_entrada" >= 0 and "corrida_agente"."tokens_de_salida" >= 0 and "corrida_agente"."costo_centavos" >= 0),
	CONSTRAINT "corrida_agente_sin_ia_con_motivo" CHECK ("corrida_agente"."uso_ia" or "corrida_agente"."motivo_sin_ia" is not null)
);
--> statement-breakpoint
CREATE TABLE "orden_de_compra" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"propuesta_id" uuid,
	"proveedor_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"sucursal_id" uuid NOT NULL,
	"cantidad" integer NOT NULL,
	"costo_unitario_centavos" integer NOT NULL,
	"costo_estimado_centavos" integer NOT NULL,
	"estado" text DEFAULT 'pedida' NOT NULL,
	"fecha_esperada" timestamp with time zone NOT NULL,
	"recibida_en" timestamp with time zone,
	"creada_por_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orden_de_compra_propuesta_id_unique" UNIQUE("propuesta_id"),
	CONSTRAINT "orden_de_compra_estado_valido" CHECK ("orden_de_compra"."estado" in ('pedida', 'recibida', 'cancelada')),
	CONSTRAINT "orden_de_compra_cantidad_positiva" CHECK ("orden_de_compra"."cantidad" > 0),
	CONSTRAINT "orden_de_compra_costos_no_negativos" CHECK ("orden_de_compra"."costo_unitario_centavos" >= 0 and "orden_de_compra"."costo_estimado_centavos" >= 0),
	CONSTRAINT "orden_de_compra_recibida_con_fecha" CHECK (("orden_de_compra"."estado" = 'recibida') = ("orden_de_compra"."recibida_en" is not null))
);
--> statement-breakpoint
CREATE TABLE "propuesta_agente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corrida_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"estado" text DEFAULT 'propuesta' NOT NULL,
	"clave" text NOT NULL,
	"datos" jsonb NOT NULL,
	"explicacion" text NOT NULL,
	"producto_id" uuid,
	"sucursal_origen_id" uuid,
	"sucursal_destino_id" uuid,
	"propuesta_por_id" uuid NOT NULL,
	"decidida_por_id" uuid,
	"decidida_en" timestamp with time zone,
	"resultado" jsonb,
	"motivo_de_fallo" text,
	"vence_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "propuesta_agente_tipo_valido" CHECK ("propuesta_agente"."tipo" in ('compra', 'traslado', 'aviso', 'cancelar_pedido', 'reasignar_entrega')),
	CONSTRAINT "propuesta_agente_estado_valido" CHECK ("propuesta_agente"."estado" in ('propuesta', 'aprobada', 'ejecutada', 'rechazada', 'vencida', 'fallida')),
	CONSTRAINT "propuesta_agente_decision_registrada" CHECK ("propuesta_agente"."estado" not in ('aprobada', 'ejecutada', 'rechazada') or ("propuesta_agente"."decidida_por_id" is not null and "propuesta_agente"."decidida_en" is not null)),
	CONSTRAINT "propuesta_agente_fallo_con_motivo" CHECK ("propuesta_agente"."estado" <> 'fallida' or "propuesta_agente"."motivo_de_fallo" is not null)
);
--> statement-breakpoint
ALTER TABLE "transicion_de_estado" DROP CONSTRAINT "transicion_entidad_valida";--> statement-breakpoint
ALTER TABLE "usuario" DROP CONSTRAINT "usuario_rol_valido";--> statement-breakpoint
ALTER TABLE "orden_de_compra" ADD CONSTRAINT "orden_de_compra_propuesta_id_propuesta_agente_id_fk" FOREIGN KEY ("propuesta_id") REFERENCES "public"."propuesta_agente"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orden_de_compra" ADD CONSTRAINT "orden_de_compra_proveedor_id_proveedor_id_fk" FOREIGN KEY ("proveedor_id") REFERENCES "public"."proveedor"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orden_de_compra" ADD CONSTRAINT "orden_de_compra_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orden_de_compra" ADD CONSTRAINT "orden_de_compra_sucursal_id_sucursal_id_fk" FOREIGN KEY ("sucursal_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orden_de_compra" ADD CONSTRAINT "orden_de_compra_creada_por_id_usuario_id_fk" FOREIGN KEY ("creada_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_corrida_id_corrida_agente_id_fk" FOREIGN KEY ("corrida_id") REFERENCES "public"."corrida_agente"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_sucursal_origen_id_sucursal_id_fk" FOREIGN KEY ("sucursal_origen_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_sucursal_destino_id_sucursal_id_fk" FOREIGN KEY ("sucursal_destino_id") REFERENCES "public"."sucursal"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_propuesta_por_id_usuario_id_fk" FOREIGN KEY ("propuesta_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "propuesta_agente" ADD CONSTRAINT "propuesta_agente_decidida_por_id_usuario_id_fk" FOREIGN KEY ("decidida_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corrida_agente_inicio" ON "corrida_agente" USING btree ("inicio");--> statement-breakpoint
CREATE INDEX "orden_de_compra_producto_sucursal" ON "orden_de_compra" USING btree ("producto_id","sucursal_id","estado");--> statement-breakpoint
CREATE UNIQUE INDEX "propuesta_agente_abierta_unica" ON "propuesta_agente" USING btree ("clave") WHERE "propuesta_agente"."estado" = 'propuesta';--> statement-breakpoint
CREATE INDEX "propuesta_agente_estado" ON "propuesta_agente" USING btree ("estado","vence_en");--> statement-breakpoint
CREATE INDEX "propuesta_agente_corrida" ON "propuesta_agente" USING btree ("corrida_id");--> statement-breakpoint
ALTER TABLE "transicion_de_estado" ADD CONSTRAINT "transicion_entidad_valida" CHECK ("transicion_de_estado"."entidad" in ('pedido', 'entrega', 'carga', 'propuesta', 'orden_de_compra'));--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_rol_valido" CHECK ("usuario"."rol" in ('dueno', 'sucursal', 'repartidor', 'agente'));