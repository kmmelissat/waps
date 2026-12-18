import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { evaluarCarrito, type ProductoDelCarrito } from "@/dominio/carrito";

const producto = (id: string, precio: number, disponible: Record<string, number>, porUnidad = false): ProductoDelCarrito => ({
  id,
  nombre: `Producto ${id}`,
  categoria: "c",
  precioCentavos: precio,
  porUnidad,
  disponiblePorSucursal: disponible,
});

const catalogo = (...productos: ProductoDelCarrito[]) => new Map(productos.map((p) => [p.id, p] as const));
const sucursales = ["s1", "s2"];

describe("evaluar el carrito", () => {
  it("una línea con existencias en una sola sucursal alcanza y esa sucursal es la única con todo", () => {
    const resultado = evaluarCarrito([{ productoId: "a", cantidad: 2 }], catalogo(producto("a", 500, { s1: 3, s2: 0 })), sucursales);
    expect(resultado.lineas[0]).toMatchObject({ estado: "ok", subtotalCentavos: 1000, maximo: 3 });
    expect(resultado.totalCentavos).toBe(1000);
    expect(resultado.sucursalesConTodo).toEqual(["s1"]);
    expect(resultado.puedeContinuar).toBe(true);
  });

  it("no suma el stock de sucursales distintas: 3 aquí y 3 allá no alcanzan para 5", () => {
    const resultado = evaluarCarrito([{ productoId: "a", cantidad: 5 }], catalogo(producto("a", 500, { s1: 3, s2: 3 })), sucursales);
    expect(resultado.lineas[0]).toMatchObject({ estado: "ya_no_hay", maximo: 3 });
    expect(resultado.puedeContinuar).toBe(false);
    expect(resultado.totalCentavos).toBe(0);
  });

  it("si ninguna sucursal tiene todo junto no se puede continuar, aunque cada línea exista", () => {
    const resultado = evaluarCarrito(
      [
        { productoId: "a", cantidad: 1 },
        { productoId: "b", cantidad: 1 },
      ],
      catalogo(producto("a", 500, { s1: 1, s2: 0 }), producto("b", 700, { s1: 0, s2: 1 })),
      sucursales,
    );
    expect(resultado.lineas.map((l) => l.estado)).toEqual(["ok", "ok"]);
    expect(resultado.sucursalesConTodo).toEqual([]);
    expect(resultado.puedeContinuar).toBe(false);
    expect(resultado.totalCentavos).toBe(1200);
  });

  it("un equipo por unidad es siempre de uno, aunque pidan más", () => {
    const resultado = evaluarCarrito([{ productoId: "e", cantidad: 4 }], catalogo(producto("e", 80_000, { s1: 5 }, true)), sucursales);
    expect(resultado.lineas[0]).toMatchObject({ cantidad: 1, subtotalCentavos: 80_000, estado: "ok" });
  });

  it("un producto que ya no está a la venta queda marcado y no entra en el total", () => {
    const resultado = evaluarCarrito(
      [
        { productoId: "a", cantidad: 1 },
        { productoId: "borrado", cantidad: 1 },
      ],
      catalogo(producto("a", 500, { s1: 1 })),
      sucursales,
    );
    expect(resultado.lineas.map((l) => l.estado)).toEqual(["ok", "no_disponible"]);
    expect(resultado.totalCentavos).toBe(500);
    expect(resultado.puedeContinuar).toBe(false);
  });

  it("avisa cuando el precio cambió desde que el cliente lo vio", () => {
    const resultado = evaluarCarrito([{ productoId: "a", cantidad: 1, precioVisto: 400 }], catalogo(producto("a", 500, { s1: 1 })), sucursales);
    expect(resultado.lineas[0]?.precioCambio).toEqual({ antes: 400, ahora: 500 });
    expect(evaluarCarrito([{ productoId: "a", cantidad: 1, precioVisto: 500 }], catalogo(producto("a", 500, { s1: 1 })), sucursales).lineas[0]?.precioCambio).toBeNull();
  });

  it("junta las líneas repetidas del mismo producto", () => {
    const resultado = evaluarCarrito(
      [
        { productoId: "a", cantidad: 1 },
        { productoId: "a", cantidad: 2 },
      ],
      catalogo(producto("a", 500, { s1: 5 })),
      sucursales,
    );
    expect(resultado.lineas).toHaveLength(1);
    expect(resultado.lineas[0]?.cantidad).toBe(3);
  });

  it("un carrito vacío no puede continuar", () => {
    expect(evaluarCarrito([], catalogo(), sucursales)).toMatchObject({ lineas: [], totalCentavos: 0, sucursalesConTodo: [], puedeContinuar: false });
  });

  it("propiedad: el total es la suma de las líneas buenas y cada sucursal con todo cubre cada línea", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ cantidad: fc.integer({ min: 1, max: 6 }), precio: fc.integer({ min: 0, max: 100_000 }), s1: fc.integer({ min: 0, max: 8 }), s2: fc.integer({ min: 0, max: 8 }) }), { maxLength: 6 }),
        (filas) => {
          const productos = filas.map((f, i) => producto(`p${i}`, f.precio, { s1: f.s1, s2: f.s2 }));
          const lineas = filas.map((f, i) => ({ productoId: `p${i}`, cantidad: f.cantidad }));
          const resultado = evaluarCarrito(lineas, catalogo(...productos), sucursales);
          const esperado = resultado.lineas.filter((l) => l.estado === "ok").reduce((suma, l) => suma + l.subtotalCentavos, 0);
          expect(resultado.totalCentavos).toBe(esperado);
          for (const sucursal of resultado.sucursalesConTodo) {
            for (const linea of resultado.lineas) {
              const origen = productos.find((p) => p.id === linea.productoId);
              expect(origen?.disponiblePorSucursal[sucursal] ?? 0).toBeGreaterThanOrEqual(linea.cantidad);
            }
          }
          expect(resultado.puedeContinuar).toBe(resultado.lineas.length > 0 && resultado.lineas.every((l) => l.estado === "ok") && resultado.sucursalesConTodo.length > 0);
        },
      ),
    );
  });
});
