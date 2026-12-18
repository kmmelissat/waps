import { MapPin } from "lucide-react";

export function Logo({ texto }: { readonly texto: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-xl font-bold tracking-tight text-foreground" aria-label={texto}>
      <MapPin aria-hidden="true" className="size-5 fill-primary text-primary" />
      <span aria-hidden="true">{texto}</span>
    </span>
  );
}

export function InsigniaDemo() {
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-primary px-2.5 text-xs font-bold text-primary-foreground">Demo</span>
  );
}
