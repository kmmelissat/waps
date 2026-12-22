import bcrypt from "bcryptjs";
import { asc, desc, eq } from "drizzle-orm";
import type { ConfiguracionComercio } from "@/config/esquema-comercio";
import type { BaseDeDatos } from "@/datos/cliente";
import {
  campoDefinicion,
  categoria,
  comercio,
  entrega,
  existencia,
  pedido,
  transicionDeEstado,
  proveedor,
  producto,
  reglaDeReorden,
  sucursal,
  usuario,
  usuarioSucursal,
} from "@/datos/esquema";
import { asignarRepartidor, cambiarEntrega, crearEntrega } from "@/datos/entregas/cambios";
import { fecharMovimientos } from "@/datos/inventario/fechar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { reconstruirSeries } from "@/datos/inventario/simulacion";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido, type LineaSolicitada } from "@/datos/pedidos/crear";
import { validarAtributos } from "@/dominio/atributos";
import { completarImei } from "@/dominio/imei";
import {
  accesoriosDePrueba,
  clientesDePrueba,
  contrasenaDePrueba,
  direccionesGenericasDePrueba,
  direccionesPorSucursalDePrueba,
  equiposDePrueba,
  existenciasFinalesForzadas,
  horasDeVentaDePrueba,
  motivosDeEntregaFallidaDePrueba,
  otrosEquiposDePrueba,
  pesoDeSucursalesDePrueba,
  referenciasDeEntregaDePrueba,
  skusMasVendidos,
  telefonoDeClienteDePrueba,
  usuariosDePrueba,
} from "./datos-de-prueba";

export const totalDeProductosDePrueba = equiposDePrueba.length + otrosEquiposDePrueba.length + accesoriosDePrueba.length;

export async function cargarSemilla(db: BaseDeDatos, configuracion: ConfiguracionComercio): Promise<void> {
  await db.insert(comercio).values({
    nombre: configuracion.nombre,
    moneda: configuracion.moneda,
    localidad: configuracion.localidad,
    zonaHoraria: configuracion.zonaHoraria,
    configuracion,
  });

  const sucursales = await db
    .insert(sucursal)
    .values(configuracion.sucursales.map((s) => ({ codigo: s.codigo, nombre: s.nombre })))
    .returning();
  const idDeSucursal = (codigo: string): string => {
    const encontrada = sucursales.find((s) => s.codigo === codigo);
    if (!encontrada) throw new Error(`Sucursal desconocida: ${codigo}`);
    return encontrada.id;
  };

  const idsDeCategoria = new Map<string, string>();
  for (const definicion of configuracion.categorias) {
    const [creada] = await db
      .insert(categoria)
      .values({
        codigo: definicion.codigo,
        nombre: definicion.nombre,
        rastreo: definicion.rastreo,
        etiquetaIdentificador: definicion.identificador?.etiqueta ?? null,
        validacionIdentificador: definicion.identificador?.validacion ?? null,
      })
      .returning({ id: categoria.id });
    if (!creada) throw new Error("No se creó la categoría");
    idsDeCategoria.set(definicion.codigo, creada.id);
    if (definicion.campos.length > 0) {
      await db.insert(campoDefinicion).values(
        definicion.campos.map((campo) => ({
          categoriaId: creada.id,
          clave: campo.clave,
          etiqueta: campo.etiqueta,
          tipo: campo.tipo,
          obligatorio: campo.obligatorio,
          unico: campo.unico,
          opciones: campo.opciones ?? null,
        })),
      );
    }
  }

  const proveedores = await db
    .insert(proveedor)
    .values([
      { nombre: "Distribuidora Uno", diasDeEntrega: 5 },
      { nombre: "Importadora Dos", diasDeEntrega: 12 },
    ])
    .returning({ id: proveedor.id, diasDeEntrega: proveedor.diasDeEntrega });
  const [proveedorEquipos, proveedorAccesorios] = proveedores;
  if (!proveedorEquipos || !proveedorAccesorios) throw new Error("Faltan proveedores");

  const idEquipos = idsDeCategoria.get("equipos") ?? "";
  const idAccesorios = idsDeCategoria.get("accesorios") ?? "";
  const camposDe = (codigo: string) => configuracion.categorias.find((c) => c.codigo === codigo)?.campos ?? [];

  let semillaDeImei = 351234000000;
  function siguienteImei() {
    semillaDeImei += 7919;
    return completarImei(String(semillaDeImei).padStart(14, "0"));
  }

  let azar = 12345;
  function enteroDePrueba(maximo: number): number {
    azar = (azar * 1103515245 + 12345) % 2147483648;
    return Math.floor((azar / 2147483648) * (maximo + 1));
  }

  const productosDeEquipos = [];
  for (const equipo of equiposDePrueba) {
    const atributos = { marca: equipo.marca, almacenamiento: equipo.almacenamiento, color: equipo.color };
    const problemas = validarAtributos(camposDe("equipos"), atributos);
    if (problemas.length > 0) throw new Error(`${equipo.sku}: ${problemas.join(", ")}`);
    const [creado] = await db
      .insert(producto)
      .values({ categoriaId: idEquipos, proveedorId: proveedorEquipos.id, sku: equipo.sku, nombre: equipo.nombre, atributos, precioCentavos: equipo.precioCentavos })
      .returning({ id: producto.id });
    if (!creado) throw new Error("No se creó el producto");
    productosDeEquipos.push({ id: creado.id, modelo: equipo });
  }

  const productosDeOtrosEquipos = [];
  for (const otro of otrosEquiposDePrueba) {
    const idDeLaCategoria = idsDeCategoria.get(otro.categoria) ?? "";
    const atributos = { marca: otro.marca };
    const problemas = validarAtributos(camposDe(otro.categoria), atributos);
    if (problemas.length > 0) throw new Error(`${otro.sku}: ${problemas.join(", ")}`);
    const [creado] = await db
      .insert(producto)
      .values({ categoriaId: idDeLaCategoria, proveedorId: proveedorEquipos.id, sku: otro.sku, nombre: otro.nombre, atributos, precioCentavos: otro.precioCentavos })
      .returning({ id: producto.id });
    if (!creado) throw new Error("No se creó el producto");
    productosDeOtrosEquipos.push({ id: creado.id, modelo: otro });
  }

  const productosDeAccesorios = [];
  for (const accesorio of accesoriosDePrueba) {
    const atributos = { compatibilidad: accesorio.compatibilidad };
    const codigoDeCategoria = accesorio.categoria ?? "accesorios";
    const problemas = validarAtributos(camposDe(codigoDeCategoria), atributos);
    if (problemas.length > 0) throw new Error(`${accesorio.sku}: ${problemas.join(", ")}`);
    const [creado] = await db
      .insert(producto)
      .values({ categoriaId: idsDeCategoria.get(codigoDeCategoria) ?? idAccesorios, proveedorId: proveedorAccesorios.id, sku: accesorio.sku, nombre: accesorio.nombre, atributos, precioCentavos: accesorio.precioCentavos })
      .returning({ id: producto.id });
    if (!creado) throw new Error("No se creó el producto");
    productosDeAccesorios.push({ id: creado.id, modelo: accesorio });
  }

  await db.insert(reglaDeReorden).values([
    ...configuracion.categorias
      .filter((definicion) => definicion.codigo !== "accesorios")
      .map((definicion) => ({
        categoriaId: idsDeCategoria.get(definicion.codigo) ?? "",
        diasDeEntregaProveedor: proveedorEquipos.diasDeEntrega,
        reserva: configuracion.reorden.reservaPorDefecto,
      })),
    { categoriaId: idAccesorios, diasDeEntregaProveedor: proveedorAccesorios.diasDeEntrega, reserva: configuracion.reorden.reservaPorDefecto },
  ]);

  interface OpcionDeVenta {
    readonly tipo: "unidad" | "cantidad";
    readonly productoId: string;
    readonly sucursalCodigo: string;
    readonly protegida: boolean;
    restante: number;
    readonly unidades: string[];
  }

  interface VentaPlaneada {
    readonly opcion: OpcionDeVenta;
    readonly dia: number;
  }

  const diasDeHistorialDePedidos = 70;
  const codigosDeSucursal = configuracion.sucursales.map((s) => s.codigo);
  const opcionesDeVenta = new Map<string, OpcionDeVenta[]>(codigosDeSucursal.map((codigo) => [codigo, []]));
  const ventasPlaneadas: VentaPlaneada[] = [];

  function planearOpcion(sku: string, codigo: string, ventasBase: number, esAccesorio: boolean): { readonly existenciaInicial: number; readonly dias: readonly number[]; readonly protegida: boolean } {
    const popular = skusMasVendidos.includes(sku);
    const forzada = existenciasFinalesForzadas[`${sku}|${codigo}`];
    const sinMovimiento = forzada === undefined && !popular && enteroDePrueba(24) === 0;
    const factorDeSucursal = (pesoDeSucursalesDePrueba[codigo] ?? 10) / 20;
    const vendidas = sinMovimiento ? 0 : Math.max(forzada === 0 ? 3 : 1, Math.round(ventasBase * factorDeSucursal));
    const cobertura = popular ? 12 + enteroDePrueba(18) : 25 + enteroDePrueba(45);
    const sobrante = vendidas === 0 ? (esAccesorio ? 8 + enteroDePrueba(10) : 2 + enteroDePrueba(2)) : Math.max(1, Math.round((vendidas * cobertura) / diasDeHistorialDePedidos));
    const finales = forzada ?? sobrante;
    const dias = Array.from({ length: vendidas }, (_, i) =>
      forzada === 0 ? 2 + Math.round(((i + 0.5) / vendidas) * 22) : Math.min(diasDeHistorialDePedidos, Math.max(0, Math.round(((i + 0.5) / vendidas) * 68) + enteroDePrueba(2) - 1)),
    );
    return { existenciaInicial: finales + vendidas, dias, protegida: forzada === 0 };
  }

  function registrarPlan(opcion: OpcionDeVenta, dias: readonly number[]): void {
    opcionesDeVenta.get(opcion.sucursalCodigo)?.push(opcion);
    for (const dia of dias) {
      ventasPlaneadas.push({ opcion, dia });
    }
  }

  let numeroDeSerie = 1000;
  for (const { id, modelo } of [...productosDeEquipos, ...productosDeOtrosEquipos]) {
    const conImei = "almacenamiento" in modelo;
    const popular = skusMasVendidos.includes(modelo.sku);
    for (const codigo of codigosDeSucursal) {
      const ventasBase = modelo.precioCentavos > 100000 ? 1 + enteroDePrueba(2) : popular ? 7 + enteroDePrueba(3) : 2 + enteroDePrueba(3);
      const plan = planearOpcion(modelo.sku, codigo, ventasBase, false);
      const cantidad = plan.existenciaInicial;
      const idsDeUnidades: string[] = [];
      for (let i = 0; i < cantidad; i += 1) {
        const usado = i % 4 === 3;
        numeroDeSerie += 1;
        const entrada = await registrarEntradaDeUnidad(db, {
          productoId: id,
          sucursalId: idDeSucursal(codigo),
          identificador: conImei ? siguienteImei() : `SER-${modelo.sku}-${numeroDeSerie}`,
          condicion: usado ? "usado" : "nuevo",
          costoCentavos: centavosNoNegativos(usado ? Math.round(modelo.costoCentavos * 0.7) : modelo.costoCentavos),
        });
        if (!entrada.ok) {
          throw new Error(`La semilla no pudo registrar un equipo: ${entrada.motivo}`);
        }
        idsDeUnidades.push(entrada.unidadId);
      }
      if (idsDeUnidades.length > 0) {
        registrarPlan({ tipo: "unidad", productoId: id, sucursalCodigo: codigo, protegida: plan.protegida, restante: idsDeUnidades.length, unidades: idsDeUnidades }, plan.dias);
      }
    }
  }

  const skuSinExistencias = "AC-FUN-17";
  for (const { id, modelo } of productosDeAccesorios) {
    if (modelo.sku === skuSinExistencias) continue;
    const popular = skusMasVendidos.includes(modelo.sku);
    for (const codigo of codigosDeSucursal) {
      const ventasBase = popular ? 28 + enteroDePrueba(10) : modelo.precioCentavos < 3000 ? 14 + enteroDePrueba(8) : 8 + enteroDePrueba(6);
      const plan = planearOpcion(modelo.sku, codigo, ventasBase, true);
      const cantidad = plan.existenciaInicial;
      const entrada = await registrarEntradaPorCantidad(db, {
        productoId: id,
        sucursalId: idDeSucursal(codigo),
        cantidad: cantidadPositiva(cantidad),
        costoUnitarioCentavos: centavosNoNegativos(modelo.costoCentavos),
        motivo: "carga inicial",
      });
      if (!entrada.ok) {
        throw new Error(`La semilla no pudo registrar un accesorio: ${entrada.motivo}`);
      }
      registrarPlan({ tipo: "cantidad", productoId: id, sucursalCodigo: codigo, protegida: plan.protegida, restante: cantidad, unidades: [] }, plan.dias);
    }
  }

  const claveHash = await bcrypt.hash(contrasenaDePrueba, 10);
  const idsDeUsuarioPorRol = new Map<string, string>();
  for (const persona of usuariosDePrueba) {
    const [creado] = await db
      .insert(usuario)
      .values({ nombre: persona.nombre, correo: persona.correo, claveHash, rol: persona.rol })
      .returning({ id: usuario.id });
    if (!creado) throw new Error("No se creó el usuario");
    idsDeUsuarioPorRol.set(persona.rol, creado.id);
    for (const codigo of persona.sucursales) {
      await db.insert(usuarioSucursal).values({ usuarioId: creado.id, sucursalId: idDeSucursal(codigo) });
    }
  }
  const autoraDePedidos = (codigo: string): string | null => idsDeUsuarioPorRol.get(codigo === "cascadas" ? "sucursal" : "dueno") ?? null;

  const milisegundosPorMinuto = 60_000;
  const milisegundosPorHora = 3_600_000;
  const ahoraDeLaSemilla = new Date();
  const hace = (horas: number) => new Date(ahoraDeLaSemilla.getTime() - horas * milisegundosPorHora);
  const desfaseDeLaZonaHoraria = "-06:00";
  const diaLocalDe = (fecha: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: configuracion.zonaHoraria }).format(fecha);

  type EstadoFinal = "reservado" | "pagado" | "preparado" | "entregado" | "cancelado" | "cancelado_sin_pagar";
  const pasosHasta: Readonly<Record<EstadoFinal, readonly string[]>> = {
    reservado: [],
    pagado: ["pagado"],
    preparado: ["pagado", "preparado"],
    entregado: ["pagado", "preparado", "entregado"],
    cancelado: ["pagado", "cancelado"],
    cancelado_sin_pagar: ["cancelado"],
  };

  function elegirDe<T>(valores: readonly T[]): T {
    const elegido = valores[enteroDePrueba(valores.length - 1)];
    if (elegido === undefined) throw new RangeError("No hay valores para elegir");
    return elegido;
  }

  function lineasDeUnGrupo(grupo: readonly VentaPlaneada[]): LineaSolicitada[] {
    const lineas: LineaSolicitada[] = [];
    const cantidades = new Map<string, number>();
    for (const { opcion } of grupo) {
      if (opcion.tipo === "unidad") {
        const unidadId = opcion.unidades.pop();
        if (unidadId === undefined) continue;
        opcion.restante -= 1;
        lineas.push({ tipo: "unidad", unidadId });
      } else {
        opcion.restante -= 1;
        cantidades.set(opcion.productoId, (cantidades.get(opcion.productoId) ?? 0) + 1);
      }
    }
    for (const [productoId, unidades] of cantidades) {
      lineas.push({ tipo: "cantidad", productoId, cantidad: cantidadPositiva(unidades) });
    }
    return lineas;
  }

  function formarGrupos(ventas: readonly VentaPlaneada[]): VentaPlaneada[][] {
    const pendientes = [...ventas];
    const grupos: VentaPlaneada[][] = [];
    while (pendientes.length > 0) {
      const tamano = elegirDe([1, 1, 2, 2, 3, 3, 4, 5]);
      const grupo: VentaPlaneada[] = [];
      let indice = 0;
      while (indice < pendientes.length && grupo.length < tamano) {
        const candidata = pendientes[indice];
        if (candidata === undefined) break;
        const repetida = grupo.some((venta) => venta.opcion.productoId === candidata.opcion.productoId);
        if (repetida && candidata.opcion.tipo === "unidad") {
          indice += 1;
          continue;
        }
        grupo.push(candidata);
        pendientes.splice(indice, 1);
      }
      grupos.push(grupo);
    }
    return grupos;
  }

  function lineasDeReserva(codigo: string): LineaSolicitada[] {
    const candidatas = (opcionesDeVenta.get(codigo) ?? []).filter((opcion) => opcion.restante >= 3 && !opcion.protegida);
    const elegidas: VentaPlaneada[] = [];
    for (let i = 0; i < elegirDe([1, 1, 2]) && candidatas.length > 0; i += 1) {
      const opcion = elegirDe(candidatas);
      if (!elegidas.some((venta) => venta.opcion.productoId === opcion.productoId)) elegidas.push({ opcion, dia: 0 });
    }
    return lineasDeUnGrupo(elegidas);
  }

  let siguienteCliente = 0;
  function elegirCliente(): number {
    if (siguienteCliente > 10 && enteroDePrueba(99) < 6) return enteroDePrueba(siguienteCliente - 1) % clientesDePrueba.length;
    const indice = siguienteCliente % clientesDePrueba.length;
    siguienteCliente += 1;
    return indice;
  }

  async function crearPedidoDePrueba(codigo: string, lineas: LineaSolicitada[], final: EstadoFinal, inicio: Date): Promise<boolean> {
    const cliente = elegirCliente();
    const creado = await crearPedido(db, {
      sucursalId: idDeSucursal(codigo),
      clienteNombre: clientesDePrueba[cliente] ?? "Cliente de ejemplo",
      clienteTelefono: telefonoDeClienteDePrueba(cliente),
      creadoPorId: autoraDePedidos(codigo),
      lineas,
      ahora: ahoraDeLaSemilla,
    });
    if (!creado.ok) return false;
    for (const paso of pasosHasta[final]) {
      const cambio = await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: paso, usuarioId: autoraDePedidos(codigo), soloDesde: "cualquiera" });
      if (!cambio.ok) throw new Error(`La semilla no pudo pasar un pedido a ${paso}: ${cambio.motivo}`);
    }
    const transiciones = await db.select({ id: transicionDeEstado.id }).from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, creado.pedidoId)).orderBy(asc(transicionDeEstado.creadoEn));
    let fecha = inicio;
    for (const transicion of transiciones) {
      await db.update(transicionDeEstado).set({ creadoEn: fecha }).where(eq(transicionDeEstado.id, transicion.id));
      fecha = new Date(Math.min(fecha.getTime() + (20 + enteroDePrueba(130)) * milisegundosPorMinuto, ahoraDeLaSemilla.getTime()));
    }
    await db.update(pedido).set({ creadoEn: inicio, actualizadoEn: inicio }).where(eq(pedido.id, creado.pedidoId));
    return true;
  }

  function estadoFinalSegunLaAntiguedad(dias: number, protegido: boolean): EstadoFinal {
    const sorteo = enteroDePrueba(99);
    const sorteado: EstadoFinal =
      dias < 6
        ? sorteo < 35 ? "pagado" : sorteo < 60 ? "preparado" : sorteo < 88 ? "entregado" : sorteo < 94 ? "cancelado" : "cancelado_sin_pagar"
        : sorteo < 88 ? "entregado" : sorteo < 95 ? "cancelado" : "cancelado_sin_pagar";
    return protegido && sorteado.startsWith("cancelado") ? "entregado" : sorteado;
  }

  function momentoDeVenta(dias: number): Date {
    const dia = diaLocalDe(hace(dias * 24));
    const hora = String(elegirDe(horasDeVentaDePrueba)).padStart(2, "0");
    const minuto = String(enteroDePrueba(59)).padStart(2, "0");
    const momento = new Date(`${dia}T${hora}:${minuto}:00${desfaseDeLaZonaHoraria}`);
    const limite = ahoraDeLaSemilla.getTime() - 30 * milisegundosPorMinuto;
    return momento.getTime() > limite ? new Date(limite - enteroDePrueba(150) * milisegundosPorMinuto) : momento;
  }

  const sucursalesPonderadas = codigosDeSucursal.flatMap((codigo) => Array.from({ length: pesoDeSucursalesDePrueba[codigo] ?? 10 }, () => codigo));
  for (let dias = diasDeHistorialDePedidos; dias >= 0; dias -= 1) {
    for (const codigo of codigosDeSucursal) {
      const delDia = ventasPlaneadas.filter((venta) => venta.dia === dias && venta.opcion.sucursalCodigo === codigo);
      for (const grupo of formarGrupos(delDia)) {
        const lineas = lineasDeUnGrupo(grupo);
        if (lineas.length > 0) await crearPedidoDePrueba(codigo, lineas, estadoFinalSegunLaAntiguedad(dias, grupo.some((venta) => venta.opcion.protegida)), momentoDeVenta(dias));
      }
    }
  }

  for (const horas of [3, 7, 13, 26, 38, 41, 44, 46, 52, 70]) {
    const codigo = elegirDe(sucursalesPonderadas);
    const lineas = lineasDeReserva(codigo);
    if (lineas.length > 0) await crearPedidoDePrueba(codigo, lineas, "reservado", hace(horas));
  }

  const duenoId = idsDeUsuarioPorRol.get("dueno");
  const repartidorId = idsDeUsuarioPorRol.get("repartidor");
  if (duenoId === undefined || repartidorId === undefined) throw new Error("Faltan el dueño o el repartidor de prueba");
  const personaDeEntregas = { id: duenoId, rol: "dueno", sucursalesIds: [] } as const;

  type DestinoDeEntrega = "pendiente" | "asignada" | "en_camino" | "fallida" | "entregada";
  const destinosPorEstadoDePedido: Readonly<Record<string, readonly DestinoDeEntrega[]>> = {
    preparado: ["entregada", "en_camino", "asignada", "pendiente", "fallida", "en_camino", "asignada", "entregada"],
    pagado: ["pendiente", "asignada", "pendiente"],
    reservado: ["pendiente", "pendiente"],
  };

  function resolverEntrega(resultado: { readonly ok: boolean }, paso: string): void {
    if (!resultado.ok) throw new Error(`La semilla no pudo ${paso}: ${JSON.stringify(resultado)}`);
  }

  let numeroDeEntrega = 0;
  for (const [estadoDePedido, destinos] of Object.entries(destinosPorEstadoDePedido)) {
    const candidatos = await db.select({ id: pedido.id, sucursalId: pedido.sucursalId }).from(pedido).where(eq(pedido.estado, estadoDePedido)).orderBy(desc(pedido.creadoEn)).limit(destinos.length);
    for (const [indice, candidato] of candidatos.entries()) {
      const destino = destinos[indice];
      if (destino === undefined) continue;
      const codigoDeLaSucursal = sucursales.find((s) => s.id === candidato.sucursalId)?.codigo ?? "";
      const direcciones = direccionesPorSucursalDePrueba[codigoDeLaSucursal] ?? direccionesGenericasDePrueba;
      const direccion = direcciones[numeroDeEntrega % direcciones.length] ?? "Dirección de ejemplo";
      const referencia = referenciasDeEntregaDePrueba[numeroDeEntrega % referenciasDeEntregaDePrueba.length] ?? null;
      numeroDeEntrega += 1;
      resolverEntrega(await crearEntrega(db, { pedidoId: candidato.id, direccion, referencia, persona: personaDeEntregas }), "crear una entrega");
      const [creada] = await db.select({ id: entrega.id }).from(entrega).where(eq(entrega.pedidoId, candidato.id));
      if (creada === undefined) throw new Error("No se creó la entrega");
      if (destino === "pendiente") continue;
      resolverEntrega(await asignarRepartidor(db, { entregaId: creada.id, repartidorId, persona: personaDeEntregas }), "asignar un repartidor");
      if (destino === "asignada") continue;
      resolverEntrega(await cambiarEntrega(db, { entregaId: creada.id, a: "en_camino", persona: personaDeEntregas }), "sacar una entrega");
      if (destino === "en_camino") continue;
      const motivo = destino === "fallida" ? elegirDe(motivosDeEntregaFallidaDePrueba) : undefined;
      resolverEntrega(await cambiarEntrega(db, { entregaId: creada.id, a: destino, ...(motivo === undefined ? {} : { motivo }), persona: personaDeEntregas }), `pasar una entrega a ${destino}`);
    }
  }

  await fecharMovimientos(db, { entradasIniciales: hace((diasDeHistorialDePedidos + 5) * 24), reposiciones: [] });

  const existenciasReales = await db.select({ productoId: existencia.productoId, sucursalId: existencia.sucursalId, cantidad: existencia.cantidad }).from(existencia);
  const series = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: new Date(ahoraDeLaSemilla.getTime() + milisegundosPorHora), dias: diasDeHistorialDePedidos + 10 });
  for (const serie of series) {
    const real = existenciasReales.find((fila) => fila.productoId === serie.productoId && fila.sucursalId === serie.sucursalId);
    if (real !== undefined && real.cantidad !== serie.stockAlCierre) {
      throw new Error(`El historial de la semilla no cuadra: ${serie.productoId} tiene ${real.cantidad} y los movimientos suman ${serie.stockAlCierre}`);
    }
  }
}

export function imprimirUsuariosDePrueba(): void {
  for (const persona of usuariosDePrueba) {
    console.log(`  ${persona.rol.padEnd(10)} ${persona.correo}  clave: ${contrasenaDePrueba}`);
  }
}
