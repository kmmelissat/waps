window.D = {
  nombre: "waps",
  anuncio: "Especial Navidad hasta el 31/12 · Hasta 24 cuotas con tarjeta · Garantía de 5 meses en Like New",
  titulo: "Tu próximo celular, sin vueltas.",
  subtitulo: "Mira lo que hay hoy en cada sucursal y compra sin crear una cuenta.",
  promos: [
    ["Temporada", "Especial Navidad", "Aprovecha antes del 31 de diciembre."],
    ["Cuotas", "Hasta 24 cuotas", "Con tarjeta de crédito. Y sin tarjeta, con CrediWaps."],
    ["Like New", "Equipos Like New", "Con estado de batería y 5 meses de garantía Waps."],
  ],
  cats: [
    ["Celulares", "phone"],
    ["MacBook y portátiles", "laptop"],
    ["iPad y tabletas", "tablet"],
    ["Apple Watch y relojes", "watch"],
    ["Consolas", "console"],
    ["DJI", "cam"],
    ["JBL y audio", "speaker"],
    ["Accesorios", "plug"],
  ],
  destacados: [
    ["iPhone 17 Pro Max 512 GB", 1599, "phone", "hoy"],
    ["MacBook Pro 14\" M4 512 GB", 1599, "laptop", "hoy"],
    ["iPad Pro 11\" 256 GB", 999, "tablet", "hoy"],
    ["Apple Watch Ultra 2", 799, "watch", "hoy"],
  ],
  celulares: [
    ["iPhone 17 Pro Max 512 GB", 1599, "hoy"],
    ["Samsung Galaxy S25 Ultra 512 GB", 1299, "hoy"],
    ["iPhone 16 Pro 256 GB", 1099, "otra"],
    ["iPhone 17 256 GB", 999, "hoy"],
    ["iPhone 16 256 GB", 899, "hoy"],
    ["iPhone 16 128 GB", 799, "hoy"],
    ["Samsung Galaxy S25 256 GB", 799, "otra"],
    ["iPhone 15 128 GB", 699, "hoy"],
    ["Samsung Galaxy A36 256 GB", 399, "hoy"],
    ["Samsung Galaxy A16 128 GB", 209, "agotado"],
  ],
  beneficios: [
    ["Garantía de fábrica", "12 meses de garantía Apple en equipos nuevos sellados."],
    ["Hasta 24 cuotas", "Con tarjeta de crédito, o sin tarjeta con CrediWaps."],
    ["Garantía en Like New", "5 meses de garantía Waps en equipos Like New."],
  ],
  garantia: {
    texto: "Equipos nuevos sellados: 12 meses de garantía Apple de fábrica. Equipos Like New: 5 meses de garantía Waps.",
    puntos: ["Los Like New son equipos usados en excelente estado.", "En los Like New no aplica la garantía del fabricante."],
  },
  pagos: {
    formas: [
      ["Tarjeta de crédito", "Hasta 24 cuotas."],
      ["CrediWaps", "Cuotas sin tarjeta. Pregunta los requisitos por su WhatsApp."],
      ["Efectivo o transferencia", "Pago de contado."],
    ],
    nota: "Los precios incluyen IVA.",
  },
  sucursales: [
    ["Las Cascadas", "Antiguo Cuscatlán · Casa matriz", "Lun a sáb 10 a 7 · Dom 10 a 5", "hoy"],
    ["Santa Tecla", "Las Ramblas, local 104C", "Mar a sáb 10 a 7 · Dom 10 a 5", "hoy"],
    ["Santa Ana", "Las Ramblas", "Mar a sáb 9 a 6 · Dom 10 a 5", "agotado"],
    ["San Miguel", "Av. Roosevelt #307", "Lun a sáb 10 a 7 · Dom 10 a 5", "hoy"],
    ["Ahuachapán", "Kiosco en Prestaditos", "Lun a vie 8 a 5 · Sáb 8 a 12", "agotado"],
  ],
  contactos: [["Ventas", "7744-9291"], ["CrediWaps", "6069-6140"], ["Corporativo y mayoreo", "7956-1595"]],
  redes: ["Facebook", "TikTok"],
  aviso: "Productos DJI y JBL bajo pedido.",
  ficha: {
    nombre: "iPhone 16 128 GB",
    precio: 799,
    datos: [["Marca", "Apple"], ["Almacenamiento", "128 GB"], ["Color", "Ultramarino"]],
  },
};

window.fmt = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2 });
window.textoDe = { hoy: "Disponible hoy", otra: "En otra sucursal", agotado: "Agotado" };

const trazos = {
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.4"/><path d="M10.5 5.5h3"/>',
  laptop: '<rect x="4.5" y="5" width="15" height="10.5" rx="1.6"/><path d="M2.5 19h19"/>',
  tablet: '<rect x="5" y="3" width="14" height="18" rx="2.2"/><path d="M11 18h2"/>',
  watch: '<rect x="7.5" y="6.5" width="9" height="11" rx="3"/><path d="M9 6.5l.7-3.5h4.6l.7 3.5M9 17.5l.7 3.5h4.6l.7-3.5"/>',
  console: '<rect x="2.5" y="8" width="19" height="9" rx="4.5"/><path d="M7 12.5h3M8.5 11v3M15.5 12h.01M17.5 13.5h.01"/>',
  cam: '<rect x="3" y="7" width="18" height="12" rx="2.4"/><circle cx="12" cy="13" r="3.2"/><path d="M8.5 7l1-2h5l1 2"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="4"/><circle cx="12" cy="14" r="3"/><path d="M12 7h.01"/>',
  plug: '<path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0zM12 16v5"/>',
};
window.ico = (clave, tamano = 24, ancho = 1.6) =>
  `<svg viewBox="0 0 24 24" width="${tamano}" height="${tamano}" fill="none" stroke="currentColor" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazos[clave] ?? trazos.plug}</svg>`;

window.montar = (vistaInicial) => {
  const escenario = document.getElementById("escenario");
  const vistas = [...document.querySelectorAll("[data-v]")];
  const ir = (vista) => {
    vistas.forEach((s) => (s.hidden = s.dataset.v !== vista));
    document.querySelectorAll("[data-ir]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ir === vista)));
    history.replaceState(null, "", "#" + vista);
    window.scrollTo({ top: 0 });
  };
  const ancho = (valor) => {
    escenario.style.width = valor === "celular" ? "375px" : "1280px";
    document.querySelectorAll("[data-ancho]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ancho === valor)));
  };
  document.addEventListener("click", (e) => {
    const alvo = e.target.closest("[data-ir],[data-ancho]");
    if (!alvo) return;
    if (alvo.dataset.ir) ir(alvo.dataset.ir);
    if (alvo.dataset.ancho) ancho(alvo.dataset.ancho);
  });
  ir(location.hash.slice(1) || vistaInicial);
  ancho(innerWidth < 700 ? "celular" : "escritorio");
};
