import Link from "next/link";
import { textosDeLaFicha as textos } from "@/config/tienda";

export function SelectorDeColores({
  productoId,
  colores,
  elegido,
}: {
  readonly productoId: string;
  readonly colores: readonly { readonly nombre: string; readonly hex: string }[];
  readonly elegido: string;
}) {
  return (
    <div>
      <h2 className="text-[13px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {textos.colores} <span className="font-medium tracking-normal text-foreground normal-case">· {elegido}</span>
      </h2>
      <ul aria-label={textos.colores} className="mt-2 flex flex-wrap gap-1">
        {colores.map((color) => {
          const actual = color.nombre === elegido;
          return (
            <li key={color.nombre}>
              <Link
                href={`/tienda/producto/${productoId}?color=${encodeURIComponent(color.nombre)}`}
                replace
                scroll={false}
                aria-label={color.nombre}
                aria-current={actual ? "true" : undefined}
                className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: color.hex }}
                  className={`size-8 rounded-full ring-1 ring-black/15 ring-offset-2 transition-shadow duration-200 ${actual ? "ring-2 ring-(--tienda-marca-texto)" : "ring-offset-transparent"}`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
