export const paleta = {
  exito: "bg-[#ece6ff] text-[#3a1fa0]",
  aviso: "bg-[#fcefb6] text-[#4a3b00]",
  error: "bg-[#fde4df] text-[#8a2a14]",
  textoDeError: "text-[#8a2a14]",
  neutro: "bg-[#ecece9] text-[#4c4d52]",
  enlace: "text-(color:--marca-enlace)",
  iconoDeAlerta: "text-[#b4472b]",
  iconoDeTraslado: "text-[#5a35cd]",
  lienzo: "bg-[#f7f7f5]",
  lienzoTranslucido: "bg-[#f7f7f5]/85",
  dato: "bg-(--marca-enlace)",
  datoApagado: "bg-[color-mix(in_srgb,var(--marca-enlace)_22%,white)]",
  botonDeWhatsapp: "bg-[#25d366]",
} as const;

export const paletaDeCarrusel = {
  etiquetaDeOferta: "bg-[#ffd84d] text-[#2a1060]",
  cuota: "text-[#1241b0]",
  navidad: { fondo: "bg-[radial-gradient(120%_90%_at_85%_10%,#e0245e_0%,#7a1060_50%,#1f0a4a_100%)]" },
  cuotas: {
    fondo: "bg-[linear-gradient(120deg,#1b6eff_0%,#1558e6_55%,#3a3fd8_100%)]",
    texto: "text-white",
    etiqueta: "bg-white text-[#1241b0]",
    suave: "text-white/90",
    boton: "bg-white text-[#1241b0]",
  },
  likeNew: {
    fondo: "bg-[linear-gradient(135deg,#ffe066_0%,#ffc933_100%)]",
    texto: "text-[#2a1060]",
    etiqueta: "bg-[#5a35cd] text-white",
    suave: "text-[#2a1060]/85",
    boton: "bg-[#5a35cd] text-white",
  },
  violeta: { fondo: "bg-[linear-gradient(135deg,#5a35cd_0%,#3a1fa0_100%)]", botonClaro: "bg-white text-[#3a1fa0]" },
} as const;

export const paletaDeAdornos = {
  amarillo: "text-[#ffd84d]",
  fucsia: "text-[#ff4fa3]",
  rojo: "text-[#ff3d6e]",
  celeste: "text-[#8fd8ff]",
  lila: "text-[#a58bff]",
  blanco: "text-white",
  morado: "text-[#5a35cd]",
  regalo: { cuerpo: "fill-[#ff3d6e]", tapa: "fill-[#e0245e]", franja: "fill-[#ff7d9c]", cinta: "fill-white", sombra: "fill-[#7a1060]" },
  celular: { cuerpo: "fill-[#2a1060]", pantalla: "fill-[#5a35cd]", brillo: "fill-[#ff4fa3]" },
  sello: { amarillo: "bg-[#ffd84d] text-[#2a1060]", morado: "bg-[#5a35cd] text-white", fucsia: "bg-[#ff3d6e] text-white" },
} as const;

export const paletaDeColecciones = {
  morado: { panel: "bg-[#3a1fa0] text-white", pie: "text-white/80", boton: "bg-white text-[#3a1fa0]", anillo: "ring-[#3a1fa0]" },
  amarillo: { panel: "bg-[#ffd84d] text-[#2a1060]", pie: "text-[#2a1060]/80", boton: "bg-[#2a1060] text-white", anillo: "ring-[#ffd84d]" },
  azul: { panel: "bg-[#1558e6] text-white", pie: "text-white/85", boton: "bg-white text-[#1241b0]", anillo: "ring-[#1558e6]" },
  fucsia: { panel: "bg-[#c4167a] text-white", pie: "text-white/85", boton: "bg-white text-[#8f0e58]", anillo: "ring-[#c4167a]" },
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
  preparado: { fondo: "bg-[#ece6ff] text-[#3a1fa0]", punto: "bg-[#5a35cd]" },
  entregado: { fondo: "bg-[#d9ccff] text-[#2a1060]", punto: "bg-[#3a1fa0]" },
  cancelado: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#8a8b90]" },
  vencido: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#c0392b]" },
};

export const coloresDeEstadoDeQuiebre: Readonly<Record<string, { readonly fondo: string; readonly punto: string }>> = {
  quebrado: { fondo: "bg-[#fde4df] text-[#8a2a14]", punto: "bg-[#c0392b]" },
  reponer_ya: { fondo: "bg-[#fcefb6] text-[#4a3b00]", punto: "bg-[#c99a00]" },
  por_reponer: { fondo: "bg-[#dce8ff] text-[#12307a]", punto: "bg-[#1c68fc]" },
  bien: { fondo: "bg-[#ece6ff] text-[#3a1fa0]", punto: "bg-[#5a35cd]" },
  sin_historial: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#8a8b90]" },
};

export const coloresDeTipoDeProducto: Readonly<Record<string, string>> = {
  celular: "bg-[#efe9ff] text-[#5a35cd]",
  laptop: "bg-[#e5edff] text-[#1c4fc4]",
  tableta: "bg-[#dff6ff] text-[#0b5f80]",
  reloj: "bg-[#ffe9e3] text-[#b4472b]",
  consola: "bg-[#e5edff] text-[#1c4fc4]",
  camara: "bg-[#fff3d6] text-[#8a6100]",
  bocina: "bg-[#ffe6f1] text-[#b02a6a]",
  accesorio: "bg-[#ecece9] text-[#4c4d52]",
};
