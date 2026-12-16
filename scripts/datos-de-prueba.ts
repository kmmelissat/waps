export interface ModeloDeEquipo {
  readonly sku: string;
  readonly nombre: string;
  readonly marca: string;
  readonly almacenamiento: "64 GB" | "128 GB" | "256 GB";
  readonly color: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

export interface ModeloDeAccesorio {
  readonly sku: string;
  readonly nombre: string;
  readonly compatibilidad: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

export const equiposDePrueba: readonly ModeloDeEquipo[] = [
  { sku: "EQ-A1-64", nombre: "Teléfono Alfa A1 64 GB", marca: "Marca Alfa", almacenamiento: "64 GB", color: "Negro", precioCentavos: 12900, costoCentavos: 9500 },
  { sku: "EQ-A1-128", nombre: "Teléfono Alfa A1 128 GB", marca: "Marca Alfa", almacenamiento: "128 GB", color: "Azul", precioCentavos: 15900, costoCentavos: 11800 },
  { sku: "EQ-A2-128", nombre: "Teléfono Alfa A2 128 GB", marca: "Marca Alfa", almacenamiento: "128 GB", color: "Verde", precioCentavos: 21900, costoCentavos: 16500 },
  { sku: "EQ-A2-256", nombre: "Teléfono Alfa A2 256 GB", marca: "Marca Alfa", almacenamiento: "256 GB", color: "Negro", precioCentavos: 25900, costoCentavos: 19800 },
  { sku: "EQ-B1-64", nombre: "Teléfono Beta B1 64 GB", marca: "Marca Beta", almacenamiento: "64 GB", color: "Blanco", precioCentavos: 9900, costoCentavos: 7200 },
  { sku: "EQ-B1-128", nombre: "Teléfono Beta B1 128 GB", marca: "Marca Beta", almacenamiento: "128 GB", color: "Gris", precioCentavos: 12900, costoCentavos: 9600 },
  { sku: "EQ-B2-256", nombre: "Teléfono Beta B2 256 GB", marca: "Marca Beta", almacenamiento: "256 GB", color: "Azul", precioCentavos: 34900, costoCentavos: 27000 },
  { sku: "EQ-G1-128", nombre: "Teléfono Gama G1 128 GB", marca: "Marca Gama", almacenamiento: "128 GB", color: "Rojo", precioCentavos: 17900, costoCentavos: 13400 },
  { sku: "EQ-G1-256", nombre: "Teléfono Gama G1 256 GB", marca: "Marca Gama", almacenamiento: "256 GB", color: "Negro", precioCentavos: 21900, costoCentavos: 16700 },
  { sku: "EQ-G2-256", nombre: "Teléfono Gama G2 256 GB", marca: "Marca Gama", almacenamiento: "256 GB", color: "Plata", precioCentavos: 38900, costoCentavos: 30500 },
];

export const accesoriosDePrueba: readonly ModeloDeAccesorio[] = [
  { sku: "AC-FUN-A1", nombre: "Funda transparente Alfa A1", compatibilidad: "Alfa A1", precioCentavos: 800, costoCentavos: 300 },
  { sku: "AC-FUN-A2", nombre: "Funda transparente Alfa A2", compatibilidad: "Alfa A2", precioCentavos: 900, costoCentavos: 350 },
  { sku: "AC-FUN-B1", nombre: "Funda reforzada Beta B1", compatibilidad: "Beta B1", precioCentavos: 1200, costoCentavos: 500 },
  { sku: "AC-PRO-A1", nombre: "Protector de pantalla Alfa A1", compatibilidad: "Alfa A1", precioCentavos: 600, costoCentavos: 150 },
  { sku: "AC-PRO-B1", nombre: "Protector de pantalla Beta B1", compatibilidad: "Beta B1", precioCentavos: 600, costoCentavos: 150 },
  { sku: "AC-CAR-20", nombre: "Cargador USB-C 20 W", compatibilidad: "Universal", precioCentavos: 1500, costoCentavos: 700 },
  { sku: "AC-CAR-40", nombre: "Cargador USB-C 40 W", compatibilidad: "Universal", precioCentavos: 2500, costoCentavos: 1200 },
  { sku: "AC-CAB-1", nombre: "Cable USB-C 1 m", compatibilidad: "Universal", precioCentavos: 700, costoCentavos: 220 },
  { sku: "AC-CAB-2", nombre: "Cable USB-C 2 m", compatibilidad: "Universal", precioCentavos: 1000, costoCentavos: 340 },
  { sku: "AC-AUD-C", nombre: "Audífonos con cable", compatibilidad: "Universal", precioCentavos: 900, costoCentavos: 300 },
  { sku: "AC-AUD-I", nombre: "Audífonos inalámbricos", compatibilidad: "Universal", precioCentavos: 3500, costoCentavos: 1800 },
  { sku: "AC-BAT-10", nombre: "Batería externa 10 000 mAh", compatibilidad: "Universal", precioCentavos: 2200, costoCentavos: 1100 },
  { sku: "AC-AUT-S", nombre: "Soporte para auto", compatibilidad: "Universal", precioCentavos: 1300, costoCentavos: 500 },
  { sku: "AC-ESC-S", nombre: "Soporte de escritorio", compatibilidad: "Universal", precioCentavos: 1100, costoCentavos: 400 },
  { sku: "AC-MEM-64", nombre: "Tarjeta de memoria 64 GB", compatibilidad: "Universal", precioCentavos: 1400, costoCentavos: 800 },
  { sku: "AC-TRI-P", nombre: "Trípode pequeño", compatibilidad: "Universal", precioCentavos: 1600, costoCentavos: 650 },
  { sku: "AC-ARO-L", nombre: "Aro de luz", compatibilidad: "Universal", precioCentavos: 1900, costoCentavos: 900 },
  { sku: "AC-LIM-P", nombre: "Limpiador de pantalla", compatibilidad: "Universal", precioCentavos: 500, costoCentavos: 120 },
  { sku: "AC-COR-M", nombre: "Correa de muñeca", compatibilidad: "Universal", precioCentavos: 400, costoCentavos: 90 },
  { sku: "AC-ADA-A", nombre: "Adaptador de audio USB-C", compatibilidad: "Universal", precioCentavos: 800, costoCentavos: 280 },
];

export const contrasenaDePrueba = "demo-1234";

export const usuariosDePrueba = [
  { nombre: "Dueña Ejemplo", correo: "dueno@ejemplo.test", rol: "dueno", sucursales: [] },
  { nombre: "Encargado Centro", correo: "centro@ejemplo.test", rol: "sucursal", sucursales: ["centro"] },
  { nombre: "Repartidor Ejemplo", correo: "reparto@ejemplo.test", rol: "repartidor", sucursales: [] },
] as const;
