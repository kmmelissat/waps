import { MapPin } from "lucide-react";

export function LogoDelPanel({ texto }: { readonly texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xl font-semibold tracking-tight text-tenue" aria-label={texto}>
      <MapPin aria-hidden="true" className="size-6" strokeWidth={2} />
      <span aria-hidden="true">{texto}</span>
    </span>
  );
}

export function InsigniaDemoDelPanel() {
  return <span className="inline-flex h-5 items-center rounded-full bg-relleno px-2 text-xs font-medium text-muted-foreground">Demo</span>;
}
