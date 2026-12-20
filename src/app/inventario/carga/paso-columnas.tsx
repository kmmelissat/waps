"use client";
import type { EstadoDeHojaLeida, LecturaDelArchivo } from "@/dominio/carga-asistente";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { Button } from "../../_componentes/ui/button";

const etiquetasDeEstado: Readonly<Record<EstadoDeHojaLeida, string>> = {
  lista: "Lista para revisar",
  sin_categoria: "Falta elegir la categoría",
  sin_encabezados: "No encontré los encabezados",
  faltan_columnas: "Faltan columnas obligatorias",
  sin_filas: "Sin filas de datos",
};

export function PasoColumnas({ lectura, alCambiarArchivo }: { readonly lectura: LecturaDelArchivo; readonly alCambiarArchivo: () => void }) {
  return (
    <Tarjeta>
      <p className="font-semibold break-all">{lectura.nombreArchivo}</p>
      <ul aria-label="Hojas del archivo" className="mt-4 flex flex-col gap-3">
        {lectura.hojas.map((hoja) => (
          <li key={hoja.nombre} className="flex flex-col gap-1 rounded-xl bg-muted p-4 md:flex-row md:items-center md:justify-between">
            <span className="font-medium">{hoja.nombre}</span>
            <span className="text-sm text-muted-foreground">
              {hoja.categoria === null ? "Sin categoría" : hoja.categoria} · {etiquetasDeEstado[hoja.estado]}
            </span>
          </li>
        ))}
      </ul>
      <Button variant="outline" className="mt-6 w-full md:w-auto" onClick={alCambiarArchivo}>
        Cambiar archivo
      </Button>
    </Tarjeta>
  );
}
