CREATE TABLE "ajustes_comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clave" text DEFAULT 'principal' NOT NULL,
	"ajustes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actualizado_por_id" uuid,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ajustes_comercio_clave_unique" UNIQUE("clave"),
	CONSTRAINT "ajustes_comercio_clave_principal" CHECK ("ajustes_comercio"."clave" = 'principal')
);
--> statement-breakpoint
ALTER TABLE "producto" ADD COLUMN "colores" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "producto" ADD COLUMN "especificaciones" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "producto_foto" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "ajustes_comercio" ADD CONSTRAINT "ajustes_comercio_actualizado_por_id_usuario_id_fk" FOREIGN KEY ("actualizado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;