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

const carpetasDelProyecto = "src|pruebas|scripts|docs|eslint|drizzle";
const patronDeInterprete = new RegExp(
  `${inicioDeComando}(?:\\S*/)?(?:python3?|perl|ruby|node|tsx)(?=\\s)`,
);
const patronDeEscrituraDeScript =
  /\bopen\([^)]*,\s*(?:mode\s*=\s*)?['"][^'"]*[wax+][^'"]*['"]|\.write_text\(|\.write_bytes\(|\.write\(|\bwriteFileSync\b|\bappendFileSync\b|\bwriteFile\(|\bappendFile\(|\b(?:perl|ruby)\s+(?:-\S+\s+)*?-[a-zA-Z]*i[a-zA-Z.]*(?=\s)/;
const patronDeRutaDelProyecto = new RegExp(`(?:^|[\\s'"=(/])(?:${carpetasDelProyecto})/`);
const patronDeRedireccion = new RegExp(
  String.raw`(?:>>?|\btee(?:\s+-\S+)*)\s*['"]?(?:[^\s'"|;&<>]*/)?(?:${carpetasDelProyecto})/`,
);

const patronDeScriptPorEntradaEstandar = new RegExp(
  `${inicioDeComando}(?:\\S*/)?(?:python3?|perl|ruby|node|tsx)(?:\\s+-[A-Za-z]+(?=\\s))*\\s+(?:-(?=\\s|$)|<<)`,
);

function escribeArchivosDelProyecto(comando) {
  if (patronDeRedireccion.test(comando)) {
    return true;
  }
  return (
    patronDeInterprete.test(comando) &&
    patronDeEscrituraDeScript.test(comando) &&
    patronDeRutaDelProyecto.test(comando)
  );
}

const patronDePush = new RegExp(
  String.raw`(?:^|[;&|\n(\x60]|\$\()\s*(?:sudo\s+|command\s+|env\s+(?:\S+=\S+\s+)*)*(?:\S*/)?git\s+(?:(?:-[cC]\s+\S+|-\S+)\s+)*push(?=[\s;&|)\x60]|$)`,
);

const patronDeBorradoRecursivo = new RegExp(
  `${inicioDeComando}(?:\\S*/)?rm\\s+(?:[^\\s;&|]+\\s+)*?(?:-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(?=[\\s;&|)\`]|$)`,
);

export function motivoParaBloquear(comando) {
  if (patronDePush.test(comando)) {
    return "Ninguna sesión hace git push. Las subidas las hace la dueña con su propio comando.";
  }
  if (patronDeBorradoRecursivo.test(comando)) {
    return "Ninguna sesión hace un borrado recursivo (rm -r, rm -rf). Pídele a la dueña que lo ejecute ella.";
  }
  if (patronDeSedEnSitio.test(comando)) {
    return 'El comando usa "sed -i", que modifica archivos en el sitio y deja copias de respaldo; edita con las herramientas Edit o Write.';
  }
  if (patronDeScriptPorEntradaEstandar.test(comando) || escribeArchivosDelProyecto(comando)) {
    return "El comando ejecuta un script por entrada estándar o escribe archivos del proyecto con un script o una redirección; edita con las herramientas Edit o Write.";
  }
  return null;
}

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
  const bloqueo = motivoParaBloquear(comando);
  if (bloqueo !== null) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: bloqueo,
        },
      }),
    );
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
