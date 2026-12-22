import type { Disponibilidad } from "@/dominio/tienda";

export const intervaloDeActualizacionMs = 15_000;
export const pestanasPorClienteEsperadas = 10;
export const lecturasExtraPorVentana = 100;
export const ventanaDeLimitesMs = 600_000;

export const productosPorParteEnLaTienda = 12;
export const destacadosEnElInicio = 4;
export const productosPorVitrina = 4;
export const productosPorColeccion = 4;
export const resultadosMaximosDeBusqueda = 48;
export const productosMaximosDelMercado = 500;

export const textosDeDisponibilidadEnSucursal = { hay: "Hoy", noHay: "Agotado" } as const;
export const textosDeRechazoDeLaTienda: Readonly<Record<string, string>> = {
  datos_invalidos: "Revisa tus datos",
  carrito_invalido: "Algo de tu carrito cambió. Revísalo antes de seguir.",
  sucursal_invalida: "Esa sucursal ya no tiene todo lo que pediste. Elige otra.",
  sin_stock: "Alguien se llevó el último. Revisa tu carrito.",
  demasiados_intentos: "Hiciste muchos intentos. Espera unos minutos y vuelve a probar.",
  no_encontrado: "No encontramos ese pedido",
  pago_no_disponible: "El pago de prueba no está activo",
  no_se_puede_pagar: "Este pedido ya no se puede pagar",
  no_se_puede_cancelar: "Este pedido ya no se puede cancelar",
};
export const textoDeRechazoDeLaTiendaDesconocido = "No pudimos completar la acción. Intenta otra vez.";

export const textosDeModalidad = { recoger: "Recoger en sucursal", entrega: "Entrega local" } as const;
export const textosDeLaFicha = {
  compartir: "Compartir",
  enlaceCopiado: "Enlace copiado",
  noSePudoCompartir: "No pudimos compartir. Copia el enlace de la barra del navegador.",
  meInteresa: "Me interesa",
  colores: "Colores",
  capacidad: "Capacidad",
  version: "Elige tu versión",
  vistaRapida: "Vista rápida",
  datosDelFabricante: "Datos del fabricante; pueden variar según la región.",
  descripcion: "Descripción",
  cuotasConTarjeta: "Cuotas con tarjeta de crédito",
  cuotasSinInteres: "Sin interés. Se cobra el total repartido en las cuotas que elijas.",
  cuotasColumnas: { cuotas: "Cuotas", monto: "Cada mes", total: "Total" },
  parecidos: "También te puede interesar",
} as const;
export const textoDeAgotadoEnTodas ="Agotado en todas las sucursales";

export const textosDeDisponibilidad: Readonly<Record<Disponibilidad, string>> = {
  hoy_aqui: "Hoy en tu sucursal",
  hoy: "Disponible hoy",
  otra_sucursal: "En otra sucursal",
  agotado: "Agotado",
};
