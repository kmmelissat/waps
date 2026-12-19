CREATE TABLE "carga_inicial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre_archivo" text NOT NULL,
	"huella_archivo" text NOT NULL,
	"huella_contenido" text NOT NULL,
	"estado" text DEFAULT 'borrador' NOT NULL,
	"subida_por_id" uuid NOT NULL,
	"resumen" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"aplicado_en" timestamp with time zone,
	CONSTRAINT "carga_inicial_estado_valido" CHECK ("carga_inicial"."estado" in ('borrador', 'aplicada', 'descartada'))
);
--> statement-breakpoint
CREATE TABLE "carga_inicial_fila" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"carga_id" uuid NOT NULL,
	"hoja" text NOT NULL,
	"numero" integer NOT NULL,
	"datos_originales" jsonb NOT NULL,
	"resultado" text NOT NULL,
	"problemas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"unidad_id" uuid,
	"movimiento_id" uuid,
	CONSTRAINT "carga_inicial_fila_resultado_valido" CHECK ("carga_inicial_fila"."resultado" in ('lista', 'aviso', 'error', 'por_confirmar', 'ignorada'))
);
--> statement-breakpoint
ALTER TABLE "transicion_de_estado" DROP CONSTRAINT "transicion_entidad_valida";--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD COLUMN "carga_id" uuid;--> statement-breakpoint
ALTER TABLE "unidad" ADD COLUMN "grado" text;--> statement-breakpoint
ALTER TABLE "carga_inicial" ADD CONSTRAINT "carga_inicial_subida_por_id_usuario_id_fk" FOREIGN KEY ("subida_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carga_inicial_fila" ADD CONSTRAINT "carga_inicial_fila_carga_id_carga_inicial_id_fk" FOREIGN KEY ("carga_id") REFERENCES "public"."carga_inicial"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carga_inicial_fila" ADD CONSTRAINT "carga_inicial_fila_unidad_id_unidad_id_fk" FOREIGN KEY ("unidad_id") REFERENCES "public"."unidad"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carga_inicial_fila" ADD CONSTRAINT "carga_inicial_fila_movimiento_id_movimiento_inventario_id_fk" FOREIGN KEY ("movimiento_id") REFERENCES "public"."movimiento_inventario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "carga_inicial_huella_archivo_aplicada" ON "carga_inicial" USING btree ("huella_archivo") WHERE "carga_inicial"."estado" = 'aplicada';--> statement-breakpoint
CREATE UNIQUE INDEX "carga_inicial_huella_contenido_aplicada" ON "carga_inicial" USING btree ("huella_contenido") WHERE "carga_inicial"."estado" = 'aplicada';--> statement-breakpoint
CREATE INDEX "carga_inicial_fila_carga" ON "carga_inicial_fila" USING btree ("carga_id");--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_carga_id_carga_inicial_id_fk" FOREIGN KEY ("carga_id") REFERENCES "public"."carga_inicial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimiento_carga" ON "movimiento_inventario" USING btree ("carga_id");--> statement-breakpoint
ALTER TABLE "transicion_de_estado" ADD CONSTRAINT "transicion_entidad_valida" CHECK ("transicion_de_estado"."entidad" in ('pedido', 'entrega', 'carga'));