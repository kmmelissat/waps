const base =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-[8px] px-4 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";

const variantes = {
  principal: "bg-primary font-semibold text-primary-foreground hover:brightness-95",
  borde: "border border-input bg-card font-medium text-foreground hover:bg-relleno-suave",
} as const;

export function estiloDeBotonDelPanel(variante: keyof typeof variantes, anchoCompleto = false): string {
  return `${base} ${variantes[variante]}${anchoCompleto ? " w-full sm:w-auto" : ""}`;
}
