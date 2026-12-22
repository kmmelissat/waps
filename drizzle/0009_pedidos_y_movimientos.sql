ALTER TABLE "movimiento_inventario" ADD COLUMN "pedido_id" uuid;--> statement-breakpoint
ALTER TABLE "pedido" ADD COLUMN "canal" text;--> statement-breakpoint
ALTER TABLE "pedido" ADD COLUMN "forma_de_pago" text;--> statement-breakpoint
ALTER TABLE "pedido" ADD COLUMN "descuento_centavos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pedido" ADD COLUMN "motivo_de_descuento" text;--> statement-breakpoint
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_pedido_id_pedido_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedido"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimiento_creado_en" ON "movimiento_inventario" USING btree ("creado_en");--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_descuento_no_negativo" CHECK ("pedido"."descuento_centavos" >= 0);--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_descuento_con_motivo" CHECK ("pedido"."descuento_centavos" = 0 or length(trim(coalesce("pedido"."motivo_de_descuento", ''))) > 0);--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_canal_valido" CHECK ("pedido"."canal" is null or "pedido"."canal" in ('whatsapp', 'instagram', 'mostrador', 'telefono'));--> statement-breakpoint
ALTER TABLE "pedido" ADD CONSTRAINT "pedido_forma_de_pago_valida" CHECK ("pedido"."forma_de_pago" is null or "pedido"."forma_de_pago" in ('efectivo', 'transferencia', 'tarjeta', 'otra'));