"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function BuscadorDeClientes({ inicial }: { readonly inicial: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const primeraVez = useRef(true);

  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    const espera = setTimeout(() => {
      const limpio = texto.trim();
      router.replace(limpio === "" ? "/clientes" : `/clientes?q=${encodeURIComponent(limpio)}`);
    }, 350);
    return () => {
      clearTimeout(espera);
    };
  }, [texto, router]);

  return (
    <label className="relative block lg:max-w-md">
      <span className="sr-only">Buscar por nombre o teléfono</span>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={texto}
        maxLength={60}
        onChange={(evento) => {
          setTexto(evento.target.value);
        }}
        placeholder="Buscar por nombre o teléfono"
        className="h-12 w-full rounded-xl border border-border bg-white pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </label>
  );
}
