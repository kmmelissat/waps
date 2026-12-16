import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { escribeConSqlCrudo } from "../ayudas/sql-crudo";

function archivosTs(carpeta: string): string[] {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile() && /\.tsx?$/.test(entrada.name))
    .map((entrada) => path.posix.join(entrada.parentPath.split(path.sep).join("/"), entrada.name));
}

describe("escribeConSqlCrudo", () => {
  const debenDetectarse = [
    "await db.execute(sql`update pedido set estado = 'pagado' where id = ${id}`);",
    "await db.execute(sql`UPDATE public.existencia SET cantidad = 0`);",
    "await ejecutor.execute(sql`\n  insert into reserva (cantidad) values (1)\n`);",
    'await sql.unsafe(`delete from "unidad" where true`);',
    "await db.execute(sql`truncate movimiento_inventario`);",
    "await db.execute(sql`truncate table entrega cascade`);",
    "await db.execute(sql`update only pedido set estado = 'x'`);",
  ];

  const noDebenDetectarse = [
    "await db.execute(sql`select * from pedido where id = ${id}`);",
    "await db.execute(sql`update pedido_linea set cantidad = 1`);",
    "await db.execute(sql`insert into producto (nombre) values ('x')`);",
    "const unidades = await db.select().from(unidad);",
    "await db.update(pedido).set({ clienteNombre: 'x' });",
  ];

  it.each(debenDetectarse)("detecta: %s", (texto) => {
    expect(escribeConSqlCrudo(texto)).toBe(true);
  });

  it.each(noDebenDetectarse)("no marca: %s", (texto) => {
    expect(escribeConSqlCrudo(texto)).toBe(false);
  });
});

describe("una sola puerta para lo delicado: SQL crudo", () => {
  const permitidos = (archivo: string): boolean =>
    archivo.startsWith("src/datos/inventario/") ||
    archivo === "src/datos/pedidos/cambiar-estado.ts" ||
    archivo === "src/datos/reiniciar-base.ts";

  it("solo las puertas escriben existencia, reserva, unidad, movimiento_inventario, pedido y entrega con SQL crudo", () => {
    const infractores = archivosTs("src").filter((archivo) => !permitidos(archivo) && escribeConSqlCrudo(readFileSync(archivo, "utf8")));
    expect(infractores).toEqual([]);
  });

  it("las puertas permitidas existen", () => {
    expect(archivosTs("src").filter(permitidos)).toContain("src/datos/pedidos/cambiar-estado.ts");
    expect(archivosTs("src").filter(permitidos)).toContain("src/datos/reiniciar-base.ts");
  });
});
