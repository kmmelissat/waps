import { z } from "zod";
import { esquemaConfiguracionComercio, esquemaPagos, esquemaReservas, esquemaTextosDeLaTienda, horasParaPagarPorDefecto, textosNeutrosDeLaTienda, type ConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { esquemaAgente, type ConfiguracionDelAgente } from "@/config/agente";
import type { Marca } from "@/dominio/marca";
import type { Ejecutor } from "./cliente";
import { comercio } from "./esquema";
import type { AjustesDeQuiebres } from "./inventario/quiebres";

const esquemaDeLoGuardado = z.object({ reservas: esquemaReservas }).loose();

const esquemaDeAjustes = z
  .object({
    zonaHoraria: z.string().min(1),
    tienda: esquemaTextosDeLaTienda,
    pagos: esquemaPagos,
    reorden: z.object({ reservaPorDefecto: z.number().int().nonnegative() }).loose(),
    contactos: z.array(z.object({ etiqueta: z.string(), telefono: z.string() })).default([]),
    categorias: z
      .array(
        z
          .object({
            codigo: z.string().default(""),
            nombre: z.string(),
            icono: z.string().optional(),
            campos: z.array(z.object({ clave: z.string(), etiqueta: z.string() }).loose()).default([]),
          })
          .loose(),
      )
      .default([]),
    sucursales: z
      .array(z.object({ codigo: z.string(), nombre: z.string(), direccion: z.string().optional(), horario: z.string().optional() }).loose())
      .default([]),
  })
  .loose();

export interface ContactoDelComercio {
  readonly etiqueta: string;
  readonly telefono: string;
}

export interface DatosDeSucursal {
  readonly codigo: string;
  readonly nombre: string;
  readonly direccion?: string | undefined;
  readonly horario?: string | undefined;
}

export interface AjustesDelPanel {
  readonly marca: Marca;
  readonly tienda: { readonly titulo: string; readonly subtitulo: string; readonly whatsapp?: string | undefined };
  readonly camposDeCategoria: Readonly<Record<string, readonly { readonly clave: string; readonly etiqueta: string }[]>>;
  readonly pagosSimulados: boolean;
  readonly zonaHoraria: string;
  readonly umbralPorAgotarse: number;
  readonly contactos: readonly ContactoDelComercio[];
  readonly sucursales: readonly DatosDeSucursal[];
  readonly iconosDeCategoria: Readonly<Record<string, string>>;
  readonly ordenDeCategorias: readonly string[];
}

const ajustesPorDefecto: AjustesDelPanel = { marca: configuracionTiendaCelulares.marca, tienda: textosNeutrosDeLaTienda, camposDeCategoria: {}, pagosSimulados: false, zonaHoraria: "America/El_Salvador", umbralPorAgotarse: 2, contactos: [], sucursales: [], iconosDeCategoria: {}, ordenDeCategorias: [] };

/** Configuración · Leer la configuración completa del comercio, validada */
export async function configuracionDelComercio(ejecutor: Ejecutor): Promise<ConfiguracionComercio> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    throw new Error("No hay un comercio configurado");
  }
  return esquemaConfiguracionComercio.parse(fila.configuracion);
}

/** Configuración · Leer la configuración del agente, o la de fábrica si todavía no hay comercio */
export async function configuracionDelAgenteDelComercio(ejecutor: Ejecutor): Promise<ConfiguracionDelAgente> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  return fila === undefined ? esquemaAgente.parse(undefined) : esquemaConfiguracionComercio.parse(fila.configuracion).agente;
}

const esquemaDeReorden = z
  .object({
    reorden: z
      .object({
        diasEntregaProveedorPorDefecto: z.number().int().positive(),
        reservaPorDefecto: z.number().int().nonnegative(),
        diasDeVentana: z.number().int().min(1).max(365).default(28),
        diasDeCobertura: z.number().int().min(0).max(365).default(14),
      })
      .loose(),
  })
  .loose();

const ajustesDeQuiebresPorDefecto: AjustesDeQuiebres = { diasDeVentana: 28, diasDeCobertura: 14, porDefecto: { diasDeEntregaProveedor: 7, reserva: 2 } };

/** Configuración · Leer la ventana, la cobertura y la regla por defecto del reorden */
export async function ajustesDeQuiebresDelComercio(ejecutor: Ejecutor): Promise<AjustesDeQuiebres> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return ajustesDeQuiebresPorDefecto;
  }
  const leido = esquemaDeReorden.safeParse(fila.configuracion);
  if (!leido.success) {
    return ajustesDeQuiebresPorDefecto;
  }
  const { reorden } = leido.data;
  return {
    diasDeVentana: reorden.diasDeVentana,
    diasDeCobertura: reorden.diasDeCobertura,
    porDefecto: { diasDeEntregaProveedor: reorden.diasEntregaProveedorPorDefecto, reserva: reorden.reservaPorDefecto },
  };
}

/** Configuración · Leer cuántas horas tiene un cliente para pagar antes de que venza su reserva */
export async function horasParaPagarDelComercio(ejecutor: Ejecutor): Promise<number> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return horasParaPagarPorDefecto;
  }
  return esquemaDeLoGuardado.parse(fila.configuracion).reservas.horasParaPagar;
}

/** Configuración · Leer la marca, la zona horaria y el umbral de poco inventario del comercio */
export async function ajustesDelPanelDelComercio(ejecutor: Ejecutor): Promise<AjustesDelPanel> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return ajustesPorDefecto;
  }
  const leido = esquemaDeAjustes.safeParse(fila.configuracion);
  if (!leido.success) {
    return ajustesPorDefecto;
  }
  return {
    marca: configuracionTiendaCelulares.marca,
    tienda: leido.data.tienda,
    pagosSimulados: leido.data.pagos.simulados,
    camposDeCategoria: Object.fromEntries(leido.data.categorias.map((c) => [c.codigo, c.campos.map((campo) => ({ clave: campo.clave, etiqueta: campo.etiqueta }))] as const)),
    zonaHoraria: leido.data.zonaHoraria,
    umbralPorAgotarse: leido.data.reorden.reservaPorDefecto,
    contactos: leido.data.contactos,
    sucursales: leido.data.sucursales,
    iconosDeCategoria: Object.fromEntries(leido.data.categorias.flatMap((c) => (c.icono === undefined ? [] : [[c.nombre, c.icono] as const]))),
    ordenDeCategorias: leido.data.categorias.map((c) => c.codigo),
  };
}
