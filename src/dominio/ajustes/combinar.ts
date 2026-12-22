import type {
  AjustesDelComercio,
  ContactoAjustado,
  GarantiaAjustada,
  PagosAjustados,
  PromocionAjustada,
  SucursalAjustada,
} from "@/dominio/ajustes/validar";

export type BaseDeAjustes = {
  whatsapp?: string | undefined;
  contactos: ContactoAjustado[];
  horasParaPagar: number;
  sucursales: SucursalAjustada[];
  promociones: PromocionAjustada[];
  garantia?: GarantiaAjustada | undefined;
  pagos?: PagosAjustados | undefined;
};

export type PromocionEnVistaPrevia = PromocionAjustada & { estado: "vigente" | "vencida"; diasRestantes?: number };

export type VistaPreviaDeAjustes = {
  enlaceDeWhatsapp?: string;
  contactos: (ContactoAjustado & { enlace: string })[];
  plazoDeReserva: string;
  promociones: PromocionEnVistaPrevia[];
  sucursales: { codigo: string; nombre: string; direccion: string | undefined; horario: string }[];
  garantia?: GarantiaAjustada;
  pagos?: PagosAjustados;
};

const milisegundosPorDia = 86_400_000;

function combinarSucursales(base: SucursalAjustada[], ajustes: SucursalAjustada[] | undefined): SucursalAjustada[] {
  if (ajustes === undefined) return base;
  return base.map((original) => {
    const cambio = ajustes.find((sucursal) => sucursal.codigo === original.codigo);
    if (cambio === undefined) return original;
    return {
      ...original,
      nombre: cambio.nombre,
      ...(cambio.direccion === undefined ? {} : { direccion: cambio.direccion }),
      ...(cambio.horario === undefined ? {} : { horario: cambio.horario }),
    };
  });
}

/** Ajustes · Combinar lo guardado con la configuración de archivo, campo por campo */
export function combinarAjustes(base: BaseDeAjustes, ajustes: AjustesDelComercio): BaseDeAjustes {
  return {
    whatsapp: ajustes.whatsapp ?? base.whatsapp,
    contactos: ajustes.contactos ?? base.contactos,
    horasParaPagar: ajustes.horasParaPagar ?? base.horasParaPagar,
    sucursales: combinarSucursales(base.sucursales, ajustes.sucursales),
    promociones: ajustes.promociones ?? base.promociones,
    garantia: ajustes.garantia ?? base.garantia,
    pagos: ajustes.pagos ?? base.pagos,
  };
}

function describirPlazo(horas: number): string {
  if (horas === 1) return "1 hora";
  if (horas >= 24 && horas % 24 === 0) {
    const dias = horas / 24;
    return `${horas} horas (${dias} ${dias === 1 ? "día" : "días"})`;
  }
  return `${horas} horas`;
}

function diasEntre(desde: string, hasta: string): number {
  const [a, b] = [desde, hasta].map((texto) => {
    const [anio, mes, dia] = texto.split("-").map(Number);
    return Date.UTC(anio ?? 0, (mes ?? 1) - 1, dia ?? 1);
  });
  return Math.round(((b ?? 0) - (a ?? 0)) / milisegundosPorDia);
}

function describirPromocion(promocion: PromocionAjustada, hoy: string): PromocionEnVistaPrevia {
  if (promocion.vigenciaHasta === undefined) return { ...promocion, estado: "vigente" };
  if (promocion.vigenciaHasta < hoy) return { ...promocion, estado: "vencida" };
  return { ...promocion, estado: "vigente", diasRestantes: diasEntre(hoy, promocion.vigenciaHasta) };
}

const enlaceDeWhatsapp = (telefono: string) => `https://wa.me/${telefono}`;

/** Ajustes · Mostrar cómo quedaría lo que el dueño configuró */
export function vistaPreviaDeAjustes(combinado: BaseDeAjustes, hoy: string): VistaPreviaDeAjustes {
  return {
    ...(combinado.whatsapp === undefined ? {} : { enlaceDeWhatsapp: enlaceDeWhatsapp(combinado.whatsapp) }),
    contactos: combinado.contactos.map((contacto) => ({ ...contacto, enlace: enlaceDeWhatsapp(contacto.telefono) })),
    plazoDeReserva: describirPlazo(combinado.horasParaPagar),
    promociones: combinado.promociones.map((promocion) => describirPromocion(promocion, hoy)),
    sucursales: combinado.sucursales.map((sucursal) => ({
      codigo: sucursal.codigo,
      nombre: sucursal.nombre,
      direccion: sucursal.direccion,
      horario: sucursal.horario ?? "Sin horario",
    })),
    ...(combinado.garantia === undefined ? {} : { garantia: combinado.garantia }),
    ...(combinado.pagos === undefined ? {} : { pagos: combinado.pagos }),
  };
}
