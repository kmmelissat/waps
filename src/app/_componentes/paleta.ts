export const paleta = {
  exito: "bg-[#ddf2e8] text-[#14573b]",
  aviso: "bg-[#fcefb6] text-[#4a3b00]",
  error: "bg-[#fde4df] text-[#8a2a14]",
  textoDeError: "text-[#8a2a14]",
  neutro: "bg-[#ecece9] text-[#4c4d52]",
  enlace: "text-(color:--marca-enlace)",
  iconoDeAlerta: "text-[#b4472b]",
  iconoDeTraslado: "text-[#2f9e6b]",
  lienzo: "bg-[#f7f7f5]",
  lienzoTranslucido: "bg-[#f7f7f5]/85",
  dato: "bg-(--marca-enlace)",
  datoApagado: "bg-[color-mix(in_srgb,var(--marca-enlace)_22%,white)]",
  botonDeWhatsapp: "bg-[#25d366]",
} as const;

export const paletaDeCarrusel = {
  etiquetaDeOferta: "bg-[#e5484d]",
  cuota: "text-[#1478c4]",
  azul: { texto: "text-[#0b2a44]", etiqueta: "bg-[#0b2a44] text-white", suave: "text-[#0b2a44]/75", boton: "bg-[#0b2a44] text-white" },
  naranja: { texto: "text-[#4a1d0a]", etiqueta: "bg-[#e2603a] text-white", suave: "text-[#4a1d0a]/80", boton: "bg-[#4a1d0a] text-white" },
  violeta: { botonClaro: "bg-white text-[#1b1340]" },
} as const;

export const tonosDelDibujo = {
  celular: { de: "#e2dfd9", a: "#b8b3aa", lente: "#1b1b1d" },
  laptop: { de: "#2b2b30", a: "#0d0d10", base: "#1a1a1d" },
  tableta: { de: "#2c2c31", a: "#0e0e11", marco: "#cfcfd4" },
  reloj: { correa: "#cfcfd4", caja: "#b9b9bf", pantalla: "#0b0b0d", corona: "#a4a4aa" },
  laptopTapa: { de: "#d9d9de", a: "#b5b5bb" },
} as const;

export const coloresDeEstadoDePedido: Readonly<Record<string, { readonly fondo: string; readonly punto: string }>> = {
  reservado: { fondo: "bg-[#fcefb6] text-[#4a3b00]", punto: "bg-[#c99a00]" },
  pagado: { fondo: "bg-[#dce8ff] text-[#12307a]", punto: "bg-[#1c68fc]" },
  preparado: { fondo: "bg-[#ddf2e8] text-[#14573b]", punto: "bg-[#2f9e6b]" },
  entregado: { fondo: "bg-[#bfe6d2] text-[#0f4a31]", punto: "bg-[#14573b]" },
  cancelado: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#8a8b90]" },
  vencido: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#c0392b]" },
};

export const coloresDeEstadoDeQuiebre: Readonly<Record<string, { readonly fondo: string; readonly punto: string }>> = {
  quebrado: { fondo: "bg-[#fde4df] text-[#8a2a14]", punto: "bg-[#c0392b]" },
  reponer_ya: { fondo: "bg-[#fcefb6] text-[#4a3b00]", punto: "bg-[#c99a00]" },
  por_reponer: { fondo: "bg-[#dce8ff] text-[#12307a]", punto: "bg-[#1c68fc]" },
  bien: { fondo: "bg-[#ddf2e8] text-[#14573b]", punto: "bg-[#2f9e6b]" },
  sin_historial: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#8a8b90]" },
};

export const coloresDeTipoDeProducto: Readonly<Record<string, string>> = {
  celular: "bg-[#e3f4eb] text-[#1d6b49]",
  laptop: "bg-[#e5edff] text-[#1c4fc4]",
  tableta: "bg-[#efe9ff] text-[#5634cc]",
  reloj: "bg-[#ffe9e3] text-[#b4472b]",
  consola: "bg-[#e5edff] text-[#1c4fc4]",
  camara: "bg-[#fff3d6] text-[#8a6100]",
  bocina: "bg-[#ffe6f1] text-[#b02a6a]",
  accesorio: "bg-[#ecece9] text-[#4c4d52]",
};
