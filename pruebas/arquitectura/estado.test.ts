import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function git(...argumentos: string[]): string {
  return execFileSync("git", argumentos, { encoding: "utf8" }).trim();
}

function ramaRemotaExiste(): boolean {
  try {
    git("rev-parse", "--verify", "--quiet", "origin/master");
    return true;
  } catch {
    return false;
  }
}

const estado = readFileSync("docs/estado.md", "utf8");

function fechaDeActualizacion(): string {
  const coincidencia = /Actualizado el (\d{2})\/(\d{2})\/(\d{4})/.exec(estado);
  if (coincidencia === null) throw new Error('docs/estado.md debe decir "Actualizado el dd/mm/aaaa" en su primer párrafo');
  return `${coincidencia[3] ?? ""}-${coincidencia[2] ?? ""}-${coincidencia[1] ?? ""}`;
}

describe("docs/estado.md al día con el repositorio", () => {
  it("su fecha de actualización no es anterior a la del último commit", () => {
    const ultimoCommit = git("log", "-1", "--format=%cs");
    expect(fechaDeActualizacion() >= ultimoCommit, `estado.md dice ${fechaDeActualizacion()} y el último commit es del ${ultimoCommit}: actualízalo`).toBe(true);
  });

  it.runIf(ramaRemotaExiste())("cada commit local sin subir (menos el último) aparece con su hash", () => {
    const hashes = git("log", "--format=%h", "origin/master..HEAD").split("\n").filter((hash) => hash !== "");
    const sinMencionar = hashes.slice(1).filter((hash) => !estado.includes(hash));
    expect(sinMencionar, "commits sin subir que docs/estado.md no menciona").toEqual([]);
  });

  it.runIf(ramaRemotaExiste())("todo commit fix: sin subir toca correcciones.md", () => {
    const lineas = git("log", "--format=%h %s", "origin/master..HEAD").split("\n").filter((linea) => /^\w+ fix(\(.+\))?:/.test(linea));
    const sinFila = lineas.filter((linea) => !git("show", "--name-only", "--format=", linea.split(" ")[0] ?? "").split("\n").includes("correcciones.md"));
    expect(sinFila, "commits fix: que no actualizaron correcciones.md").toEqual([]);
  });

  it("con el árbol limpio, ninguna sección dice «sin commit»", () => {
    if (git("status", "--porcelain") !== "") return;
    const pendientes = estado.split("\n").filter((linea) => linea.startsWith("## ") && /sin commit/i.test(linea));
    expect(pendientes, "secciones marcadas «sin commit» aunque no hay cambios pendientes").toEqual([]);
  });
});
