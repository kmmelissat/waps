"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function BuscadorDePedidos({ inicial, estado, sucursal }: { readonly inicial: string; readonly estado: string; readonly sucursal: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const primeraVez = useRef(true);

  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    const espera = setTimeout(() => {
      const parametros = new URLSearchParams();
      if (estado !== "todos") parametros.set("estado", estado);
      if (sucursal !== "") parametros.set("sucursal", sucursal);
      if (texto.trim() !== "") parametros.set("q", texto.trim());
      const consulta = parametros.toString();
      router.replace(consulta === "" ? "/pedidos" : `/pedidos?${consulta}`);
    }, 350);
    return () => {
      clearTimeout(espera);
    };
  }, [texto, estado, sucursal, router]);

  return (
    <label className="relative block lg:max-w-md">
      <span className="sr-only">Buscar por cliente o código</span>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value);
        }}
        placeholder="Buscar por cliente o código"
        className="h-12 w-full rounded-xl border border-border bg-white pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </label>
  );
}
