const tonos: Readonly<Record<string, string>> = {
  negro: "#1d1d1f",
  blanco: "#f5f5f7",
  plata: "#e3e4e6",
  gris: "#8e8e93",
  "gris espacial": "#53535a",
  "titanio gris": "#8b8a86",
  "titanio natural": "#bdb4a8",
  "titanio negro": "#2e2e30",
  "titanio blanco": "#e6e4df",
  "titanio desierto": "#c4a98a",
  medianoche: "#20242e",
  estelar: "#efe9de",
  dorado: "#e6d3b1",
  rosa: "#f4c4d3",
  lavanda: "#c9b9e8",
  morado: "#7e5bd1",
  azul: "#3d6fd6",
  "azul hielo": "#bcd8ea",
  ultramarino: "#8fa6f5",
  verde: "#4e8c69",
  rojo: "#c8323c",
  amarillo: "#f2d04b",
  naranja: "#ee7d33",
  "naranja cosmico": "#e8742f",
};

export const colorInicialDeProducto = "#3d6fd6";

function normalizar(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function colorDelProducto(nombre: string | null): string | null {
  return nombre === null ? null : (tonos[normalizar(nombre)] ?? null);
}
