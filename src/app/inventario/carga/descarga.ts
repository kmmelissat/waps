const tipoDeXlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function descargarArchivo(archivo: { readonly nombreDeArchivo: string; readonly contenidoBase64: string }): void {
  const texto = atob(archivo.contenidoBase64);
  const bytes = Uint8Array.from(texto, (caracter) => caracter.charCodeAt(0));
  const direccion = URL.createObjectURL(new Blob([bytes], { type: tipoDeXlsx }));
  const enlace = document.createElement("a");
  enlace.href = direccion;
  enlace.download = archivo.nombreDeArchivo;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(direccion);
}
