import { configuracionComercioFicticio } from "./comercio-ficticio";
import { esquemaConfiguracionComercio } from "./esquema-comercio";
import { configuracionTiendaCelulares } from "./tienda-celulares";

const sucursalesFicticias: Readonly<Record<string, { readonly nombre: string; readonly direccion: string }>> = {
  cascadas: { nombre: "Boreal Centro", direccion: "Calle Principal 100" },
  tecla: { nombre: "Boreal Norte", direccion: "Avenida del Norte 45" },
  ana: { nombre: "Boreal Poniente", direccion: "Paseo del Poniente 12" },
  miguel: { nombre: "Boreal Oriente", direccion: "Avenida Oriente 307" },
  ahuachapan: { nombre: "Boreal Kiosco", direccion: "Plaza Mayor, kiosco 3" },
};

export const configuracionDemoEnLaNube = esquemaConfiguracionComercio.parse({
  ...configuracionTiendaCelulares,
  nombre: configuracionComercioFicticio.nombre,
  marca: configuracionComercioFicticio.marca,
  tienda: configuracionComercioFicticio.tienda,
  escaparate: configuracionComercioFicticio.escaparate,
  contactos: [],
  sucursales: configuracionTiendaCelulares.sucursales.map((sucursal) => {
    const ficticia = sucursalesFicticias[sucursal.codigo];
    if (ficticia === undefined) throw new Error(`Falta la sucursal ficticia de "${sucursal.codigo}"`);
    return { codigo: sucursal.codigo, nombre: ficticia.nombre, direccion: ficticia.direccion, horario: sucursal.horario };
  }),
});
