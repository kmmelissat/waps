declare const marcaTipo: unique symbol;

export type Marcado<Base, Nombre extends string> = Base & { readonly [marcaTipo]: Nombre };

declare const marcaRefinamiento: unique symbol;

export type Refinado<Base, Nombre extends string> = Base & { readonly [marcaRefinamiento]: Nombre };

export type Centavos = Marcado<number, "Centavos">;
export type Cantidad = Marcado<number, "Cantidad">;
export type CantidadPositiva = Refinado<Cantidad, "Positiva">;
export type CentavosNoNegativos = Refinado<Centavos, "NoNegativos">;
export type Imei = Marcado<string, "Imei">;

export const roles = ["dueno", "sucursal", "repartidor"] as const;
export type Rol = (typeof roles)[number];

export const rolDelAgente = "agente";
export const rolesGuardados = [...roles, rolDelAgente] as const;

export const tiposDeRastreo = ["por_unidad", "por_cantidad"] as const;
export type TipoDeRastreo = (typeof tiposDeRastreo)[number];

export const condiciones = ["nuevo", "usado"] as const;
export type Condicion = (typeof condiciones)[number];
