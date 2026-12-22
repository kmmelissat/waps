const ICONS = {
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  "clipboard-list": '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  "arrow-left-right": '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  "map-pin": '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  "chevron-right": '<path d="m9 18 6-6-6-6"/>',
  plug: '<path d="M12 22v-5"/><path d="M15 8V2"/><path d="M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z"/><path d="M9 8V2"/>',
  watch: '<path d="M12 10v2.2l1.6 1"/><path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05"/><path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05"/><circle cx="12" cy="12" r="6"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  "gamepad-2": '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5"/>',
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>',
  speaker: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 6h.01"/><circle cx="12" cy="14" r="4"/><path d="M12 14h.01"/>',
  laptop: '<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/>',
  "shopping-bag": '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  "message-circle": '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
  store: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
  "trending-up": '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  "layout-grid": '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
};

function ic(nombre, tam = 20, trazo = 1.75) {
  return `<svg class="ic" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${trazo}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[nombre]}</svg>`;
}

const D = {
  marca: { nombre: "waps", primario: "#5CBA90", sobrePrimario: "#1C1C1E", acento: "#FCEFB6", enlace: "#1A66F8" },
  fecha: "Viernes, 18 de diciembre",
  saludo: "Hola, Dueña",
  ventas: { mes: "$10,175", variacion: "+3 %", comparado: "1 al 18 de nov", dias: [["Sáb", 19], ["Dom", 730], ["Lun", 1826], ["Mar", 240], ["Mié", 188], ["Jue", 36], ["Vie", 1757]], semana: "$4,796" },
  inventario: { valor: "$377,950", unidades: "4,482", agotados: 1, porPagar: 8 },
  hoy: [
    { id: "reservas", icono: "clock", titulo: "4 reservas vencen hoy", detalle: "La primera, de Claudia Interiano ($50.00), vence en 2 h", cta: "Ver reservas", urgencia: "alta" },
    { id: "pagar", icono: "wallet", titulo: "8 pedidos esperan el pago", detalle: "Suman $1,904 reservados sin cobrar", cta: "Ver pedidos", urgencia: "media" },
    { id: "traslados", icono: "arrow-left-right", titulo: "3 traslados sugeridos", detalle: "Santa Ana tiene 77 Cargador USB-C 20 W; San Miguel, 57", cta: "Ver traslados", urgencia: "media" },
    { id: "reponer", icono: "package", titulo: "Funda MagSafe iPhone 17 agotada", detalle: "AC-FUN-17 · sin existencias en ninguna sucursal", cta: "Reponer", urgencia: "media" },
  ],
  reservas: [
    ["Claudia Interiano", "P-V7CDQG", "Vence en 2 h", "$50.00", "Reservado"],
    ["Beatriz Orellana", "P-GAFTLD", "Vence en 4 h", "$1,046.00", "Reservado"],
    ["Natalia Funes", "P-AHX4BM", "Vence en 7 h", "$411.00", "Reservado"],
    ["Ingrid Molina", "P-LUM3G4", "Vence en 10 h", "$228.00", "Reservado"],
  ],
  recientes: [
    ["Jorge Salazar", "P-CAENWW", "Ahuachapán", "$1,299.00", "Pagado"],
    ["Walter Amaya", "P-CZEG97", "Santa Ana", "$458.00", "Pagado"],
    ["Rodrigo Ayala", "P-JFAFP7", "Santa Tecla", "$12.00", "Reservado"],
    ["Luis Pérez", "P-Q5YRJS", "Las Cascadas", "$141.00", "Reservado"],
  ],
  sucursales: [["San Miguel", 946], ["Santa Tecla", 908], ["Santa Ana", 870], ["Ahuachapán", 898], ["Las Cascadas", 860]].sort((a, b) => b[1] - a[1]),
  categorias: [
    ["Celulares", "smartphone", "#0F7A4F", "#DDF2E7"],
    ["Apple Watch y relojes", "watch", "#B4421C", "#FFE6DC"],
    ["iPad y tabletas", "tablet", "#5B3FC4", "#ECE6FD"],
    ["MacBook y portátiles", "laptop", "#2B4FD1", "#E3EAFF"],
    ["Consolas", "gamepad-2", "#1D5FD6", "#E0ECFF"],
    ["DJI", "camera", "#8A5A00", "#FFF0C9"],
    ["JBL y audio", "speaker", "#B01E62", "#FCE3EE"],
    ["Accesorios", "plug", "#4A4A44", "#EDEDE8"],
  ],
  productos: [
    { nombre: "iPhone 17 Pro Max 512 GB", precio: "$1,599", centavos: "00", icono: "smartphone", cat: 0, donde: "Hoy en 4 sucursales" },
    { nombre: "MacBook Pro 14\" M4 512 GB", precio: "$1,599", centavos: "00", icono: "laptop", cat: 3, donde: "Hoy en 2 sucursales" },
    { nombre: "iPad Pro 11\" 256 GB", precio: "$999", centavos: "00", icono: "tablet", cat: 2, donde: "Hoy en 3 sucursales" },
    { nombre: "Apple Watch Ultra 2", precio: "$799", centavos: "00", icono: "watch", cat: 1, donde: "Hoy en 5 sucursales" },
  ],
  confianza: [["5 sucursales", "Elige dónde recoger lo que compras."], ["Existencias reales", "Lo que ves es lo que hay hoy en cada sucursal."], ["Sin cuenta", "Compra con tu nombre y tu teléfono. Nada más."]],
};

function tablero(vistas) {
  const raiz = document.getElementById("tablero");
  [["Resumen del dueño", "resumen"], ["Catálogo de la tienda", "catalogo"]].forEach(([titulo, clave]) => {
    const s = document.createElement("section");
    s.innerHTML = `<h2>${titulo}</h2><div class="par"><figure><div class="dview"><div class="app"></div></div><figcaption>Escritorio · 1280 px</figcaption></figure><figure><div class="pview"><div class="app"></div></div><figcaption>Celular · 375 px</figcaption></figure></div>`;
    raiz.append(s);
    s.querySelectorAll(".app").forEach((el) => vistas[clave](el));
  });
}
