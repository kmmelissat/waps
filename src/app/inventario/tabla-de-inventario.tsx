"use client";
import { ChevronDown, Pencil, Search } from "lucide-react";
import { useState } from "react";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { MiniaturaDeProducto, Tarjeta } from "../_componentes/panel/piezas";
import { paleta } from "../_componentes/paleta";
import { MoverExistencias } from "./mover-existencias";
import { PanelDelProducto, type PestanaDelProducto } from "./panel-del-producto";

interface Sucursal {
  readonly id: string;
  readonly nombre: string;
  readonly corto: string;
}

interface Existencia {
  readonly disponible: number;
  readonly reservada: number;
}

interface Producto {
  readonly productoId: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly foto: string | null;
  readonly porSucursal: Readonly<Record<string, Existencia>>;
  readonly disponible: number;
  readonly reservada: number;
}

interface Datos {
  readonly umbral: number;
  readonly iconos: Readonly<Record<string, string>>;
  readonly sucursales: readonly Sucursal[];
  readonly destinos: readonly { readonly id: string; readonly nombre: string }[];
  readonly productos: readonly Producto[];
}

interface Ficha {
  readonly id: string;
  readonly sku: string;
  readonly precioCentavos: number;
  readonly activo: boolean;
}

type Nivel = "cero" | "poco" | "normal";

const filtrosDeNivel = [
  { clave: "todo", etiqueta: "Todas las existencias" },
  { clave: "poco", etiqueta: "Por agotarse" },
  { clave: "cero", etiqueta: "Agotados" },
] as const;

const selector = "h-12 w-full appearance-none rounded-xl border border-border bg-white pr-10 pl-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function Selector({ etiqueta, valor, alCambiar, children }: { readonly etiqueta: string; readonly valor: string; readonly alCambiar: (valor: string) => void; readonly children: React.ReactNode }) {
  return (
    <label className="relative block">
      <span className="sr-only">{etiqueta}</span>
      <select
        value={valor}
        onChange={(evento) => {
          alCambiar(evento.target.value);
        }}
        className={selector}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </label>
  );
}

function nivelDe(disponible: number, umbral: number): Nivel {
  return disponible === 0 ? "cero" : disponible <= umbral ? "poco" : "normal";
}

const colorDeNivel: Readonly<Record<Nivel, string>> = { cero: "bg-muted text-muted-foreground", poco: paleta.aviso, normal: "text-foreground" };

function Aviso({ nivel }: { readonly nivel: Nivel }) {
  if (nivel === "normal") {
    return null;
  }
  return nivel === "cero" ? (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${paleta.neutro}`}>Agotado</span>
  ) : (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${paleta.aviso}`}>Por agotarse</span>
  );
}

function BotonEditar({ ficha, nombre, alAbrir }: { readonly ficha: Ficha | undefined; readonly nombre: string; readonly alAbrir: (id: string, pestana: PestanaDelProducto) => void }) {
  if (ficha === undefined) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={() => {
        alAbrir(ficha.id, "editar");
      }}
      className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-white"
    >
      <Pencil aria-hidden="true" className="size-4" />
      <span className="sr-only">Editar {nombre}</span>
    </button>
  );
}

export function TablaDeInventario({ datos, fichas, esDueno }: { readonly datos: Datos; readonly fichas: readonly Ficha[]; readonly esDueno: boolean }) {
  const fichaDe = (sku: string) => fichas.find((f) => f.sku === sku);
  const [panel, setPanel] = useState<{ readonly id: string; readonly pestana: PestanaDelProducto } | null>(null);
  const abrirPanel = (id: string, pestana: PestanaDelProducto) => {
    setPanel({ id, pestana });
  };
  const productoDelPanel = panel === null ? undefined : datos.productos.find((p) => fichaDe(p.sku)?.id === panel.id);
  const unaSola = datos.sucursales.length === 1 ? datos.sucursales[0] : undefined;
  const [sucursalId, setSucursalId] = useState(unaSola?.id ?? "todas");
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [nivel, setNivel] = useState<(typeof filtrosDeNivel)[number]["clave"]>("todo");
  const [abiertos, setAbiertos] = useState<readonly string[]>([]);

  const sucursalElegida = datos.sucursales.find((s) => s.id === sucursalId);
  const vista = (producto: Producto): Existencia => (sucursalElegida === undefined ? producto : (producto.porSucursal[sucursalElegida.id] ?? { disponible: 0, reservada: 0 }));
  const categorias = [...new Set(datos.productos.map((producto) => producto.categoria))];
  const texto = busqueda.trim().toLowerCase();
  const visibles = datos.productos
    .filter((producto) => {
      const { disponible } = vista(producto);
      return (
        (categoria === "todas" || producto.categoria === categoria) &&
        (texto === "" || `${producto.nombre} ${producto.sku}`.toLowerCase().includes(texto)) &&
        (nivel === "todo" || nivelDe(disponible, datos.umbral) === nivel)
      );
    })
    .sort((a, b) => Number(vista(a).disponible === 0) - Number(vista(b).disponible === 0) || a.nombre.localeCompare(b.nombre, "es"));
  const hayFiltros = busqueda !== "" || categoria !== "todas" || nivel !== "todo";
  const quitarFiltros = () => {
    setBusqueda("");
    setCategoria("todas");
    setNivel("todo");
  };
  const alternar = (sku: string) => {
    setAbiertos((actuales) => (actuales.includes(sku) ? actuales.filter((s) => s !== sku) : [...actuales, sku]));
  };
  return (
    <div>
      <MoverExistencias productos={datos.productos} sucursales={datos.sucursales} destinos={datos.destinos} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px_200px]">
        <label className="relative block sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Buscar producto o SKU</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => {
              setBusqueda(evento.target.value);
            }}
            placeholder="Buscar producto o SKU"
            className="h-12 w-full rounded-xl border border-border bg-white pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        {unaSola === undefined ? (
          <Selector
            etiqueta="Sucursal"
            valor={sucursalId}
            alCambiar={(valor) => {
              setSucursalId(valor);
              setAbiertos([]);
            }}
          >
            <option value="todas">Todas las sucursales</option>
            {datos.sucursales.map((sucursal) => (
              <option key={sucursal.id} value={sucursal.id}>
                {sucursal.nombre}
              </option>
            ))}
          </Selector>
        ) : (
          <p className="flex h-12 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold">{unaSola.nombre}</p>
        )}
        <Selector etiqueta="Categoría" valor={categoria} alCambiar={setCategoria}>
          <option value="todas">Todas las categorías</option>
          {categorias.map((clave) => (
            <option key={clave} value={clave}>
              {clave}
            </option>
          ))}
        </Selector>
        <Selector
          etiqueta="Existencias"
          valor={nivel}
          alCambiar={(valor) => {
            setNivel(filtrosDeNivel.find((f) => f.clave === valor)?.clave ?? "todo");
          }}
        >
          {filtrosDeNivel.map((filtro) => (
            <option key={filtro.clave} value={filtro.clave}>
              {filtro.etiqueta}
            </option>
          ))}
        </Selector>
      </div>
      <p className="mt-5 mb-3 text-sm text-muted-foreground" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
        {sucursalElegida === undefined ? "" : ` en ${sucursalElegida.nombre}`}
      </p>
      {visibles.length === 0 ? (
        <Tarjeta className="py-14 text-center text-muted-foreground">
          <p className="font-semibold text-foreground">{hayFiltros ? "Nada coincide con tu búsqueda" : "No hay productos en esta sucursal todavía."}</p>
          {hayFiltros ? (
            <button type="button" onClick={quitarFiltros} className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">
              Quitar filtros
            </button>
          ) : null}
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="hidden !p-2 lg:block">
            <table className="w-full border-collapse" aria-label={sucursalElegida === undefined ? "Existencias por producto y sucursal" : `Existencias en ${sucursalElegida.nombre}`}>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 text-left font-semibold">
                    Producto
                  </th>
                  {sucursalElegida === undefined ? (
                    datos.sucursales.map((sucursal) => (
                      <th key={sucursal.id} scope="col" className="px-2.5 py-3 text-right font-semibold">
                        {sucursal.nombre}
                      </th>
                    ))
                  ) : (
                    <>
                      <th scope="col" className="px-3 py-3 text-right font-semibold">
                        Reservadas
                      </th>
                      <th scope="col" className="px-3 py-3 text-left font-semibold">
                        Estado
                      </th>
                    </>
                  )}
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    {sucursalElegida === undefined ? "Total" : "Disponible"}
                  </th>
                  {esDueno ? (
                    <>
                      <th scope="col" className="px-3 py-3 text-right font-semibold">
                        Precio
                      </th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold">
                        <span className="sr-only">Editar</span>
                      </th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {visibles.map((producto) => {
                  const { disponible, reservada } = vista(producto);
                  const nivelDelProducto = nivelDe(disponible, datos.umbral);
                  return (
                    <tr key={producto.sku} className={`border-t border-border ${disponible === 0 ? "text-muted-foreground" : ""}`}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <MiniaturaDeProducto foto={producto.foto} icono={datos.iconos[producto.categoria]} nombre={producto.nombre} />
                          <div>
                            {fichaDe(producto.sku) === undefined ? (
                              <b className="block text-sm font-semibold">{producto.nombre}</b>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  abrirPanel(fichaDe(producto.sku)?.id ?? "", "resumen");
                                }}
                                className="block min-h-6 text-left text-sm font-semibold underline-offset-4 hover:underline"
                              >
                                {producto.nombre}
                              </button>
                            )}
                            <small className="text-xs text-muted-foreground">
                              {producto.sku} · {producto.categoria}
                            </small>
                          </div>
                        </div>
                      </td>
                      {sucursalElegida === undefined ? (
                        datos.sucursales.map((sucursal) => {
                          const celda = producto.porSucursal[sucursal.id] ?? { disponible: 0, reservada: 0 };
                          return (
                            <td key={sucursal.id} className="px-2.5 py-3.5 text-right text-base tabular-nums">
                              <span className={`inline-block min-w-7 rounded-full px-2 text-center ${colorDeNivel[nivelDe(celda.disponible, datos.umbral)]}`}>{celda.disponible}</span>
                              {celda.reservada > 0 ? <small className="block text-xs text-muted-foreground">R {celda.reservada}</small> : null}
                            </td>
                          );
                        })
                      ) : (
                        <>
                          <td className="px-3 py-3.5 text-right tabular-nums">{reservada}</td>
                          <td className="px-3 py-3.5">
                            <Aviso nivel={nivelDelProducto} />
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3.5 text-right text-lg font-bold tabular-nums">{disponible}</td>
                      {esDueno ? (
                        <>
                          <td className="px-3 py-3.5 text-right text-sm font-semibold tabular-nums">
                            {fichaDe(producto.sku) === undefined ? "" : formatearUsd(centavos(fichaDe(producto.sku)?.precioCentavos ?? 0))}
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <BotonEditar ficha={fichaDe(producto.sku)} nombre={producto.nombre} alAbrir={abrirPanel} />
                          </td>
                        </>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Tarjeta>

          <ul className="grid gap-3 lg:hidden" aria-label="Existencias por producto">
            {visibles.map((producto) => {
              const { disponible, reservada } = vista(producto);
              const nivelDelProducto = nivelDe(disponible, datos.umbral);
              const abierto = abiertos.includes(producto.sku);
              const cabecera = (
                <>
                  <MiniaturaDeProducto foto={producto.foto} icono={datos.iconos[producto.categoria]} nombre={producto.nombre} />
                  <span className="block min-w-0 flex-1">
                    <span className="block text-sm leading-snug font-semibold">{producto.nombre}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span className="truncate">{producto.sku}</span>
                      <Aviso nivel={nivelDelProducto} />
                    </span>
                  </span>
                  <span className="block shrink-0 text-right">
                    <b className="block text-lg font-bold tabular-nums">{disponible}</b>
                    <span className="text-xs text-muted-foreground">{reservada > 0 ? `${reservada} reserv.` : "disp."}</span>
                  </span>
                </>
              );
              return (
                <li key={producto.sku}>
                  <Tarjeta className={`!p-0 ${disponible === 0 ? "text-muted-foreground" : ""}`}>
                    {sucursalElegida === undefined ? (
                      <>
                        <button type="button" aria-expanded={abierto} onClick={() => { alternar(producto.sku); }} className="flex min-h-16 w-full items-center gap-3 rounded-xl p-4 text-left">
                          {cabecera}
                          <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
                        </button>
                        {abierto ? (
                          <ul aria-label={`Desglose de ${producto.nombre}`} className="mx-4 mb-4 border-t border-border pt-2">
                            {datos.sucursales.map((sucursal) => {
                              const celda = producto.porSucursal[sucursal.id] ?? { disponible: 0, reservada: 0 };
                              return (
                                <li key={sucursal.id} className="flex min-h-9 items-center justify-between gap-3 text-sm">
                                  <span>{sucursal.nombre}</span>
                                  <span className="tabular-nums">
                                    <b className={`inline-block min-w-7 rounded-full px-2 text-center ${colorDeNivel[nivelDe(celda.disponible, datos.umbral)]}`}>{celda.disponible}</b>
                                    {celda.reservada > 0 ? <small className="ml-2 text-muted-foreground">R {celda.reservada}</small> : null}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </>
                    ) : (
                      <div className="flex min-h-16 items-center gap-3 p-4">{cabecera}</div>
                    )}
                    {esDueno && fichaDe(producto.sku) !== undefined ? (
                      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2">
                        <span className="text-sm font-semibold tabular-nums">{formatearUsd(centavos(fichaDe(producto.sku)?.precioCentavos ?? 0))}</span>
                        <span className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              abrirPanel(fichaDe(producto.sku)?.id ?? "", "resumen");
                            }}
                            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold"
                          >
                            Ver detalle<span className="sr-only"> de {producto.nombre}</span>
                          </button>
                          <BotonEditar ficha={fichaDe(producto.sku)} nombre={producto.nombre} alAbrir={abrirPanel} />
                        </span>
                      </div>
                    ) : null}
                  </Tarjeta>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {panel !== null && productoDelPanel !== undefined ? (
        <PanelDelProducto
          key={panel.id}
          productoId={panel.id}
          nombre={productoDelPanel.nombre}
          sku={productoDelPanel.sku}
          categoria={productoDelPanel.categoria}
          foto={productoDelPanel.foto}
          icono={datos.iconos[productoDelPanel.categoria]}
          disponible={productoDelPanel.disponible}
          pestanaInicial={panel.pestana}
          refresco={datos}
          alCerrar={() => {
            setPanel(null);
          }}
        />
      ) : null}
    </div>
  );
}
