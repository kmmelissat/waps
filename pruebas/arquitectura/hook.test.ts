import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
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
    "rm -f archivo.txt",
    "ls; mv a b",
    "cp -R $ORIGEN/. destino/",
    "cp a b",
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

describe("hook que bloquea escribir archivos del proyecto con un script o una redirección", () => {
  const debenBloquear = [
    "python3 - <<'EOF'\nEOF",
    "python3 - <<EOF\nprint(1)\nEOF",
    "python - <<'EOF'\nx = 1\nEOF",
    "python3 <<'EOF'\nprint(1)\nEOF",
    "node - <<'EOF'\nconsole.log(1)\nEOF",
    "tsx - <<'EOF'\nconsole.log(1)\nEOF",
    "cd waps && python3 - <<'EOF'\nEOF",
    "cat >> docs/x.md <<'EOF'\nEOF",
    "cat >> docs/x.md <<EOF\nEOF",
    "python3 -c \"open('docs/pendientes.md', 'a').write('x')\"",
    "echo hola >> docs/pendientes.md",
    "npm run mapa > docs/mapa-de-funciones.md",
    "sed -i.bak 's/a/b/' archivo.ts",
    "sed -i 's/a/b/' src/a.ts",
    "sed -i '' 's/a/b/' /dev/null",
    "cd waps && sed -n 1,5p a.ts && sed -i.x 's/a/b/' b.ts",
  ];

  it.each(debenBloquear)("bloquea: %s", (comando) => {
    const resultado = consultarHook(comando);
    expect(resultado.decision).toBe("deny");
    expect(resultado.motivo).toContain("Edit");
  });

  it.each(["sed -n 1,5p src/a.ts", "sed 's/a/b/' src/a.ts", "grep -n sed archivo"])("deja pasar un sed que no modifica el archivo: %s", (comando) => {
    expect(consultarHook(comando).decision).toBeNull();
  });

  const otrasEscrituras = [
    "python3 - <<'EOF'\np='src/config/estados.ts'\nopen(p,'w').write('x')\nEOF",
    "python -c \"open('docs/pendientes.md', 'a').write('x')\"",
    "python3 -c \"from pathlib import Path; Path('src/a.ts').write_text('x')\"",
    "perl -pi -e 's/a/b/' src/config/estados.ts",
    "perl -i.bak -pe 's/a/b/' docs/pendientes.md",
    "ruby -i -pe '$_.upcase!' scripts/check.ts",
    "node -e \"require('fs').writeFileSync('src/a.ts','x')\"",
    "tsx -e \"import('node:fs').then(f => f.appendFileSync('docs/a.md','x'))\"",
    "cat > src/dominio/nuevo.ts <<'EOF'\nexport const a = 1;\nEOF",
    "echo hola >> docs/pendientes.md",
    "echo hola > ./pruebas/datos/x.test.ts",
    "echo hola >src/a.ts",
    "npm run mapa > docs/mapa-de-funciones.md",
    "printf x | tee src/a.ts",
    "printf x | tee -a docs/pendientes.md",
    "cat > /Users/alguien/waps/src/a.ts <<'EOF'\nx\nEOF",
  ];

  const noDebenBloquearNiPedir = [
    "python3 -c \"print(1 + 1)\"",
    "python3 scripts/otro.py",
    "node scripts/mapa.ts",
    "node -e \"console.log(process.version)\"",
    "perl -ne 'print if /a/' src/a.ts",
    "echo hola > /tmp/salida.txt",
    "echo hola > /private/tmp/claude/scratchpad/prueba-hook.txt",
    "ls src 2>&1 | head",
    "npm run check > /dev/null 2>&1",
    "grep -rn \"a>b\" src",
    "git diff > /tmp/cambios.patch",
    "cat src/config/estados.ts",
    "python3 -c \"open('/private/tmp/claude/scratchpad/a.txt', 'w').write('x')\"",
  ];

  it.each(otrasEscrituras)("bloquea: %s", (comando) => {
    const resultado = consultarHook(comando);
    expect(resultado.decision).toBe("deny");
    expect(resultado.motivo).toContain("Edit");
  });

  it.each(noDebenBloquearNiPedir)("no interrumpe: %s", (comando) => {
    expect(consultarHook(comando).decision).toBeNull();
  });

  it("settings.json también lo niega con reglas de permisos para los intérpretes con script por entrada estándar", () => {
    const ajustes = JSON.parse(readFileSync(".claude/settings.json", "utf8")) as { permissions?: { deny?: string[] } };
    expect(ajustes.permissions?.deny).toEqual(expect.arrayContaining(["Bash(python3 -:*)", "Bash(python -:*)"]));
  });
});

describe("hook que bloquea el borrado recursivo", () => {
  const debenBloquear = [
    "rm -r carpeta",
    "rm -rf carpeta",
    "rm -fr carpeta",
    "rm -Rf carpeta",
    "rm -R carpeta",
    "rm -rfv carpeta",
    "rm -f -r carpeta",
    "rm carpeta -r",
    "rm --recursive carpeta",
    "rm --force --recursive carpeta",
    "cd x && rm -r y",
    "ls; rm -rf y",
    "sudo rm -rf /tmp/x",
    "/bin/rm -rf archivo",
    "echo hola | xargs rm -rf",
    "echo $(rm -rf x)",
  ];

  const noDebenBloquear = [
    "rm archivo.txt",
    "rm -f archivo.txt",
    "rm a; echo -r",
    "grep -r foo src",
    "ls -r",
    "echo rm -rf",
    "git status",
    "npm run check",
  ];

  it.each(debenBloquear)("bloquea: %s", (comando) => {
    const resultado = consultarHook(comando);
    expect(resultado.decision).toBe("deny");
    expect(resultado.motivo).toContain("recursivo");
  });

  it.each(noDebenBloquear)("no bloquea: %s", (comando) => {
    expect(consultarHook(comando).decision).not.toBe("deny");
  });

  it("settings.json también lo niega con reglas de permisos", () => {
    const ajustes = JSON.parse(readFileSync(".claude/settings.json", "utf8")) as { permissions?: { deny?: string[] } };
    expect(ajustes.permissions?.deny).toEqual(expect.arrayContaining(["Bash(rm -r:*)", "Bash(rm -rf:*)"]));
  });
});

describe("hook que bloquea git push", () => {
  const debenBloquear = [
    "git push",
    "git push origin master",
    "git push --force origin master",
    "git -C . push",
    "git -c user.name=x push",
    "git --no-pager push",
    "cd waps && git push",
    "npm run check; git push origin master",
    "npm run check && git push",
    "/usr/bin/git push",
    "sudo git push",
    "echo $(git push)",
  ];

  const noDebenBloquear = [
    "git status",
    "git log --oneline",
    "git diff --stat",
    "git commit -m \"arreglo\"",
    "git reflog show origin/master",
    "git remote -v",
    "echo \"git push\"",
    "grep -rn push README.md",
    "npm run check",
  ];

  it.each(debenBloquear)("bloquea: %s", (comando) => {
    const resultado = consultarHook(comando);
    expect(resultado.decision).toBe("deny");
    expect(resultado.motivo).toContain("git push");
  });

  it.each(noDebenBloquear)("no bloquea: %s", (comando) => {
    expect(consultarHook(comando).decision).not.toBe("deny");
  });

  it("settings.json también lo niega con una regla de permisos", () => {
    const ajustes = JSON.parse(readFileSync(".claude/settings.json", "utf8")) as { permissions?: { deny?: string[] } };
    expect(ajustes.permissions?.deny).toContain("Bash(git push:*)");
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
