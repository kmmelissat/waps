import type { Disponibilidad } from "@/dominio/tienda";

export const productosPorParteEnLaTienda = 12;
export const destacadosEnElInicio = 4;

export const textosDeDisponibilidadEnSucursal = { hay: "Hoy", noHay: "Agotado" } as const;
export const textosDeModalidad = { recoger: "Recoger en sucursal", entrega: "Entrega local" } as const;
export const textoDeAgotadoEnTodas = "Agotado en todas las sucursales";

export const textosDeDisponibilidad: Readonly<Record<Disponibilidad, string>> = {
  hoy_aqui: "Hoy en tu sucursal",
  hoy: "Disponible hoy",
  otra_sucursal: "En otra sucursal",
  agotado: "Agotado",
};
