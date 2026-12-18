import { diaLocal } from "./zona-horaria";

export interface VentaPagada {
  readonly pagadoEn: Date;
  readonly total: number;
}

export interface VentaDelDia {
  readonly dia: string;
  readonly total: number;
}

export interface ResumenDeVentas {
  readonly mes: number;
  readonly mesAnteriorMismosDias: number | null;
  readonly periodoComparado: { readonly mes: string; readonly hastaDia: number };
  readonly porDia: readonly VentaDelDia[];
}

const milisegundosPorDia = 86_400_000;
export const diasDeHistorialDeVentas = 62;

function mesAnterior(mes: string): string {
  const [anio, numero] = mes.split("-").map(Number);
  if (anio === undefined || numero === undefined) {
    throw new RangeError(`Mes inválido: ${mes}`);
  }
  return numero === 1 ? `${anio - 1}-12` : `${anio}-${String(numero - 1).padStart(2, "0")}`;
}

/** Ventas · Resumir lo vendido en el mes, frente al mes pasado, y en los últimos 7 días */
export function resumirVentas(ventas: readonly VentaPagada[], ahora: Date, zonaHoraria: string): ResumenDeVentas {
  const hoy = diaLocal(ahora, zonaHoraria);
  const mes = hoy.slice(0, 7);
  const anterior = mesAnterior(mes);
  const numeroDeDia = hoy.slice(8);
  const dias = Array.from({ length: 7 }, (_, indice) => diaLocal(new Date(ahora.getTime() - (6 - indice) * milisegundosPorDia), zonaHoraria));
  const diaDe = new Map<string, number>(dias.map((dia) => [dia, 0]));
  let delMes = 0;
  let delAnterior = 0;
  for (const venta of ventas) {
    const dia = diaLocal(venta.pagadoEn, zonaHoraria);
    if (dia.startsWith(mes)) {
      delMes += venta.total;
    } else if (dia.startsWith(anterior) && dia.slice(8) <= numeroDeDia) {
      delAnterior += venta.total;
    }
    const acumulado = diaDe.get(dia);
    if (acumulado !== undefined) {
      diaDe.set(dia, acumulado + venta.total);
    }
  }
  return {
    mes: delMes,
    mesAnteriorMismosDias: delAnterior > 0 ? delAnterior : null,
    periodoComparado: { mes: anterior, hastaDia: Number(numeroDeDia) },
    porDia: dias.map((dia) => ({ dia, total: diaDe.get(dia) ?? 0 })),
  };
}
