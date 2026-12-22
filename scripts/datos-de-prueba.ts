export interface ModeloDeEquipo {
  readonly sku: string;
  readonly nombre: string;
  readonly marca: string;
  readonly almacenamiento: "64 GB" | "128 GB" | "256 GB" | "512 GB" | "1 TB";
  readonly color: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

export interface ModeloDeAccesorio {
  readonly sku: string;
  readonly nombre: string;
  readonly categoria?: "audio";
  readonly compatibilidad: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

export const equiposDePrueba: readonly ModeloDeEquipo[] = [
  { sku: "IP-15-128", nombre: "iPhone 15 128 GB", marca: "Apple", almacenamiento: "128 GB", color: "Negro", precioCentavos: 69900, costoCentavos: 59000 },
  { sku: "IP-16-128", nombre: "iPhone 16 128 GB", marca: "Apple", almacenamiento: "128 GB", color: "Ultramarino", precioCentavos: 79900, costoCentavos: 68000 },
  { sku: "IP-16-256", nombre: "iPhone 16 256 GB", marca: "Apple", almacenamiento: "256 GB", color: "Rosa", precioCentavos: 89900, costoCentavos: 77000 },
  { sku: "IP-16P-256", nombre: "iPhone 16 Pro 256 GB", marca: "Apple", almacenamiento: "256 GB", color: "Titanio natural", precioCentavos: 109900, costoCentavos: 94000 },
  { sku: "IP-17-256", nombre: "iPhone 17 256 GB", marca: "Apple", almacenamiento: "256 GB", color: "Negro", precioCentavos: 99900, costoCentavos: 86000 },
  { sku: "IP-17PM-512", nombre: "iPhone 17 Pro Max 512 GB", marca: "Apple", almacenamiento: "512 GB", color: "Naranja cósmico", precioCentavos: 159900, costoCentavos: 140000 },
  { sku: "SG-A16-128", nombre: "Samsung Galaxy A16 128 GB", marca: "Samsung", almacenamiento: "128 GB", color: "Negro", precioCentavos: 20900, costoCentavos: 16500 },
  { sku: "SG-A36-256", nombre: "Samsung Galaxy A36 256 GB", marca: "Samsung", almacenamiento: "256 GB", color: "Lavanda", precioCentavos: 39900, costoCentavos: 32000 },
  { sku: "SG-S25-256", nombre: "Samsung Galaxy S25 256 GB", marca: "Samsung", almacenamiento: "256 GB", color: "Azul hielo", precioCentavos: 79900, costoCentavos: 66000 },
  { sku: "SG-S25U-512", nombre: "Samsung Galaxy S25 Ultra 512 GB", marca: "Samsung", almacenamiento: "512 GB", color: "Titanio gris", precioCentavos: 129900, costoCentavos: 110000 },
];

export interface ModeloDeOtroEquipo {
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: "computadoras" | "tabletas" | "relojes" | "consolas" | "drones";
  readonly marca: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

export const otrosEquiposDePrueba: readonly ModeloDeOtroEquipo[] = [
  { sku: "MB-AIR13", nombre: "MacBook Air 13\" M3 256 GB", categoria: "computadoras", marca: "Apple", precioCentavos: 99900, costoCentavos: 86000 },
  { sku: "MB-AIR15", nombre: "MacBook Air 15\" M3 512 GB", categoria: "computadoras", marca: "Apple", precioCentavos: 129900, costoCentavos: 112000 },
  { sku: "MB-PRO14", nombre: "MacBook Pro 14\" M4 512 GB", categoria: "computadoras", marca: "Apple", precioCentavos: 159900, costoCentavos: 139000 },
  { sku: "IPD-10", nombre: "iPad 10.ª gen 64 GB", categoria: "tabletas", marca: "Apple", precioCentavos: 34900, costoCentavos: 29000 },
  { sku: "IPD-AIR11", nombre: "iPad Air 11\" 128 GB", categoria: "tabletas", marca: "Apple", precioCentavos: 59900, costoCentavos: 51000 },
  { sku: "IPD-PRO11", nombre: "iPad Pro 11\" 256 GB", categoria: "tabletas", marca: "Apple", precioCentavos: 99900, costoCentavos: 86000 },
  { sku: "AW-SE", nombre: "Apple Watch SE 40 mm", categoria: "relojes", marca: "Apple", precioCentavos: 24900, costoCentavos: 20500 },
  { sku: "AW-S10", nombre: "Apple Watch Series 10 42 mm", categoria: "relojes", marca: "Apple", precioCentavos: 39900, costoCentavos: 33000 },
  { sku: "AW-ULTRA", nombre: "Apple Watch Ultra 2", categoria: "relojes", marca: "Apple", precioCentavos: 79900, costoCentavos: 68000 },
  { sku: "CO-PS5", nombre: "PlayStation 5 Slim", categoria: "consolas", marca: "Sony", precioCentavos: 49900, costoCentavos: 42000 },
  { sku: "CO-NSW", nombre: "Nintendo Switch OLED", categoria: "consolas", marca: "Nintendo", precioCentavos: 34900, costoCentavos: 28500 },
  { sku: "DJI-MINI4", nombre: "DJI Mini 4 Pro", categoria: "drones", marca: "DJI", precioCentavos: 75900, costoCentavos: 64000 },
  { sku: "DJI-POCKET3", nombre: "DJI Osmo Pocket 3", categoria: "drones", marca: "DJI", precioCentavos: 51900, costoCentavos: 43000 },
  { sku: "DJI-OSMO7", nombre: "DJI Osmo Mobile 7", categoria: "drones", marca: "DJI", precioCentavos: 13900, costoCentavos: 10500 },
];

const nombresDePila: readonly string[] = [
  "Ana", "Luis", "Carla", "Mario", "Marta", "José", "Sofía", "Diego", "Valeria", "Ricardo", "Daniela", "Andrés", "Lucía", "Fernando", "Paola", "Jorge", "Karla", "Óscar", "Elena", "Tomás",
  "Gabriela", "Rodrigo", "Mónica", "Hugo", "Verónica", "Samuel", "Beatriz", "Carlos", "Natalia", "Iván", "Patricia", "Roberto", "Claudia", "Eduardo", "Silvia", "Walter", "Rebeca", "Manuel", "Alejandra", "Cristian",
  "Yesenia", "Francisco", "Mariela", "Kevin", "Rosa", "Néstor", "Ingrid", "Alexis", "Wendy", "Josué", "Lorena", "Pablo", "Mayra", "Emilio", "Fátima", "Adrián", "Brenda", "Julio", "Nancy", "Rafael",
];

const apellidosDePrueba: readonly string[] = [
  "López", "Pérez", "Mena", "Alas", "Ruiz", "Rivas", "Castillo", "Herrera", "Cruz", "Flores", "Mejía", "Quintanilla", "Barrera", "Ortiz", "Guerrero", "Salazar", "Menjívar", "Villalta", "Rosales", "Aguilar",
  "Portillo", "Ayala", "Escobar", "Cárcamo", "Landaverde", "Hernández", "Orellana", "Argueta", "Funes", "Cañas", "Serrano", "Medrano", "Interiano", "Peña", "Cortez", "Amaya", "Linares", "Sandoval", "Rauda", "Abrego",
  "Bonilla", "Henríquez", "Pineda", "Zelaya", "Guardado", "Chávez", "Molina", "Rivera", "Alvarenga", "Martínez", "Reyes", "Campos", "Zepeda", "Lazo", "Vásquez", "Cerén", "Deras", "Mancía", "Nolasco", "Umaña",
];

export const clientesDePrueba: readonly string[] = Array.from({ length: 1800 }, (_, indice) => {
  const nombre = nombresDePila[indice % nombresDePila.length] ?? "";
  const vuelta = Math.floor(indice / nombresDePila.length);
  const apellido = apellidosDePrueba[((indice % nombresDePila.length) * 7 + vuelta) % apellidosDePrueba.length] ?? "";
  return `${nombre} ${apellido}`;
});

export function telefonoDeClienteDePrueba(indice: number): string {
  return `7${String(100 + ((indice * 7) % 900)).padStart(3, "0")}-${String(1000 + ((indice * 7919) % 9000)).padStart(4, "0")}`;
}

export const skusMasVendidos: readonly string[] = [
  "AC-FUN-16",
  "AC-VID-16",
  "IP-16-128",
  "AC-CAR-20",
  "AC-CAB-1",
  "SG-A16-128",
  "AC-AIR-4",
  "IP-15-128",
  "AC-FUN-S25",
  "AC-MAG-15",
];

export const existenciasFinalesForzadas: Readonly<Record<string, number>> = {
  "IP-16-128|tecla": 0,
  "IP-15-128|miguel": 0,
  "AC-CAR-20|ana": 0,
  "SG-A16-128|ahuachapan": 0,
  "AC-FUN-16|ahuachapan": 0,
  "IP-15-128|cascadas": 2,
  "SG-A16-128|tecla": 2,
  "IP-16-128|ana": 2,
};

export const direccionesPorSucursalDePrueba: Readonly<Record<string, readonly string[]>> = {
  cascadas: [
    "Residencial Las Cascadas, pasaje 4 casa 18, Antiguo Cuscatlán",
    "Residencial Altos de Cuscatlán, senda 2 casa 31, Antiguo Cuscatlán",
    "Urbanización Madre Selva, calle Los Abetos 14, Antiguo Cuscatlán",
    "Colonia Jardines de la Hacienda, pasaje 3 casa 9, Antiguo Cuscatlán",
    "Colonia San Benito, paseo General Escalón 3500, San Salvador",
  ],
  tecla: [
    "Santa Tecla, 3.ª calle poniente 9-4, La Libertad",
    "Urbanización Jardines de Merliot, polígono C casa 7, Santa Tecla",
    "Colonia Las Delicias, avenida Manuel Gallardo 5-12, Santa Tecla",
    "Residencial Ciudad Merliot, senda 5 casa 20, Santa Tecla",
  ],
  ana: [
    "Colonia Santa Lucía, 14.ª avenida sur 25, Santa Ana",
    "Residencial Los Almendros, polígono B casa 12, Santa Ana",
    "Barrio San Sebastián, 7.ª calle oriente 38, Santa Ana",
    "Colonia Las Palmeras, pasaje 2 casa 5, Santa Ana",
  ],
  miguel: [
    "Colonia Ciudad Jardín, calle Chaparrastique 45, San Miguel",
    "Barrio La Merced, 4.ª avenida norte 112, San Miguel",
    "Residencial Jardines de San Miguel, pasaje 6 casa 22, San Miguel",
    "Colonia Roosevelt, 11.ª calle poniente 310, San Miguel",
  ],
  ahuachapan: [
    "Barrio San Juan, 2.ª avenida sur 16, Ahuachapán",
    "Colonia El Calvario, calle al Parque 9, Ahuachapán",
    "Colonia San José, pasaje 1 casa 8, Ahuachapán",
    "Barrio Concepción, 6.ª calle poniente 24, Ahuachapán",
  ],
};

export const direccionesGenericasDePrueba: readonly string[] = ["Colonia Centro, calle Principal 12", "Residencial Los Pinos, pasaje 3 casa 14", "Barrio San Antonio, 4.ª avenida 21"];

export const referenciasDeEntregaDePrueba: readonly (string | null)[] = [
  "Portón negro, junto a la panadería",
  null,
  "Casa de dos pisos con rejas blancas",
  "Frente al parque, timbre del segundo piso",
  null,
  "Esquina con tienda de abarrotes",
];

export const motivosDeEntregaFallidaDePrueba: readonly string[] = [
  "Nadie atendió en la dirección",
  "El cliente pidió reprogramar para mañana",
];

export const pesoDeSucursalesDePrueba: Readonly<Record<string, number>> = { cascadas: 30, tecla: 22, ana: 18, miguel: 18, ahuachapan: 12 };

export const horasDeVentaDePrueba: readonly number[] = [10, 10, 11, 11, 11, 12, 12, 12, 13, 13, 14, 14, 15, 15, 15, 16, 16, 17, 17, 18];

export const accesoriosDePrueba: readonly ModeloDeAccesorio[] = [
  { sku: "AC-FUN-16", nombre: "Funda transparente iPhone 16", compatibilidad: "iPhone 16", precioCentavos: 1900, costoCentavos: 600 },
  { sku: "AC-FUN-17", nombre: "Funda MagSafe iPhone 17", compatibilidad: "iPhone 17", precioCentavos: 3900, costoCentavos: 1400 },
  { sku: "AC-FUN-S25", nombre: "Funda reforzada Galaxy S25", compatibilidad: "Galaxy S25", precioCentavos: 2400, costoCentavos: 800 },
  { sku: "AC-VID-16", nombre: "Vidrio templado iPhone 16", compatibilidad: "iPhone 16", precioCentavos: 1200, costoCentavos: 250 },
  { sku: "AC-VID-S25", nombre: "Vidrio templado Galaxy S25", compatibilidad: "Galaxy S25", precioCentavos: 1200, costoCentavos: 250 },
  { sku: "AC-CAR-20", nombre: "Cargador USB-C 20 W", compatibilidad: "Universal", precioCentavos: 1900, costoCentavos: 800 },
  { sku: "AC-CAR-35", nombre: "Cargador USB-C 35 W doble", compatibilidad: "Universal", precioCentavos: 3500, costoCentavos: 1600 },
  { sku: "AC-MAG-15", nombre: "Cargador inalámbrico MagSafe", compatibilidad: "iPhone", precioCentavos: 3900, costoCentavos: 2000 },
  { sku: "AC-CAB-1", nombre: "Cable USB-C a USB-C 1 m", compatibilidad: "Universal", precioCentavos: 1200, costoCentavos: 350 },
  { sku: "AC-CAB-2", nombre: "Cable USB-C a USB-C 2 m", compatibilidad: "Universal", precioCentavos: 1600, costoCentavos: 500 },
  { sku: "AC-AIR-4", nombre: "AirPods 4", compatibilidad: "iPhone", precioCentavos: 12900, costoCentavos: 10500 },
  { sku: "AC-AIRP-2", nombre: "AirPods Pro 2", compatibilidad: "iPhone", precioCentavos: 24900, costoCentavos: 20500 },
  { sku: "AC-BAT-10", nombre: "Batería externa 10 000 mAh", compatibilidad: "Universal", precioCentavos: 2900, costoCentavos: 1400 },
  { sku: "AC-ESC-S", nombre: "Soporte de escritorio", compatibilidad: "Universal", precioCentavos: 1500, costoCentavos: 500 },
  { sku: "AC-AUT-S", nombre: "Soporte para auto MagSafe", compatibilidad: "iPhone", precioCentavos: 2500, costoCentavos: 900 },
  { sku: "AC-MEM-128", nombre: "Tarjeta de memoria 128 GB", compatibilidad: "Universal", precioCentavos: 1900, costoCentavos: 1000 },
  { sku: "AC-PEN-2", nombre: "Apple Pencil 2.ª gen", compatibilidad: "iPad", precioCentavos: 11900, costoCentavos: 9500 },
  { sku: "AC-CORREA-W", nombre: "Correa deportiva Apple Watch", compatibilidad: "Apple Watch", precioCentavos: 3500, costoCentavos: 1200 },
  { sku: "AC-AIRTAG", nombre: "AirTag", compatibilidad: "iPhone", precioCentavos: 2900, costoCentavos: 2100 },
  { sku: "JBL-GO4", nombre: "JBL Go 4", categoria: "audio", compatibilidad: "Bocina portátil", precioCentavos: 4900, costoCentavos: 3200 },
  { sku: "JBL-CLIP5", nombre: "JBL Clip 5", categoria: "audio", compatibilidad: "Bocina portátil", precioCentavos: 7900, costoCentavos: 5400 },
  { sku: "JBL-FLIP6", nombre: "JBL Flip 6", categoria: "audio", compatibilidad: "Bocina portátil", precioCentavos: 12900, costoCentavos: 9000 },
  { sku: "JBL-CHARGE5", nombre: "JBL Charge 5", categoria: "audio", compatibilidad: "Bocina portátil", precioCentavos: 17900, costoCentavos: 12500 },
  { sku: "JBL-TUNE520", nombre: "JBL Tune 520BT", categoria: "audio", compatibilidad: "Audífonos", precioCentavos: 4900, costoCentavos: 3000 },
];

export const contrasenaDePrueba = "demo-1234";

export const usuariosDePrueba = [
  { nombre: "Dueña Ejemplo", correo: "dueno@ejemplo.test", rol: "dueno", sucursales: [] },
  { nombre: "Encargado Las Cascadas", correo: "cascadas@ejemplo.test", rol: "sucursal", sucursales: ["cascadas"] },
  { nombre: "Repartidor Ejemplo", correo: "reparto@ejemplo.test", rol: "repartidor", sucursales: [] },
] as const;
