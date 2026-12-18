export function Pronto({ titulo, texto }: { readonly titulo: string; readonly texto: string }) {
  return (
    <section>
      <h1 className="text-4xl font-semibold tracking-tight">{titulo}</h1>
      <p className="mt-4 max-w-[52ch] text-muted-foreground">{texto}</p>
    </section>
  );
}
