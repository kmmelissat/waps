import { describe, expect, it } from "vitest";
import { agruparClientes, buscarClientes, claveDeCliente, enlaceDeWhatsappDeCliente, type PedidoParaClientes } from "@/dominio/clientes";
import { centavos } from "@/dominio/dinero";

const estados = { sinPagar: "reservado", cancelado: "cancelado", cerrados: ["entregado", "cancelado"] };

function pedido(parcial: Partial<PedidoParaClientes> & { readonly id: string }): PedidoParaClientes {
  return {
    codigo: `P-${parcial.id}`,
    sucursalId: "s1",
    sucursal: "Centro",
    clienteNombre: "Ana López",
    clienteTelefono: "7000-0101",
    estado: "pagado",
    total: centavos(10_000),
    productos: [],
    creadoEn: new Date("2026-12-01T10:00:00Z"),
    ...parcial,
  };
}

describe("claveDeCliente", () => {
  it("usa los dígitos del teléfono, sin importar cómo se escribió", () => {
    expect(claveDeCliente("7000-0101", "Ana")).toBe(claveDeCliente("7000 0101", "Otra Ana"));
  });
  it("sin teléfono usa el nombre sin mayúsculas ni tildes ni espacios de más", () => {
    expect(claveDeCliente(null, "  María  PÉREZ ")).toBe(claveDeCliente("", "maria pérez"));
  });
  it("distingue un teléfono de un nombre y es segura para una URL", () => {
    expect(claveDeCliente("7000-0101", "Ana")).not.toBe(claveDeCliente(null, "Ana"));
    expect(claveDeCliente(null, "Ñandú / ?#")).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("agruparClientes", () => {
  it("junta los pedidos de un mismo teléfono aunque cambie el nombre", () => {
    const lista = agruparClientes([pedido({ id: "1" }), pedido({ id: "2", clienteNombre: "Ana L.", creadoEn: new Date("2026-12-05T10:00:00Z") })], estados);
    expect(lista).toHaveLength(1);
    expect(lista[0]?.nombre).toBe("Ana L.");
    expect(lista[0]?.pedidos).toHaveLength(2);
  });

  it("el total comprado deja fuera lo sin pagar y lo cancelado", () => {
    const [cliente] = agruparClientes(
      [
        pedido({ id: "1", estado: "pagado", total: centavos(10_000) }),
        pedido({ id: "2", estado: "entregado", total: centavos(5_000) }),
        pedido({ id: "3", estado: "reservado", total: centavos(7_000) }),
        pedido({ id: "4", estado: "cancelado", total: centavos(9_000) }),
      ],
      estados,
    );
    expect(cliente?.totalComprado).toBe(15_000);
    expect(cliente?.cantidadDeCompras).toBe(2);
  });

  it("la última compra es la más reciente de las compradas", () => {
    const [cliente] = agruparClientes(
      [
        pedido({ id: "1", creadoEn: new Date("2026-11-01T10:00:00Z") }),
        pedido({ id: "2", creadoEn: new Date("2026-12-10T10:00:00Z"), estado: "cancelado" }),
        pedido({ id: "3", creadoEn: new Date("2026-12-03T10:00:00Z") }),
      ],
      estados,
    );
    expect(cliente?.ultimaCompra?.toISOString()).toBe("2026-12-03T10:00:00.000Z");
  });

  it("sin compras la última compra es null", () => {
    const [cliente] = agruparClientes([pedido({ id: "1", estado: "reservado" })], estados);
    expect(cliente?.ultimaCompra).toBeNull();
    expect(cliente?.totalComprado).toBe(0);
  });

  it("los pendientes son los pedidos abiertos: ni entregados ni cancelados", () => {
    const [cliente] = agruparClientes(
      [pedido({ id: "1", estado: "reservado" }), pedido({ id: "2", estado: "pagado" }), pedido({ id: "3", estado: "preparado" }), pedido({ id: "4", estado: "entregado" }), pedido({ id: "5", estado: "cancelado" })],
      estados,
    );
    expect(cliente?.pendientes).toBe(3);
  });

  it("separa a dos personas distintas y ordena por última actividad", () => {
    const lista = agruparClientes(
      [
        pedido({ id: "1", clienteNombre: "Ana", clienteTelefono: "7000-0101", creadoEn: new Date("2026-12-01T10:00:00Z") }),
        pedido({ id: "2", clienteNombre: "Beto", clienteTelefono: "7000-0202", creadoEn: new Date("2026-12-09T10:00:00Z") }),
      ],
      estados,
    );
    expect(lista.map((c) => c.nombre)).toEqual(["Beto", "Ana"]);
  });

  it("deja los pedidos de cada cliente del más nuevo al más viejo", () => {
    const [cliente] = agruparClientes([pedido({ id: "1", creadoEn: new Date("2026-12-01T10:00:00Z") }), pedido({ id: "2", creadoEn: new Date("2026-12-08T10:00:00Z") })], estados);
    expect(cliente?.pedidos.map((p) => p.id)).toEqual(["2", "1"]);
  });

  it("sin pedidos no hay clientes", () => {
    expect(agruparClientes([], estados)).toEqual([]);
  });
});

describe("buscarClientes", () => {
  const clientes = agruparClientes(
    [pedido({ id: "1", clienteNombre: "María Pérez", clienteTelefono: "7000-0101" }), pedido({ id: "2", clienteNombre: "Beto Ruiz", clienteTelefono: "7123-4567" })],
    estados,
  );
  it("encuentra por nombre sin importar tildes ni mayúsculas", () => {
    expect(buscarClientes(clientes, "maria").map((c) => c.nombre)).toEqual(["María Pérez"]);
  });
  it("encuentra por parte del teléfono con o sin guion", () => {
    expect(buscarClientes(clientes, "1234").map((c) => c.nombre)).toEqual(["Beto Ruiz"]);
    expect(buscarClientes(clientes, "7000-01").map((c) => c.nombre)).toEqual(["María Pérez"]);
  });
  it("una búsqueda vacía devuelve todos", () => {
    expect(buscarClientes(clientes, "  ")).toHaveLength(2);
  });
});

describe("enlaceDeWhatsappDeCliente", () => {
  it("completa el código de país con el del número del comercio", () => {
    expect(enlaceDeWhatsappDeCliente("7000-0101", "50377449291", "Hola")).toBe("https://wa.me/50370000101?text=Hola");
  });
  it("respeta un número que ya trae código de país", () => {
    expect(enlaceDeWhatsappDeCliente("+503 7000 0101", "50377449291", "Hola")).toBe("https://wa.me/50370000101?text=Hola");
  });
  it("codifica el mensaje", () => {
    expect(enlaceDeWhatsappDeCliente("7000-0101", "50377449291", "Hola Ana & Beto")).toContain("text=Hola%20Ana%20%26%20Beto");
  });
  it("sin teléfono o sin forma de saber el país no hay enlace", () => {
    expect(enlaceDeWhatsappDeCliente(null, "50377449291", "Hola")).toBeNull();
    expect(enlaceDeWhatsappDeCliente("7000-0101", undefined, "Hola")).toBeNull();
    expect(enlaceDeWhatsappDeCliente("123", "50377449291", "Hola")).toBeNull();
  });
});
