// Métricas de ventas, en funciones "puras" (sin pantalla ni base de datos):
// reciben la lista de pedidos y devuelven los números. Así se pueden probar solas.
//
// Idea clave: la "jornada" (o noche). El local abre de noche y a veces cierra
// pasada la medianoche, así que un pedido de las 00:30 del martes cuenta para la
// noche del LUNES. La jornada termina a las 6 de la mañana (HORA_CORTE_JORNADA).

import { LOCAL } from "@/data/local";
import { NOMBRE_ESTADO, NOMBRE_PAGO, type EstadoPedido, type PedidoCocina } from "@/lib/pedidos-cocina";

export const HORA_CORTE_JORNADA = 6;

/** Lo que necesitan las métricas de cada pedido. */
export interface PedidoMetrica {
  id: number;
  creadoEn: string;
  estado: EstadoPedido;
  entrega: PedidoCocina["entrega"];
  pago: PedidoCocina["pago"];
  cuando: PedidoCocina["cuando"];
  subtotal: number;
  envio: number;
  total: number;
  clienteNombre: string;
  clienteTelefono: string;
  repartidorId: string | null;
  motivoCancelacion: string | null;
  /** Pedido inventado por el script de datos de prueba. */
  esPrueba?: boolean;
  items: {
    productoId: string | null;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    extras: { nombre: string; precio: number }[];
  }[];
  /** Historial de estados (cuándo pasó a cada uno). */
  eventos: { estado: EstadoPedido; creadoEn: string }[];
}

// =========================================================
// Fechas y jornadas
// Una jornada se escribe "AAAA-MM-DD" (el día en que ABRIÓ el local).
// =========================================================

const formateadorPartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: LOCAL.zonaHoraria,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Año, mes, día, hora y minuto de un instante, en hora del local. */
function partesLocales(instante: Date) {
  const partes = formateadorPartes.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return { anio: valor("year"), mes: valor("month"), dia: valor("day"), hora: valor("hour"), minuto: valor("minute") };
}

const dosCifras = (n: number) => String(n).padStart(2, "0");

/** "2026-12-01" + 1 → "2026-12-02". */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Cantidad de jornadas entre dos fechas, contando las dos. */
export function cantidadDias(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Todas las jornadas de un rango, en orden. */
export function listaJornadas(desde: string, hasta: string): string[] {
  const lista: string[] = [];
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) lista.push(fecha);
  return lista;
}

/** 0 = domingo, 1 = lunes… 6 = sábado. */
export function diaSemana(fecha: string): number {
  return new Date(`${fecha}T12:00:00Z`).getUTCDay();
}

/** ¿A qué jornada pertenece un instante? (antes de las 6 a. m. = noche anterior) */
export function jornadaDe(instante: Date): string {
  const p = partesLocales(instante);
  const fecha = `${p.anio}-${dosCifras(p.mes)}-${dosCifras(p.dia)}`;
  return p.hora < HORA_CORTE_JORNADA ? sumarDias(fecha, -1) : fecha;
}

/** Hora (0 a 23) de un instante, en hora del local. */
export function horaLocal(instante: Date): number {
  return partesLocales(instante).hora;
}

/** Instante en que empieza una jornada: ese día a las 6:00, hora del local. */
export function inicioJornada(fecha: string): Date {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const supuesto = Date.UTC(anio, mes - 1, dia, HORA_CORTE_JORNADA);
  // Diferencia entre la hora del local y la hora universal (en Argentina, -3 h).
  const p = partesLocales(new Date(supuesto));
  const desfase = Date.UTC(p.anio, p.mes - 1, p.dia, p.hora, p.minuto) - supuesto;
  return new Date(supuesto - desfase);
}

// =========================================================
// Períodos (rangos de jornadas)
// =========================================================

export type IdRango = "hoy" | "ayer" | "7-dias" | "30-dias" | "este-mes" | "mes-pasado" | "personalizado";

/** Rango de jornadas, contando las dos puntas. */
export interface Rango {
  desde: string;
  hasta: string;
}

export const RANGOS: { id: IdRango; titulo: string }[] = [
  { id: "hoy", titulo: "Hoy" },
  { id: "ayer", titulo: "Ayer" },
  { id: "7-dias", titulo: "7 días" },
  { id: "30-dias", titulo: "30 días" },
  { id: "este-mes", titulo: "Este mes" },
  { id: "mes-pasado", titulo: "Mes pasado" },
  { id: "personalizado", titulo: "Elegir fechas" },
];

/** Convierte un período predefinido en fechas. `hoy` es la jornada actual. */
export function rangoPredefinido(id: Exclude<IdRango, "personalizado">, hoy: string): Rango {
  switch (id) {
    case "hoy":
      return { desde: hoy, hasta: hoy };
    case "ayer": {
      const ayer = sumarDias(hoy, -1);
      return { desde: ayer, hasta: ayer };
    }
    case "7-dias":
      return { desde: sumarDias(hoy, -6), hasta: hoy };
    case "30-dias":
      return { desde: sumarDias(hoy, -29), hasta: hoy };
    case "este-mes":
      return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
    case "mes-pasado": {
      const ultimoDelMesPasado = sumarDias(`${hoy.slice(0, 8)}01`, -1);
      return { desde: `${ultimoDelMesPasado.slice(0, 8)}01`, hasta: ultimoDelMesPasado };
    }
  }
}

const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const DIA_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/**
 * Período con el que se compara:
 *   - un solo día → el mismo día de la semana anterior (un martes se compara con otro martes);
 *   - varios días → los mismos días justo antes.
 */
export function rangoComparacion(rango: Rango): Rango & { texto: string } {
  const dias = cantidadDias(rango.desde, rango.hasta);
  if (dias === 1) {
    const fecha = sumarDias(rango.desde, -7);
    return { desde: fecha, hasta: fecha, texto: `vs. el ${NOMBRE_DIA[diaSemana(fecha)]} anterior` };
  }
  return {
    desde: sumarDias(rango.desde, -dias),
    hasta: sumarDias(rango.desde, -1),
    texto: `vs. los ${dias} días anteriores`,
  };
}

/** Instantes para consultar la base: desde el inicio de la primera jornada hasta el inicio de la siguiente a la última. */
export function limitesRango(rango: Rango): { desde: Date; hasta: Date } {
  return { desde: inicioJornada(rango.desde), hasta: inicioJornada(sumarDias(rango.hasta, 1)) };
}

/** "2026-12-01" → "01/12". */
export function fechaCorta(fecha: string): string {
  return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;
}

// =========================================================
// Cálculos
// =========================================================

/** Lo mínimo para el resumen (se usa también para el período de comparación). */
export type PedidoResumen = Pick<PedidoMetrica, "estado" | "total"> & { items: { cantidad: number }[] };

export interface Resumen {
  /** Total cobrado de los pedidos no cancelados. */
  ventas: number;
  pedidos: number;
  ticketPromedio: number;
  /** Productos vendidos (unidades). */
  unidades: number;
  cancelados: number;
  montoCancelado: number;
}

export function calcularResumen(pedidos: PedidoResumen[]): Resumen {
  const validos = pedidos.filter((p) => p.estado !== "cancelado");
  const cancelados = pedidos.filter((p) => p.estado === "cancelado");
  const ventas = suma(validos.map((p) => p.total));
  return {
    ventas,
    pedidos: validos.length,
    ticketPromedio: validos.length === 0 ? 0 : Math.round(ventas / validos.length),
    unidades: suma(validos.flatMap((p) => p.items.map((i) => i.cantidad))),
    cancelados: cancelados.length,
    montoCancelado: suma(cancelados.map((p) => p.total)),
  };
}

/** Cambio porcentual (0.12 = +12%). null si antes era 0 (no se puede comparar). */
export function variacion(actual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return (actual - anterior) / anterior;
}

export interface Tiempo {
  /** Minutos del caso "típico" (la mitad tarda menos y la mitad más). */
  mediana: number;
  promedio: number;
  /** Cuántos pedidos se usaron para calcularlo. */
  casos: number;
}

export interface Metricas {
  resumen: Resumen;
  porJornada: { jornada: string; ventas: number; pedidos: number }[];
  /** De las 6 a. m. a las 5 a. m. del día siguiente (orden de la noche). */
  porHora: { hora: number; ventas: number; pedidos: number }[];
  /** Promedio por noche de cada día de la semana (0 = domingo). */
  porDiaSemana: { dia: number; noches: number; ventasPromedio: number; pedidosPromedio: number }[];
  productos: { nombre: string; unidades: number; importe: number }[];
  extras: { nombre: string; veces: number; importe: number }[];
  /** Parte de los pedidos (0 a 1) que sumaron al menos un extra. */
  pedidosConExtras: number;
  entrega: { tipo: PedidoMetrica["entrega"]; pedidos: number; ventas: number }[];
  pagos: { pago: PedidoMetrica["pago"]; pedidos: number; ventas: number }[];
  cancelaciones: { motivo: string; pedidos: number }[];
  tiempos: {
    /** De que entra el pedido a que la cocina lo acepta (solo "lo antes posible"). */
    aceptacion: Tiempo | null;
    /** De "en preparación" a "listo". */
    preparacion: Tiempo | null;
    /** De "en camino" a "entregado" (delivery). */
    viaje: Tiempo | null;
    /** De que entra a que se entrega (solo "lo antes posible"). */
    total: Tiempo | null;
  };
  repartidores: { repartidorId: string; entregas: number; viaje: Tiempo | null; efectivo: number }[];
  clientes: {
    unicos: number;
    /** Hicieron su primer pedido en este período. */
    nuevos: number;
    /** Ya habían pedido antes. */
    vuelven: number;
    top: { nombre: string; telefono: string; pedidos: number; ventas: number }[];
  };
}

/**
 * Calcula todas las métricas de un período.
 * @param primerPedido teléfono → fecha de su primer pedido (de toda la historia).
 */
export function calcularMetricas(
  pedidos: PedidoMetrica[],
  rango: Rango,
  primerPedido: Map<string, string>,
): Metricas {
  const validos = pedidos.filter((p) => p.estado !== "cancelado");
  const jornadas = listaJornadas(rango.desde, rango.hasta);

  // ----- por jornada -----
  const porJornada = new Map(jornadas.map((j) => [j, { jornada: j, ventas: 0, pedidos: 0 }]));
  // ----- por hora (orden de la noche: 6, 7… 23, 0… 5) -----
  const horas = Array.from({ length: 24 }, (_, i) => (i + HORA_CORTE_JORNADA) % 24);
  const porHora = new Map(horas.map((h) => [h, { hora: h, ventas: 0, pedidos: 0 }]));

  for (const pedido of validos) {
    const instante = new Date(pedido.creadoEn);
    const dia = porJornada.get(jornadaDe(instante));
    if (dia) {
      dia.ventas += pedido.total;
      dia.pedidos += 1;
    }
    const hora = porHora.get(horaLocal(instante));
    if (hora) {
      hora.ventas += pedido.total;
      hora.pedidos += 1;
    }
  }

  // ----- por día de la semana (promedio por noche) -----
  const porDiaSemana = [1, 2, 3, 4, 5, 6, 0].map((dia) => {
    const noches = [...porJornada.values()].filter((j) => diaSemana(j.jornada) === dia);
    return {
      dia,
      noches: noches.length,
      ventasPromedio: noches.length === 0 ? 0 : Math.round(suma(noches.map((n) => n.ventas)) / noches.length),
      pedidosPromedio: noches.length === 0 ? 0 : suma(noches.map((n) => n.pedidos)) / noches.length,
    };
  });

  // ----- productos y extras -----
  const productos = new Map<string, { nombre: string; unidades: number; importe: number }>();
  const extras = new Map<string, { nombre: string; veces: number; importe: number }>();
  let pedidosConExtras = 0;
  for (const pedido of validos) {
    let tieneExtras = false;
    for (const item of pedido.items) {
      const clave = item.productoId ?? item.nombre;
      const producto = productos.get(clave) ?? { nombre: item.nombre, unidades: 0, importe: 0 };
      producto.unidades += item.cantidad;
      producto.importe += item.precioUnitario * item.cantidad;
      productos.set(clave, producto);
      for (const extra of item.extras) {
        tieneExtras = true;
        const datos = extras.get(extra.nombre) ?? { nombre: extra.nombre, veces: 0, importe: 0 };
        datos.veces += item.cantidad;
        datos.importe += extra.precio * item.cantidad;
        extras.set(extra.nombre, datos);
      }
    }
    if (tieneExtras) pedidosConExtras += 1;
  }

  // ----- entrega y pagos -----
  const entrega = (["delivery", "take-away"] as const).map((tipo) => {
    const lista = validos.filter((p) => p.entrega === tipo);
    return { tipo, pedidos: lista.length, ventas: suma(lista.map((p) => p.total)) };
  });
  const pagos = (["efectivo", "transferencia", "mercadopago"] as const)
    .map((pago) => {
      const lista = validos.filter((p) => p.pago === pago);
      return { pago, pedidos: lista.length, ventas: suma(lista.map((p) => p.total)) };
    })
    .filter((p) => p.pedidos > 0);

  // ----- cancelaciones -----
  const motivos = new Map<string, number>();
  for (const pedido of pedidos.filter((p) => p.estado === "cancelado")) {
    const motivo = pedido.motivoCancelacion ?? "Sin motivo anotado";
    motivos.set(motivo, (motivos.get(motivo) ?? 0) + 1);
  }

  // ----- tiempos -----
  const lista = (desde: (p: PedidoMetrica) => number | null, hasta: (p: PedidoMetrica) => number | null, cuales: PedidoMetrica[]) =>
    cuales.flatMap((p) => {
      const a = desde(p);
      const b = hasta(p);
      return a === null || b === null ? [] : [minutos(a, b)];
    });
  const creado = (p: PedidoMetrica) => Date.parse(p.creadoEn);
  const cuandoPaso = (estado: EstadoPedido) => (p: PedidoMetrica) => primerEvento(p, estado);
  const loAntesPosible = validos.filter((p) => p.cuando === "ya");
  const deliveries = validos.filter((p) => p.entrega === "delivery");

  const tiempos = {
    aceptacion: resumirTiempos(lista(creado, cuandoPaso("en_preparacion"), loAntesPosible)),
    preparacion: resumirTiempos(lista(cuandoPaso("en_preparacion"), cuandoPaso("listo"), validos)),
    viaje: resumirTiempos(lista(cuandoPaso("en_camino"), cuandoPaso("entregado"), deliveries)),
    total: resumirTiempos(lista(creado, cuandoPaso("entregado"), loAntesPosible)),
  };

  // ----- repartidores -----
  const porRepartidor = new Map<string, PedidoMetrica[]>();
  for (const pedido of deliveries) {
    if (!pedido.repartidorId || pedido.estado !== "entregado") continue;
    porRepartidor.set(pedido.repartidorId, [...(porRepartidor.get(pedido.repartidorId) ?? []), pedido]);
  }
  const repartidores = [...porRepartidor.entries()]
    .map(([repartidorId, suyos]) => ({
      repartidorId,
      entregas: suyos.length,
      viaje: resumirTiempos(lista(cuandoPaso("en_camino"), cuandoPaso("entregado"), suyos)),
      efectivo: suma(suyos.filter((p) => p.pago === "efectivo").map((p) => p.total)),
    }))
    .sort((a, b) => b.entregas - a.entregas);

  // ----- clientes -----
  const inicio = limitesRango(rango).desde.getTime();
  const porCliente = new Map<string, { nombre: string; telefono: string; pedidos: number; ventas: number }>();
  for (const pedido of validos) {
    const cliente = porCliente.get(pedido.clienteTelefono) ?? {
      nombre: pedido.clienteNombre,
      telefono: pedido.clienteTelefono,
      pedidos: 0,
      ventas: 0,
    };
    cliente.pedidos += 1;
    cliente.ventas += pedido.total;
    porCliente.set(pedido.clienteTelefono, cliente);
  }
  const telefonos = [...porCliente.keys()];
  const nuevos = telefonos.filter((tel) => {
    const primero = primerPedido.get(tel);
    return primero === undefined || Date.parse(primero) >= inicio;
  }).length;

  return {
    resumen: calcularResumen(pedidos),
    porJornada: [...porJornada.values()],
    porHora: [...porHora.values()],
    porDiaSemana,
    productos: [...productos.values()].sort((a, b) => b.unidades - a.unidades || b.importe - a.importe),
    extras: [...extras.values()].sort((a, b) => b.veces - a.veces),
    pedidosConExtras: validos.length === 0 ? 0 : pedidosConExtras / validos.length,
    entrega,
    pagos,
    cancelaciones: [...motivos.entries()].map(([motivo, n]) => ({ motivo, pedidos: n })).sort((a, b) => b.pedidos - a.pedidos),
    tiempos,
    repartidores,
    clientes: {
      unicos: telefonos.length,
      nuevos,
      vuelven: telefonos.length - nuevos,
      top: [...porCliente.values()].sort((a, b) => b.pedidos - a.pedidos || b.ventas - a.ventas).slice(0, 5),
    },
  };
}

// ---------- ayudantes ----------

function suma(numeros: number[]): number {
  return numeros.reduce((total, n) => total + n, 0);
}

/** Primera vez que el pedido pasó a un estado (en milisegundos), o null. */
function primerEvento(pedido: PedidoMetrica, estado: EstadoPedido): number | null {
  const veces = pedido.eventos.filter((e) => e.estado === estado).map((e) => Date.parse(e.creadoEn));
  return veces.length === 0 ? null : Math.min(...veces);
}

function minutos(desde: number, hasta: number): number {
  return (hasta - desde) / 60_000;
}

/** Mediana y promedio. Descarta valores imposibles (negativos o de más de 5 horas). */
export function resumirTiempos(valores: number[]): Tiempo | null {
  const limpios = valores.filter((v) => v >= 0 && v <= 300).sort((a, b) => a - b);
  if (limpios.length === 0) return null;
  const medio = Math.floor(limpios.length / 2);
  const mediana = limpios.length % 2 === 1 ? limpios[medio] : (limpios[medio - 1] + limpios[medio]) / 2;
  return {
    mediana: Math.round(mediana),
    promedio: Math.round(suma(limpios) / limpios.length),
    casos: limpios.length,
  };
}

// =========================================================
// Exportar a Excel (archivo CSV)
// =========================================================

/**
 * Un campo del CSV: entre comillas si tiene ; comillas o saltos de línea.
 * Un texto que empieza con = + - @ (o tabulación / retorno) Excel lo toma como FÓRMULA: un
 * cliente que se llame "=HIPERVINCULO(…)" podría hacer que Excel abra una página o muestre
 * datos engañosos. A esos textos se les antepone un apóstrofo (') y Excel los muestra como texto.
 * Los números (precios, cantidades) quedan como números.
 */
export function campoCsv(valor: string | number): string {
  const texto = typeof valor === "string" && /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : String(valor);
  return /[;"\n\r]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

/**
 * Arma un CSV con un pedido por fila, listo para abrir con Excel en español
 * (separado por ";" y con la marca BOM para que respete los acentos).
 */
export function pedidosACsv(pedidos: PedidoMetrica[], nombreRepartidor: Map<string, string>): string {
  const formatoFecha = new Intl.DateTimeFormat("es-AR", {
    timeZone: LOCAL.zonaHoraria,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const formatoHora = new Intl.DateTimeFormat("es-AR", {
    timeZone: LOCAL.zonaHoraria,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const encabezado = [
    "Número", "Fecha", "Hora", "Noche", "Estado", "Cliente", "Teléfono", "Entrega", "Pago",
    "Productos", "Unidades", "Subtotal", "Envío", "Total", "Repartidor", "Motivo de cancelación",
  ];
  const filas = [...pedidos]
    .sort((a, b) => a.id - b.id)
    .map((p) => {
      const instante = new Date(p.creadoEn);
      const productos = p.items
        .map((i) => `${i.cantidad}x ${i.nombre}${i.extras.length ? ` (+ ${i.extras.map((e) => e.nombre).join(", ")})` : ""}`)
        .join(" | ");
      return [
        p.id,
        formatoFecha.format(instante),
        formatoHora.format(instante),
        fechaCorta(jornadaDe(instante)),
        NOMBRE_ESTADO[p.estado],
        p.clienteNombre,
        p.clienteTelefono,
        p.entrega === "delivery" ? "Delivery" : "Retira",
        NOMBRE_PAGO[p.pago],
        productos,
        suma(p.items.map((i) => i.cantidad)),
        p.subtotal,
        p.envio,
        p.total,
        p.repartidorId ? (nombreRepartidor.get(p.repartidorId) ?? "") : "",
        p.motivoCancelacion ?? "",
      ];
    });
  return "﻿" + [encabezado, ...filas].map((fila) => fila.map(campoCsv).join(";")).join("\r\n");
}
