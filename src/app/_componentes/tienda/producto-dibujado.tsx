import { Package } from "lucide-react";
import { useId } from "react";
import { tonosDelDibujo } from "../paleta";

const sombra = (id: string) => (
  <filter id={`s${id}`} x="-30%" y="-10%" width="160%" height="140%">
    <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#000" floodOpacity="0.18" />
  </filter>
);

function Degradado({ id, de, a, vertical = false }: { readonly id: string; readonly de: string; readonly a: string; readonly vertical?: boolean }) {
  return (
    <linearGradient id={`g${id}`} x1="0" y1="0" x2={vertical ? "0" : "1"} y2="1">
      <stop offset="0" stopColor={de} />
      <stop offset="1" stopColor={a} />
    </linearGradient>
  );
}

function Celular({ id }: { readonly id: string }) {
  return (
    <svg viewBox="0 0 200 450" className="h-full w-auto" aria-hidden="true">
      <defs>
        <Degradado id={id} de={tonosDelDibujo.celular.de} a={tonosDelDibujo.celular.a} />
        {sombra(id)}
      </defs>
      <g filter={`url(#s${id})`}>
        <rect x="30" y="8" width="140" height="390" rx="32" fill={`url(#g${id})`} />
        <rect x="31.5" y="9.5" width="137" height="387" rx="30.5" fill="none" stroke="#fff" strokeOpacity="0.5" />
        <rect x="42" y="20" width="62" height="62" rx="16" fill="#00000012" stroke="#ffffff55" />
        {[
          [60, 38],
          [86, 38],
          [73, 64],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="9.5" fill={tonosDelDibujo.celular.lente} stroke="#ffffff30" strokeWidth="2" />
        ))}
      </g>
    </svg>
  );
}

function Portatil({ id }: { readonly id: string }) {
  return (
    <svg viewBox="0 0 400 250" className="h-full w-auto" aria-hidden="true">
      <defs>
        <Degradado id={id} de={tonosDelDibujo.laptop.de} a={tonosDelDibujo.laptop.a} />
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tonosDelDibujo.laptopTapa.de} />
          <stop offset="1" stopColor={tonosDelDibujo.laptopTapa.a} />
        </linearGradient>
      </defs>
      <rect x="52" y="10" width="296" height="196" rx="12" fill={tonosDelDibujo.laptop.base} />
      <rect x="58" y="16" width="284" height="184" rx="7" fill={`url(#g${id})`} />
      <path d="M20 212h360l-10 14a8 8 0 0 1-7 4H37a8 8 0 0 1-7-4z" fill={`url(#b${id})`} />
      <rect x="168" y="212" width="64" height="5" rx="2.5" fill="#00000026" />
    </svg>
  );
}

function Tableta({ id }: { readonly id: string }) {
  return (
    <svg viewBox="0 0 300 220" className="h-full w-auto" aria-hidden="true">
      <defs>
        <Degradado id={id} de={tonosDelDibujo.tableta.de} a={tonosDelDibujo.tableta.a} />
      </defs>
      <rect x="10" y="10" width="280" height="200" rx="20" fill={tonosDelDibujo.tableta.marco} />
      <rect x="14" y="14" width="272" height="192" rx="17" fill="#111" />
      <rect x="24" y="24" width="252" height="172" rx="8" fill={`url(#g${id})`} />
    </svg>
  );
}

function Reloj() {
  return (
    <svg viewBox="0 0 160 300" className="h-full w-auto" aria-hidden="true">
      <rect x="52" y="0" width="56" height="300" rx="18" fill={tonosDelDibujo.reloj.correa} />
      <rect x="26" y="78" width="108" height="144" rx="34" fill={tonosDelDibujo.reloj.caja} />
      <rect x="32" y="84" width="96" height="132" rx="29" fill={tonosDelDibujo.reloj.pantalla} />
      <circle cx="80" cy="150" r="30" fill="none" stroke="#ffffff30" strokeWidth="3" />
      <path d="M80 150V130M80 150l14 8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <rect x="132" y="116" width="8" height="26" rx="4" fill={tonosDelDibujo.reloj.corona} />
    </svg>
  );
}

const proporciones: Readonly<Record<string, string>> = {
  celular: "h-[78%]",
  laptop: "h-[58%]",
  tableta: "h-[62%]",
  reloj: "h-[80%]",
};

export function ProductoDibujado({ icono }: { readonly icono: string | null }) {
  const id = useId().replaceAll(":", "");
  const alto = icono === null ? undefined : proporciones[icono];
  if (alto === undefined) {
    return <Package aria-hidden="true" strokeWidth={1.1} className="size-12 max-h-full max-w-full text-(--tienda-marca-texto) opacity-45" />;
  }
  return (
    <span aria-hidden="true" className={`flex w-full items-center justify-center ${alto}`}>
      {icono === "celular" ? <Celular id={id} /> : null}
      {icono === "laptop" ? <Portatil id={id} /> : null}
      {icono === "tableta" ? <Tableta id={id} /> : null}
      {icono === "reloj" ? <Reloj /> : null}
    </span>
  );
}
