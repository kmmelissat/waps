"use client";
import { Search } from "lucide-react";
import { useState } from "react";

interface Sucursal {
  readonly id: string;
  readonly nombre: string;
  readonly corto: string;
}

interface Producto {
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly porSucursal: Readonly<Record<string, { readonly disponible: number; readonly reservada: number }>>;
  readonly disponible: number;
  readonly reservada: number;
}

interface Datos {
  readonly umbral: number;
  readonly sucursales: readonly Sucursal[];
  readonly productos: readonly Producto[];
}

function nivel(disponible: number, umbral: number): "cero" | "poco" | "normal" {
  return disponible === 0 ? "cero" : disponible <= umbral ? "poco" : "normal";
}

const colorDeNivel = { cero: "bg-muted text-muted-foreground", poco: "bg-[#fcefb6] text-foreground", normal: "text-foreground" } as const;

function Agotado() {
  return <span className="rounded-full bg-[#ecece9] px-2.5 py-0.5 text-xs font-semibold text-[#4c4d52]">Agotado</span>;
}

export function TablaDeInventario({ datos }: { readonly datos: Datos }) {
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const categorias = [...new Set(datos.productos.map((producto) => producto.categoria))];
  const texto = busqueda.trim().toLowerCase();
  const visibles = datos.productos.filter(
    (producto) => (categoria === "todas" || producto.categoria === categoria) && (texto === "" || `${producto.nombre} ${producto.sku}`.toLowerCase().includes(texto)),
  );
  return (
    <div>
      <div className="mt-7 grid gap-3 lg:grid-cols-[340px_1fr] lg:items-center">
        <label className="relative block">
          <span className="sr-only">Buscar producto o SKU</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => {
              setBusqueda(evento.target.value);
            }}
            placeholder="Buscar producto o SKU"
            className="h-12 w-full rounded-2xl border border-border bg-muted pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
          {["todas", ...categorias].map((clave) => (
            <button
              key={clave}
              type="button"
              aria-pressed={categoria === clave}
              onClick={() => {
                setCategoria(clave);
              }}
              className="min-h-11 rounded-full bg-muted px-[18px] text-[13.5px] font-semibold transition-colors aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {clave === "todas" ? "Todas" : clave}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-5 mb-1 text-[13px] text-muted-foreground" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
      </p>
      {visibles.length === 0 ? (
        <div className="py-14 text-center text-muted-foreground">
          <p className="font-semibold text-foreground">Nada coincide con tu búsqueda</p>
          <button
            type="button"
            onClick={() => {
              setBusqueda("");
              setCategoria("todas");
            }}
            className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground"
          >
            Quitar filtros
          </button>
        </div>
      ) : (
        <>
          <table className="mt-2 hidden w-full border-collapse lg:table" aria-label="Existencias por producto y sucursal">
            <thead>
              <tr className="border-b border-foreground text-[11.5px] tracking-[0.08em] text-muted-foreground uppercase">
                <th scope="col" className="py-3 pr-2.5 text-left font-semibold">
                  Producto
                </th>
                {datos.sucursales.map((sucursal) => (
                  <th key={sucursal.id} scope="col" className="px-2.5 py-3 text-right font-semibold">
                    {sucursal.nombre}
                  </th>
                ))}
                <th scope="col" className="px-2.5 py-3 text-right font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((producto) => (
                <tr key={producto.sku} className={`border-b border-border ${producto.disponible === 0 ? "text-muted-foreground" : ""}`}>
                  <td className="py-4 pr-2.5">
                    <b className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                      {producto.nombre} {producto.disponible === 0 ? <Agotado /> : null}
                    </b>
                    <small className="text-[12.5px] text-muted-foreground">
                      {producto.sku} · {producto.categoria}
                    </small>
                  </td>
                  {datos.sucursales.map((sucursal) => {
                    const celda = producto.porSucursal[sucursal.id] ?? { disponible: 0, reservada: 0 };
                    return (
                      <td key={sucursal.id} className="px-2.5 py-4 text-right text-base tabular-nums">
                        <span className={`inline-block min-w-7 rounded-full px-2 text-center ${colorDeNivel[nivel(celda.disponible, datos.umbral)]}`}>{celda.disponible}</span>
                        {celda.reservada > 0 ? <small className="block text-[11px] text-muted-foreground">R {celda.reservada}</small> : null}
                      </td>
                    );
                  })}
                  <td className="px-2.5 py-4 text-right text-base font-semibold tabular-nums">{producto.disponible}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="lg:hidden" aria-label="Existencias por producto">
            {visibles.map((producto) => (
              <li key={producto.sku} className={`border-t border-border py-4 ${producto.disponible === 0 ? "text-muted-foreground" : ""}`}>
                <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                  {producto.nombre} {producto.disponible === 0 ? <Agotado /> : null}
                </h3>
                <p className="mt-0.5 flex justify-between text-[12.5px] text-muted-foreground">
                  <span>{producto.sku}</span>
                  <span>
                    Total {producto.disponible} · Reserv. {producto.reservada}
                  </span>
                </p>
                <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${datos.sucursales.length}, minmax(0, 1fr))` }}>
                  {datos.sucursales.map((sucursal) => {
                    const celda = producto.porSucursal[sucursal.id] ?? { disponible: 0, reservada: 0 };
                    return (
                      <span key={sucursal.id} aria-label={`${sucursal.nombre}: ${celda.disponible}`} className={`rounded-xl py-2 text-center text-[17px] leading-tight font-semibold ${nivel(celda.disponible, datos.umbral) === "poco" ? "bg-[#fcefb6] text-foreground" : "bg-muted"} ${celda.disponible === 0 ? "text-muted-foreground" : ""}`}>
                        <small className="block text-[10px] font-semibold tracking-wide text-muted-foreground">{sucursal.corto}</small>
                        {celda.disponible}
                      </span>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
