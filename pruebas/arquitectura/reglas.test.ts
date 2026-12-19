import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function archivosTs(carpeta: string): string[] {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile() && /\.tsx?$/.test(entrada.name))
    .map((entrada) => path.posix.join(entrada.parentPath.split(path.sep).join("/"), entrada.name));
}

function leer(ruta: string): string {
  return readFileSync(ruta, "utf8");
}

describe("acciones de servidor", () => {
  const archivos = archivosTs("src/servidor/acciones");

  it("hay acciones que revisar", () => {
    expect(archivos.length).toBeGreaterThan(0);
  });

  it("cada archivo declara 'use server' y solo exporta acciones hechas con definirAccion", () => {
    for (const archivo of archivos) {
      const contenido = leer(archivo);
      expect(contenido.startsWith('"use server";'), `${archivo} debe empezar con "use server"`).toBe(true);
      const exportaciones = contenido.split("\n").filter((linea) => linea.startsWith("export "));
      for (const linea of exportaciones) {
        expect(linea, `${archivo}: toda acción se crea con definirAccion o definirAccionPublica`).toMatch(
          /^export const \w+ = (definirAccion|definirAccionPublica)\(/,
        );
      }
    }
  });

  it("cada acción tiene su línea /** Área · Tarea */ para el mapa de funciones", () => {
    for (const archivo of archivos) {
      const lineas = leer(archivo).split("\n");
      lineas.forEach((linea, indice) => {
        if (linea.startsWith("export ")) {
          expect(lineas[indice - 1] ?? "", `${archivo}:${indice + 1}`).toMatch(/^\/\*\* [^·]+ · .+ \*\/$/);
        }
      });
    }
  });

  it("las acciones con rol declaran explícitamente quién puede usarlas", () => {
    for (const archivo of archivos) {
      const contenido = leer(archivo);
      const conRol = contenido.match(/= definirAccion\(\{/g)?.length ?? 0;
      const conRolDeclarado = contenido.match(/roles: /g)?.length ?? 0;
      expect(conRolDeclarado, archivo).toBe(conRol);
    }
  });

  function accionesConRol(): { readonly archivo: string; readonly nombre: string; readonly bloque: string }[] {
    return archivos.flatMap((archivo) => {
      const partes = leer(archivo).split(/export const (\w+) = definirAccion\(/);
      const encontradas: { archivo: string; nombre: string; bloque: string }[] = [];
      for (let i = 1; i < partes.length; i += 2) {
        encontradas.push({ archivo, nombre: partes[i] ?? "", bloque: partes[i + 1] ?? "" });
      }
      return encontradas;
    });
  }

  it("las acciones con rol declaran su alcance de sucursal", () => {
    expect(accionesConRol().length).toBeGreaterThan(0);
    for (const { archivo, nombre, bloque } of accionesConRol()) {
      expect(bloque, `${archivo}: ${nombre} debe declarar sucursales: "no_aplica", "filtra_por_usuario" o una función`).toMatch(
        /\n\s+sucursales: ("no_aplica"|"filtra_por_usuario"|\()/,
      );
    }
  });

  it("una acción cuya entrada nombra una sucursal valida con una función, no con una etiqueta", () => {
    for (const { archivo, nombre, bloque } of accionesConRol()) {
      const entrada = /entrada: (z\.object\([\s\S]*?\)),?\n/.exec(bloque)?.[1] ?? "";
      if (/sucursal|origen|destino/i.test(entrada)) {
        expect(bloque, `${archivo}: ${nombre} recibe sucursales y debe declarar sucursales: (entrada) => [...]`).toMatch(
          /\n\s+sucursales: \(/,
        );
      }
    }
  });

  it("una acción que declara filtra_por_usuario usa el alcance del usuario", () => {
    for (const { archivo, nombre, bloque } of accionesConRol()) {
      if (bloque.includes('sucursales: "filtra_por_usuario"')) {
        expect(bloque, `${archivo}: ${nombre} debe usar usuario.sucursalesIds`).toMatch(/usuario\.sucursalesIds/);
      }
    }
  });
});

describe("una sola puerta para lo delicado", () => {
  const todos = archivosTs("src");

  function escritoresDe(patron: RegExp): string[] {
    return todos.filter((archivo) => patron.test(leer(archivo)));
  }

  it("solo cambiar-estado.ts modifica el estado de pedidos y entregas", () => {
    expect(escritoresDe(/\.update\((pedido|entrega|tabla)\)/)).toEqual(["src/datos/pedidos/cambiar-estado.ts"]);
  });

  it("solo cargas/cambiar-estado.ts modifica una carga inicial", () => {
    expect(escritoresDe(/\.update\(cargaInicial\)/)).toEqual(["src/datos/cargas/cambiar-estado.ts"]);
  });

  it("solo datos/inventario escribe existencias, movimientos, reservas y unidades", () => {
    const escritores = escritoresDe(/\.(update|insert|delete)\((existencia|movimientoInventario|reserva|unidad)\)/);
    expect(escritores.filter((archivo) => !archivo.startsWith("src/datos/inventario/"))).toEqual([]);
  });

  it("solo los scripts de datos tocan una base: ninguna pantalla importa el cliente de base", () => {
    const pantallas = archivosTs("src/app");
    expect(pantallas.filter((archivo) => /@\/datos\//.test(leer(archivo)))).toEqual([]);
  });
});

describe("secretos", () => {
  it("las claves solo se leen en config/entorno.ts", () => {
    const lectores = archivosTs("src").filter((archivo) => /process\.env/.test(leer(archivo)));
    expect(lectores).toEqual(["src/config/entorno.ts"]);
  });

  it("ningún componente cliente importa módulos marcados server-only", () => {
    const clientes = archivosTs("src/app").filter((archivo) => leer(archivo).startsWith('"use client"'));
    for (const archivo of clientes) {
      expect(leer(archivo), archivo).not.toMatch(/@\/(datos|config\/entorno)/);
    }
  });
});
