const mensajeDeComentario =
  "Quita el comentario y exprésalo con nombres claros. Solo se permite una línea de JSDoc con el formato /** Área · Tarea */ justo antes de una función exportada.";

const soloJsdocDeUnaLinea = {
  meta: { type: "problem", schema: [] },
  create(contexto) {
    const codigo = contexto.sourceCode;
    return {
      Program() {
        for (const comentario of codigo.getAllComments()) {
          const texto = comentario.value.trim();
          if (texto.startsWith("eslint-")) {
            continue;
          }
          const esJsdocDeUnaLinea =
            comentario.type === "Block" && comentario.value.startsWith("*") && !comentario.value.includes("\n");
          const siguiente = codigo.getTokenAfter(comentario);
          if (esJsdocDeUnaLinea && siguiente?.value === "export") {
            continue;
          }
          contexto.report({ loc: comentario.loc, message: mensajeDeComentario });
        }
      },
    };
  },
};

export default { rules: { "solo-jsdoc-de-una-linea": soloJsdocDeUnaLinea } };
