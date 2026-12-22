import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalogoDeLaTienda, sucursalesDeLaTienda } from "@/servidor/acciones/tienda";
import { paleta } from "../../../_componentes/paleta";
import { buttonVariants } from "../../../_componentes/ui/button";
import { GrillaDeProductos } from "./grilla-de-productos";

export const dynamic = "force-dynamic";

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

export default async function CategoriaDeLaTienda({
  params,
  searchParams,
}: {
  readonly params: Promise<{ codigo: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ codigo }, consulta] = await Promise.all([params, searchParams]);
  const sucursales = await sucursalesDeLaTienda({});
  const lista = sucursales.ok ? sucursales.datos : [];
  const sucursalElegida = lista.find((s) => s.id === textoDe(consulta.sucursal))?.id;
  const soloHoy = textoDe(consulta.hoy) === "1";
  const parte = await catalogoDeLaTienda({
    categoria: codigo,
    ...(sucursalElegida === undefined ? {} : { sucursalId: sucursalElegida }),
    ...(soloHoy ? { soloDisponibleHoy: true } : {}),
  });
  if (!parte.ok && parte.error === "entrada_invalida") {
    notFound();
  }
  if (!parte.ok && parte.detalle === "no_encontrado") {
    notFound();
  }
  const filtrando = sucursalElegida !== undefined || soloHoy;
  return (
    <section>
      <Link href="/tienda/categorias" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronLeft aria-hidden="true" className="size-4" />
        Categorías
      </Link>
      {parte.ok ? (
        <>
          <h1 className="mt-2 text-[32px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[44px]">{parte.datos.categoria.nombre}</h1>
          <p className="mt-2 text-[16px] leading-[1.35] text-muted-foreground lg:text-[18px]">{parte.datos.total === 1 ? "1 producto" : `${parte.datos.total} productos`}</p>
        </>
      ) : (
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Categoría</h1>
      )}
      <form method="get" className="mt-6 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <label className="grid gap-1.5 text-sm font-semibold md:w-64">
          Sucursal
          <select
            name="sucursal"
            defaultValue={sucursalElegida ?? ""}
            className="h-11 w-full rounded-xl border border-transparent bg-(--tienda-lienzo) px-4 text-base font-normal outline-none focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-(--tienda-marca)"
          >
            <option value="">Todas las sucursales</option>
            {lista.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="relative inline-flex min-h-11 items-center">
          <input type="checkbox" name="hoy" value="1" defaultChecked={soloHoy} className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
          <span className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold transition-colors duration-300 peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50">
            Solo disponible hoy
          </span>
        </label>
        <button type="submit" className={buttonVariants({ size: "default" })}>
          Aplicar
        </button>
        {filtrando ? (
          <Link href={`/tienda/categoria/${codigo}`} className={`inline-flex min-h-11 items-center px-2 text-sm font-semibold ${paleta.enlace}`}>
            Quitar filtros
          </Link>
        ) : null}
      </form>
      <div className="mt-10">
        {!parte.ok ? (
          <div className="rounded-xl border border-border p-8 text-center">
            <p className="font-semibold">No pudimos cargar los productos</p>
            <Link href={`/tienda/categoria/${codigo}`} className={`${buttonVariants({ size: "lg" })} mt-4`}>
              Reintentar
            </Link>
          </div>
        ) : parte.datos.productos.length === 0 ? (
          <div className="rounded-xl border border-border p-10 text-center">
            <p className="font-semibold">{filtrando ? "Nada coincide con tu filtro" : "Pronto tendremos productos aquí"}</p>
            {filtrando ? (
              <Link href={`/tienda/categoria/${codigo}`} className={`${buttonVariants({ size: "lg", variant: "outline" })} mt-4`}>
                Quitar filtros
              </Link>
            ) : null}
          </div>
        ) : (
          <GrillaDeProductos
            key={`${sucursalElegida ?? ""}|${soloHoy ? "1" : "0"}`}
            inicial={parte.datos.productos}
            siguienteInicial={parte.datos.siguiente}
            categoria={codigo}
            sucursalId={sucursalElegida ?? null}
            soloDisponibleHoy={soloHoy}
          />
        )}
      </div>
    </section>
  );
}
