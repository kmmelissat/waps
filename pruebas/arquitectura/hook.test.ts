import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function consultarHook(comando: unknown): { decision: string | null; motivo: string | null } {
  const ejecucion = spawnSync("node", [".claude/hooks/pedir-confirmacion.mjs"], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command: comando } }),
    encoding: "utf8",
  });
  expect(ejecucion.status).toBe(0);
  if (ejecucion.stdout.trim() === "") {
    return { decision: null, motivo: null };
  }
  const salida = JSON.parse(ejecucion.stdout) as {
    hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string };
  };
  return { decision: salida.hookSpecificOutput.permissionDecision, motivo: salida.hookSpecificOutput.permissionDecisionReason };
}

describe("hook que pide confirmación para borrar, mover o copiar", () => {
  const debenPedir = [
    "rm archivo.txt",
    "rm -rf carpeta",
    "cd x && rm -r y",
    "ls; mv a b",
    "cp -R $ORIGEN/. destino/",
    "cp a b",
    "sudo rm -rf /tmp/x",
    "echo hola | xargs rm",
    "/bin/rm archivo",
    "rsync -a a/ b/",
    "find . -name '*.bak' -delete",
    "find . -type f -exec rm {} +",
    "git clean -fd",
    "git rm archivo.ts",
    "git mv a.ts b.ts",
    "git checkout -- archivo.ts",
    "git reset --hard HEAD~1",
    "sed -i.bak 's/a/b/' archivo.ts",
    "truncate -s 0 archivo",
    "echo $(rm x)",
    "unlink enlace",
  ];

  const noDebenPedir = [
    "ls -la",
    "npm run check",
    "git status",
    "git diff --stat",
    "git log --oneline",
    "cat archivo.md",
    "grep -rn 'cp' src",
    "docker compose up -d --wait",
    "npx tsc --noEmit",
    "echo formato",
    "node scripts/mapa.ts",
  ];

  it.each(debenPedir)("pide confirmación: %s", (comando) => {
    const resultado = consultarHook(comando);
    expect(resultado.decision).toBe("ask");
    expect(resultado.motivo).toContain("confirmación");
  });

  it.each(noDebenPedir)("no interrumpe: %s", (comando) => {
    expect(consultarHook(comando).decision).toBeNull();
  });

  it("ignora entradas que no son comandos", () => {
    expect(consultarHook(undefined).decision).toBeNull();
  });
});

describe("el repositorio no guarda copias de respaldo", () => {
  it("no hay archivos .bak ni .orig fuera de node_modules, .git, .next y .playwright-browsers", () => {
    const ignoradas = new Set(["node_modules", ".git", ".next", ".playwright-browsers", "test-results"]);
    const encontrados = readdirSync(".", { recursive: true, withFileTypes: true })
      .filter((entrada) => entrada.isFile() && /\.(bak|orig)$/.test(entrada.name))
      .map((entrada) => path.join(entrada.parentPath, entrada.name))
      .filter((ruta) => !ruta.split(path.sep).some((parte) => ignoradas.has(parte)));
    expect(encontrados).toEqual([]);
  });
});
