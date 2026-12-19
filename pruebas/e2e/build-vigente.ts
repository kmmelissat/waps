import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

export type RevisionDelBuild = { readonly alDia: true } | { readonly alDia: false; readonly motivo: string };

const instruccion = "Corre npm run build (o npm run check) antes de npm run e2e.";

function archivoMasNuevo(carpeta: string, raiz: string): { readonly ruta: string; readonly instante: number } | null {
  let masNuevo: { readonly ruta: string; readonly instante: number } | null = null;
  for (const entrada of readdirSync(carpeta, { recursive: true, withFileTypes: true })) {
    if (!entrada.isFile()) continue;
    const completa = path.join(entrada.parentPath, entrada.name);
    const instante = statSync(completa).mtimeMs;
    if (masNuevo === null || instante > masNuevo.instante) {
      masNuevo = { ruta: path.relative(raiz, completa).split(path.sep).join("/"), instante };
    }
  }
  return masNuevo;
}

export function revisarBuild(raiz: string): RevisionDelBuild {
  const archivoDelBuild = path.join(raiz, ".next", "BUILD_ID");
  if (!existsSync(archivoDelBuild)) {
    return { alDia: false, motivo: `No hay build de la app. ${instruccion}` };
  }
  const nuevo = archivoMasNuevo(path.join(raiz, "src"), raiz);
  if (nuevo !== null && nuevo.instante > statSync(archivoDelBuild).mtimeMs) {
    return { alDia: false, motivo: `El build es más viejo que ${nuevo.ruta}, y Playwright probaría el código anterior. ${instruccion}` };
  }
  return { alDia: true };
}
