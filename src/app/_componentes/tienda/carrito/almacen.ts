"use client";
import { useSyncExternalStore } from "react";
import { z } from "zod";

export const claveDelCarrito = "carrito-de-la-tienda";
export const maximoDeLineas = 20;
export const maximoPorLinea = 50;

const esquemaDeLinea = z.object({
  productoId: z.uuid(),
  nombre: z.string().max(200),
  cantidad: z.number().int().min(1).max(maximoPorLinea),
  precioVisto: z.number().int().nonnegative().optional(),
});

const esquemaDelCarrito = z.object({
  version: z.literal(1),
  modalidad: z.enum(["recoger", "entrega"]),
  lineas: z.array(esquemaDeLinea).max(maximoDeLineas),
});

export type CarritoGuardado = z.infer<typeof esquemaDelCarrito>;
export type LineaGuardada = z.infer<typeof esquemaDeLinea>;
export type Modalidad = CarritoGuardado["modalidad"];

const vacio: CarritoGuardado = { version: 1, modalidad: "recoger", lineas: [] };

let textoEnMemoria: string | null = null;
let carritoEnMemoria: CarritoGuardado = vacio;
const oyentes = new Set<() => void>();

function leer(): CarritoGuardado {
  const texto = window.localStorage.getItem(claveDelCarrito);
  if (texto === textoEnMemoria) {
    return carritoEnMemoria;
  }
  textoEnMemoria = texto;
  carritoEnMemoria = vacio;
  if (texto !== null) {
    try {
      const leido = esquemaDelCarrito.safeParse(JSON.parse(texto));
      if (leido.success) {
        carritoEnMemoria = leido.data;
      }
    } catch {
      carritoEnMemoria = vacio;
    }
  }
  return carritoEnMemoria;
}

function guardar(nuevo: CarritoGuardado): void {
  window.localStorage.setItem(claveDelCarrito, JSON.stringify(nuevo));
  for (const oyente of oyentes) oyente();
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  const alCambiarEnOtraPestana = (evento: StorageEvent) => {
    if (evento.key === claveDelCarrito) avisar();
  };
  window.addEventListener("storage", alCambiarEnOtraPestana);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", alCambiarEnOtraPestana);
  };
}

export function useCarrito(): CarritoGuardado {
  return useSyncExternalStore(suscribir, leer, () => vacio);
}

export function useMontado(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

export function cantidadEnElCarrito(carrito: CarritoGuardado): number {
  return carrito.lineas.reduce((suma, linea) => suma + linea.cantidad, 0);
}

export type ResultadoDeAgregar = "agregado" | "ya_estaba" | "lleno";

export function agregarAlCarrito(producto: { readonly productoId: string; readonly nombre: string; readonly precioCentavos: number; readonly porUnidad: boolean }): ResultadoDeAgregar {
  const actual = leer();
  const existente = actual.lineas.find((linea) => linea.productoId === producto.productoId);
  if (existente !== undefined) {
    if (producto.porUnidad || existente.cantidad >= maximoPorLinea) {
      return "ya_estaba";
    }
    guardar({ ...actual, lineas: actual.lineas.map((linea) => (linea === existente ? { ...linea, cantidad: linea.cantidad + 1 } : linea)) });
    return "agregado";
  }
  if (actual.lineas.length >= maximoDeLineas) {
    return "lleno";
  }
  guardar({ ...actual, lineas: [...actual.lineas, { productoId: producto.productoId, nombre: producto.nombre, cantidad: 1, precioVisto: producto.precioCentavos }] });
  return "agregado";
}

export function cambiarCantidad(productoId: string, cantidad: number): void {
  const actual = leer();
  const limitada = Math.min(maximoPorLinea, Math.max(1, Math.trunc(cantidad)));
  guardar({ ...actual, lineas: actual.lineas.map((linea) => (linea.productoId === productoId ? { ...linea, cantidad: limitada } : linea)) });
}

export function quitarDelCarrito(productoId: string): void {
  const actual = leer();
  guardar({ ...actual, lineas: actual.lineas.filter((linea) => linea.productoId !== productoId) });
}

export function vaciarCarrito(): void {
  guardar({ ...leer(), lineas: [] });
}

export function fijarModalidad(modalidad: Modalidad): void {
  guardar({ ...leer(), modalidad });
}

export function aceptarPrecio(productoId: string, precioCentavos: number): void {
  const actual = leer();
  guardar({ ...actual, lineas: actual.lineas.map((linea) => (linea.productoId === productoId ? { ...linea, precioVisto: precioCentavos } : linea)) });
}
