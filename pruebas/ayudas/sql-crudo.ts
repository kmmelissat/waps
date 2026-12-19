const tablasDelicadas = "existencia|reserva|unidad|movimiento_inventario|pedido|entrega|carga_inicial";

const escrituraConSqlCrudo = new RegExp(
  String.raw`\b(?:update|insert\s+into|delete\s+from|truncate(?:\s+table)?)\s+(?:only\s+)?(?:"?public"?\.)?"?(?:${tablasDelicadas})"?(?![\w$])`,
  "i",
);

export function escribeConSqlCrudo(texto: string): boolean {
  return escrituraConSqlCrudo.test(texto);
}
