import { EncabezadoDeTarjeta, Tarjeta } from "../piezas";
import type { DatosDelResumen } from "./tipos";

export function PorReponer({ productos }: { readonly productos: DatosDelResumen["porReponer"] }) {
  return (
    <section aria-labelledby="por-reponer">
      <Tarjeta>
        <EncabezadoDeTarjeta titulo="Por reponer" idDelTitulo="por-reponer" enlace={{ texto: "Inventario", ruta: "/inventario" }} />
        {productos.length === 0 ? (
          <p className="text-muted-foreground">Nada se está agotando.</p>
        ) : (
          <ul aria-label="Por reponer">
            {productos.map((producto) => (
              <li key={producto.sku} className="grid grid-cols-[1fr_auto] gap-x-3 py-3 first:pt-0 last:pb-0 not-first:border-t not-first:border-border">
                <b className="font-medium">{producto.nombre}</b>
                <b className="font-medium tabular-nums">{producto.disponible === 0 ? "Agotado" : `${producto.disponible} u.`}</b>
                <span className="text-xs text-muted-foreground">{producto.sku}</span>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </section>
  );
}
