import { textosDeLaPantallaDeCompras as textos } from "@/config/textos-de-compras";
import type { listarOrdenes } from "@/servidor/acciones/compras";
import { InsigniaDeEstado, Tarjeta } from "../_componentes/panel/piezas";
import { AccionesDeOrden } from "./acciones-de-orden";

type Resultado = Awaited<ReturnType<typeof listarOrdenes>>;
type Orden = Extract<Resultado, { ok: true }>["datos"]["abiertas"][number];

function TarjetaDeOrden({ orden, abierta }: { readonly orden: Orden; readonly abierta: boolean }) {
  return (
    <Tarjeta>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{orden.producto}</h3>
          <p className="text-sm text-muted-foreground">{orden.sku}</p>
        </div>
        <InsigniaDeEstado estado={orden.estado} etiqueta={orden.estadoTexto} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">{textos.proveedor}</dt>
          <dd className="font-medium break-words">{orden.proveedor}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{textos.sucursal}</dt>
          <dd className="font-medium break-words">{orden.sucursal}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{textos.cantidad}</dt>
          <dd className="font-medium tabular-nums">{orden.cantidad}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{textos.costoEstimado}</dt>
          <dd className="font-medium tabular-nums">{orden.costoEstimado}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-muted-foreground">{abierta ? textos.espera : orden.estado === "recibida" ? textos.recibidaEl : textos.etiquetasDeEstado[orden.estado]}</dt>
          <dd className="font-medium">{orden.fecha}</dd>
        </div>
      </dl>
      {abierta ? (
        <AccionesDeOrden ordenId={orden.id} producto={orden.producto} cantidad={orden.cantidad} porUnidad={orden.porUnidad} etiquetaIdentificador={orden.etiquetaIdentificador} />
      ) : null}
    </Tarjeta>
  );
}

export function ListaDeOrdenes({ lista }: { readonly lista: Resultado }) {
  if (!lista.ok) {
    return (
      <p role="alert" className="mt-6 rounded-xl bg-white p-4 text-muted-foreground">
        {lista.error === "no_autorizado" ? textos.sinAcceso : textos.fallo}
      </p>
    );
  }
  return (
    <div className="mt-6">
      <section aria-labelledby="titulo-abiertas">
        <h2 id="titulo-abiertas" className="text-xl font-bold tracking-tight">
          {textos.abiertas} <span className="text-muted-foreground tabular-nums">({lista.datos.abiertas.length})</span>
        </h2>
        {lista.datos.abiertas.length === 0 ? (
          <p className="mt-4 rounded-xl bg-white p-4 text-muted-foreground">{textos.vacioAbiertas}</p>
        ) : (
          <ul aria-label={textos.abiertas} className="mt-4 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lista.datos.abiertas.map((orden) => (
              <li key={orden.id}>
                <TarjetaDeOrden orden={orden} abierta />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="titulo-cerradas" className="mt-10">
        <h2 id="titulo-cerradas" className="text-xl font-bold tracking-tight">
          {textos.cerradas}
        </h2>
        {lista.datos.cerradas.length === 0 ? (
          <p className="mt-4 rounded-xl bg-white p-4 text-muted-foreground">{textos.vacioCerradas}</p>
        ) : (
          <ul aria-label={textos.cerradas} className="mt-4 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lista.datos.cerradas.map((orden) => (
              <li key={orden.id}>
                <TarjetaDeOrden orden={orden} abierta={false} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
