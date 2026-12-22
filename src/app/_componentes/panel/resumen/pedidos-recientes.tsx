import Link from "next/link";
import { EncabezadoDeTarjeta, InsigniaDeEstado, Tarjeta } from "../piezas";
import type { DatosDelResumen } from "./tipos";

export function PedidosRecientes({ recientes }: { readonly recientes: DatosDelResumen["recientes"] }) {
  return (
    <section aria-labelledby="pedidos-recientes">
      <Tarjeta>
        <EncabezadoDeTarjeta titulo="Pedidos recientes" idDelTitulo="pedidos-recientes" enlace={{ texto: "Ver todos", ruta: "/pedidos" }} />
        {recientes.length === 0 ? (
          <p className="text-muted-foreground">Aún no hay pedidos.</p>
        ) : (
          <ul aria-label="Pedidos recientes">
            {recientes.map((pedido) => (
              <li key={pedido.id} className="not-first:border-t not-first:border-border">
                <Link href={`/pedidos/${pedido.id}`} className="-mx-3 flex min-h-16 items-center justify-between gap-3 rounded-[8px] px-3 py-3 transition-colors hover:bg-relleno-suave">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{pedido.cliente}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {pedido.codigo} · {pedido.sucursal} · {pedido.detalle}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <b className="font-medium tabular-nums">{pedido.total}</b>
                    <InsigniaDeEstado estado={pedido.estado} etiqueta={pedido.etiqueta} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </section>
  );
}
