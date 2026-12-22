"use client";
import type { BloqueoDeAvance, EstadoDeHojaLeida } from "@/dominio/carga-asistente";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import { Button } from "../../_componentes/ui/button";
import { Selector } from "./selector";
import type { DatosDeLectura, HojaDetallada } from "./tipos";
import { VistaPrevia } from "./vista-previa";

export const valorOmitir = "__omitir";
const valorIgnorar = "__ignorar";

const etiquetasDeEstado: Readonly<Record<EstadoDeHojaLeida, string>> = {
  lista: "Lista para revisar",
  sin_categoria: "Falta elegir la categoría",
  sin_encabezados: "No encontré los encabezados",
  faltan_columnas: "Faltan columnas obligatorias",
  sin_filas: "Sin filas de datos",
};

const motivosDeBloqueo: Readonly<Partial<Record<BloqueoDeAvance, string>>> = {
  hoja_sin_categoria: "Elige la categoría de cada hoja, o marca la que no quieras cargar.",
  hoja_sin_columnas: "Empareja las columnas obligatorias de cada hoja para continuar.",
  sin_hojas_listas: "Ninguna hoja tiene filas para cargar.",
};

function etiquetaDe(hoja: HojaDetallada, clave: string): string {
  return hoja.definiciones.find((definicion) => definicion.clave === clave)?.etiqueta ?? clave;
}

function Marca({ seguridad, ignorada, repetida }: { readonly seguridad: "segura" | "dudosa" | "ninguna"; readonly ignorada: boolean; readonly repetida: boolean }) {
  if (repetida) {
    return <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${paleta.aviso}`}>Repetida: solo una columna puede ser esta</span>;
  }
  if (ignorada) {
    return <span className="text-xs text-muted-foreground">Se ignorará</span>;
  }
  return seguridad === "segura" ? (
    <span className="text-xs font-semibold text-muted-foreground">Emparejada</span>
  ) : (
    <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${paleta.aviso}`}>Revisa que sea esta</span>
  );
}

function Hoja({
  hoja,
  categorias,
  omitida,
  ocupado,
  alElegirCategoria,
  alCambiarColumna,
}: {
  readonly hoja: HojaDetallada;
  readonly categorias: DatosDeLectura["categorias"];
  readonly omitida: boolean;
  readonly ocupado: boolean;
  readonly alElegirCategoria: (valor: string) => void;
  readonly alCambiarColumna: (indice: number, clave: string | null) => void;
}) {
  const opcionesDeCategoria = [
    { valor: "", texto: "Elige la categoría" },
    ...categorias.map((categoria) => ({ valor: categoria.codigo, texto: categoria.nombre })),
    { valor: valorOmitir, texto: "No cargar esta hoja" },
  ];
  const opcionesDeColumna = [{ valor: valorIgnorar, texto: "Ignorar" }, ...hoja.definiciones.map((definicion) => ({ valor: definicion.clave, texto: `${definicion.etiqueta}${definicion.obligatoria ? " *" : ""}` }))];
  return (
    <li className="flex flex-col gap-4 rounded-xl bg-muted p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h3 className="font-semibold break-all">{hoja.nombre}</h3>
          <p className="text-sm text-muted-foreground">{omitida ? "No se cargará" : `${etiquetasDeEstado[hoja.estado]}${hoja.filasDeDatos > 0 ? ` · ${hoja.filasDeDatos} filas` : ""}`}</p>
        </div>
        <div className="lg:w-72">
          <Selector etiqueta="Categoría" detalleOculto={` de la hoja ${hoja.nombre}`} valor={omitida ? valorOmitir : (hoja.categoria ?? "")} opciones={opcionesDeCategoria} deshabilitado={ocupado} alCambiar={alElegirCategoria} />
        </div>
      </div>
      {!omitida && hoja.faltan.length > 0 ? <p className={`rounded-xl p-3 text-sm ${paleta.aviso}`}>Falta emparejar: {hoja.faltan.map((clave) => etiquetaDe(hoja, clave)).join(", ")}</p> : null}
      {omitida ? null : (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:items-start">
          {hoja.columnas.length > 0 ? (
            <ul aria-label={`Columnas de ${hoja.nombre}`} className="flex min-w-0 flex-col gap-3">
              {hoja.columnas.map((columna) => (
                <li key={columna.indice} className="grid gap-3 rounded-xl bg-background p-3 lg:grid-cols-[minmax(0,1fr)_13rem] lg:items-center lg:gap-y-1">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-medium wrap-break-word">{columna.encabezado === "" ? `Columna ${columna.indice + 1}` : columna.encabezado}</span>
                    <Marca seguridad={columna.seguridad} ignorada={columna.clave === null} repetida={columna.repetida === true} />
                  </div>
                  <p className="min-w-0 text-sm wrap-anywhere text-muted-foreground lg:col-start-1">{columna.ejemplos.length === 0 ? "Sin ejemplos" : columna.ejemplos.join(" · ")}</p>
                  <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                    <Selector
                      etiqueta="Es"
                      etiquetaSoloEnCelular
                      detalleOculto={` la columna ${columna.encabezado === "" ? columna.indice + 1 : columna.encabezado} de ${hoja.nombre}`}
                      valor={columna.clave ?? valorIgnorar}
                      opciones={opcionesDeColumna}
                      deshabilitado={ocupado}
                      alCambiar={(valor) => {
                        alCambiarColumna(columna.indice, valor === valorIgnorar ? null : valor);
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Las columnas aparecen al elegir la categoría y encontrar los encabezados.</p>
          )}
          <VistaPrevia hoja={hoja} />
        </div>
      )}
    </li>
  );
}

export function PasoColumnas({
  datos,
  omitidas,
  bloqueo,
  ocupado,
  error,
  alElegirCategoria,
  alCambiarColumna,
  alCambiarArchivo,
  alContinuar,
}: {
  readonly datos: DatosDeLectura;
  readonly omitidas: ReadonlySet<string>;
  readonly bloqueo: BloqueoDeAvance | null;
  readonly ocupado: boolean;
  readonly error: string | null;
  readonly alElegirCategoria: (hoja: string, valor: string) => void;
  readonly alCambiarColumna: (hoja: string, indice: number, clave: string | null) => void;
  readonly alCambiarArchivo: () => void;
  readonly alContinuar: () => void;
}) {
  const motivo = bloqueo === null ? null : (motivosDeBloqueo[bloqueo] ?? null);
  return (
    <Tarjeta>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="font-semibold break-all">{datos.nombreArchivo}</p>
          <p className="mt-1 text-sm text-muted-foreground">Elige la categoría de cada hoja y revisa qué es cada columna. Las marcadas con * son obligatorias.</p>
        </div>
        <Button variant="outline" className="w-full lg:w-auto" disabled={ocupado} onClick={alCambiarArchivo}>
          Cambiar archivo
        </Button>
      </div>
      {error === null ? null : (
        <p role="alert" className={`mt-4 rounded-xl p-4 ${paleta.error}`}>
          {error}
        </p>
      )}
      <div role="status" className={ocupado ? "mt-4 text-sm font-medium text-muted-foreground" : undefined}>
        {ocupado ? "Aplicando el cambio…" : null}
      </div>
      <ul aria-label="Hojas del archivo" aria-busy={ocupado} className="mt-4 flex flex-col gap-4">
        {datos.hojas.map((hoja) => (
          <Hoja
            key={hoja.nombre}
            hoja={hoja}
            categorias={datos.categorias}
            omitida={omitidas.has(hoja.nombre)}
            ocupado={ocupado}
            alElegirCategoria={(valor) => {
              alElegirCategoria(hoja.nombre, valor);
            }}
            alCambiarColumna={(indice, clave) => {
              alCambiarColumna(hoja.nombre, indice, clave);
            }}
          />
        ))}
      </ul>
      {motivo === null ? null : <p className="mt-6 text-sm text-muted-foreground lg:text-right">{motivo}</p>}
      <div className={`sticky bottom-20 rounded-xl bg-background/90 p-3 backdrop-blur lg:static lg:ml-auto lg:w-fit lg:bg-transparent lg:p-0 ${motivo === null ? "mt-6" : "mt-2"}`}>
        <Button size="lg" className="w-full lg:w-auto" disabled={bloqueo !== null || ocupado} onClick={alContinuar}>
          Continuar
        </Button>
      </div>
    </Tarjeta>
  );
}
