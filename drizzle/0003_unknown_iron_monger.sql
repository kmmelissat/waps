ALTER TABLE "pedido" ADD COLUMN "token_de_seguimiento" text;--> statement-breakpoint
ALTER TABLE "pedido" ADD COLUMN "clave_de_creacion" text;--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_token_de_seguimiento_unique" UNIQUE("token_de_seguimiento");--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_clave_de_creacion_unique" UNIQUE("clave_de_creacion");