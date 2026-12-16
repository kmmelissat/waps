const comandosQueModifican = [
  "rm",
  "rmdir",
  "unlink",
  "shred",
  "mv",
  "cp",
  "ditto",
  "rsync",
  "truncate",
  "trash",
];

const inicioDeComando = String.raw`(?:^|[;&|\n(\x60]|\$\()\s*(?:sudo\s+|command\s+|xargs\s+(?:-\S+\s+)*|env\s+(?:\S+=\S+\s+)*)*`;
const patronDeComando = new RegExp(`${inicioDeComando}(?:\\S*/)?(${comandosQueModifican.join("|")})(?=\\s|$)`);
const patronDeGit = /(?:^|[;&|\n(`]|\$\()\s*git\s+(?:-\S+\s+)*(rm|mv|clean|restore|checkout\s+--|reset\s+--hard)(?=\s|$)/;
const patronDeFind = /\bfind\b[^;&|\n]*(?:-delete|-exec\s+(?:rm|mv|cp)\b)/;
const patronDeSedEnSitio = /\bsed\s+(?:-\S+\s+)*-i/;

export function motivoParaConfirmar(comando) {
  const coincidencia = patronDeComando.exec(comando);
  if (coincidencia?.[1] !== undefined) {
    return `El comando usa "${coincidencia[1]}", que borra, mueve o copia archivos.`;
  }
  const git = patronDeGit.exec(comando);
  if (git?.[1] !== undefined) {
    return `El comando usa "git ${git[1]}", que puede borrar o mover archivos.`;
  }
  if (patronDeFind.test(comando)) {
    return 'El comando usa "find" con -delete o -exec rm/mv/cp.';
  }
  if (patronDeSedEnSitio.test(comando)) {
    return 'El comando usa "sed -i", que modifica archivos en el sitio.';
  }
  return null;
}

async function leerEntradaEstandar() {
  const partes = [];
  for await (const parte of process.stdin) {
    partes.push(parte);
  }
  return Buffer.concat(partes).toString("utf8");
}

async function principal() {
  const texto = await leerEntradaEstandar();
  const evento = JSON.parse(texto);
  const comando = evento?.tool_input?.command;
  if (typeof comando !== "string") {
    return;
  }
  const motivo = motivoParaConfirmar(comando);
  if (motivo === null) {
    return;
  }
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: `${motivo} Requiere tu confirmación explícita.`,
      },
    }),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await principal();
}
