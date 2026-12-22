CREATE TABLE "producto_foto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"producto_id" uuid NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"tipo" text NOT NULL,
	"contenido" "bytea" NOT NULL,
	"tamano" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producto_foto_tipo_valido" CHECK ("producto_foto"."tipo" in ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "producto_foto_tamano_positivo" CHECK ("producto_foto"."tamano" > 0)
);
--> statement-breakpoint
ALTER TABLE "producto" ADD COLUMN "descripcion" text;--> statement-breakpoint
ALTER TABLE "producto_foto" ADD CONSTRAINT "producto_foto_producto_id_producto_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."producto"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "producto_foto_producto_orden" ON "producto_foto" USING btree ("producto_id","orden");