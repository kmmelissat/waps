import type { ReactNode } from "react";
import { TiendaShell } from "../_componentes/tienda/tienda-shell";

export const dynamic = "force-dynamic";

export default function DisenoDeLaTienda({ children }: { readonly children: ReactNode }) {
  return <TiendaShell>{children}</TiendaShell>;
}
