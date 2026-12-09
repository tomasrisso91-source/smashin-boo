// Registro de cambios: funciones "puras" para mostrar en castellano lo que guarda
// la tabla registro_cambios (0016_roles_auditoria.sql).
// Ej.: { tabla: "productos", cambios: { precio: [12000, 13000] } }
//   → "Producto «Gohan»" · "Precio: $ 12.000 → $ 13.000"

import { formatearPrecio } from "@/lib/formato";
import { leerSemana } from "@/lib/configuracion";
import { formatearHora, resumenHorario } from "@/lib/horarios";

export type AccionRegistro = "crear" | "cambiar" | "borrar";

export interface CambioRegistro {
  id: number;
  creadoEn: string;
  quien: string;
  tabla: string;
  registro: string | null;
  etiqueta: string | null;
  accion: AccionRegistro;
  /** { campo: [antes, después] } */
  cambios: Record<string, [unknown, unknown]>;
}

/** Qué es cada tabla, en singular (para los títulos y el filtro). */
export const NOMBRE_TABLA: Record<string, string> = {
  productos: "Producto",
  categorias: "Categoría",
  extras: "Extra",
  configuracion: "Local",
  pedidos: "Pedido",
  insumos: "Insumo",
  receta_items: "Receta",
  combo_items: "Combo",
  repartidores: "Repartidor",
  personal: "Personal",
  gastos: "Gasto",
  gastos_recurrentes: "Gasto que se repite",
  cierres_dia: "Cierre de caja",
  whatsapp_ajustes: "WhatsApp",
  puntos_config: "Programa de puntos",
};

/** Nombres de los campos que más se ven. Los demás se muestran con espacios en vez de "_". */
const NOMBRE_CAMPO: Record<string, string> = {
  precio: "Precio",
  disponible: "A la venta",
  nombre: "Nombre",
  descripcion: "Descripción",
  categoria_id: "Categoría",
  imagen: "Foto",
  orden: "Orden",
  categorias: "Categorías",
  tipo: "Tipo",
  estado: "Estado",
  pagado: "Pagado",
  repartidor_id: "Repartidor",
  motivo_cancelacion: "Motivo",
  total: "Total",
  costo_compra: "Costo de compra",
  cantidad_compra: "Cantidad por compra",
  presentacion: "Presentación",
  merma: "Merma (%)",
  stock_minimo: "Stock mínimo",
  proveedor: "Proveedor",
  activo: "Activo",
  rol: "Rol",
  monto: "Monto",
  fecha: "Fecha",
  categoria: "Categoría",
  dia: "Día del mes",
  apertura: "Abre",
  horario_semanal: "Días y horario",
  cierre: "Cierra",
  costo_envio: "Envío",
  alias_transferencia: "Alias",
  mensaje_cerrado: "Mensaje de cerrado",
  demora_minima: "Demora mínima (min)",
  whatsapp: "WhatsApp",
  direccion: "Dirección",
  efectivo_contado: "Efectivo contado",
  efectivo_esperado: "Efectivo esperado",
  fondo_inicial: "Cambio al abrir",
  salidas: "Salió de la caja",
  nota: "Nota",
  cantidad: "Cantidad",
  insumo_id: "Insumo",
  telefono_alertas: "Celular para alertas",
  avisos_pedidos: "Avisar a los clientes",
  respuesta_auto: "Contestar con el link",
  alertas_dueno: "Alertas al dueño",
};

/** Campos que son plata. */
const CAMPOS_PESOS = new Set([
  "precio", "total", "subtotal", "envio", "costo_compra", "monto", "costo_envio", "paga_con",
  "efectivo_contado", "efectivo_esperado", "fondo_inicial", "salidas", "ventas", "efectivo",
  "transferencia", "mercadopago", "compra_minima", "descuento_puntos",
]);

/** Campos que son una hora del día en minutos desde la medianoche. */
const CAMPOS_HORA = new Set(["apertura", "cierre", "horario_programado"]);

const NOMBRE_ESTADO: Record<string, string> = {
  nuevo: "Nuevo",
  en_preparacion: "En preparación",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export function nombreCampo(campo: string): string {
  return NOMBRE_CAMPO[campo] ?? campo.charAt(0).toUpperCase() + campo.slice(1).replaceAll("_", " ");
}

/** Un valor tal como lo leería una persona. */
export function textoValor(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "(vacío)";
  if (typeof valor === "boolean") return valor ? "sí" : "no";
  if (typeof valor === "number") {
    if (CAMPOS_PESOS.has(campo)) return formatearPrecio(valor);
    if (CAMPOS_HORA.has(campo)) return formatearHora(valor);
    return String(valor);
  }
  if (campo === "estado" && typeof valor === "string") return NOMBRE_ESTADO[valor] ?? valor;
  if (campo === "horario_semanal") {
    const semana = leerSemana(valor);
    return semana ? resumenHorario({ apertura: 0, cierre: 24 * 60, semana }).join(" · ") : "(igual todos los días)";
  }
  if (Array.isArray(valor)) return valor.length === 0 ? "(ninguna)" : valor.map(String).join(", ");
  if (typeof valor === "object") return JSON.stringify(valor).slice(0, 60);
  return String(valor);
}

/** Título de una fila: "Producto «Gohan»", "Pedido #2731 (Ana)". */
export function tituloCambio(c: Pick<CambioRegistro, "tabla" | "registro" | "etiqueta">): string {
  const tipo = NOMBRE_TABLA[c.tabla] ?? c.tabla;
  if (c.tabla === "pedidos") return `Pedido #${c.registro}${c.etiqueta ? ` (${c.etiqueta})` : ""}`;
  if (c.tabla === "configuracion") return "Datos del local";
  if (c.tabla === "whatsapp_ajustes") return "Ajustes de WhatsApp";
  if (c.tabla === "puntos_config") return "Programa de puntos";
  return c.etiqueta ? `${tipo} «${c.etiqueta}»` : tipo;
}

/** Verbo de la acción, ej.: "cambió", "canceló". */
export function verboCambio(c: Pick<CambioRegistro, "tabla" | "accion" | "cambios">): string {
  if (c.tabla === "pedidos" && c.cambios.estado?.[1] === "cancelado") return "canceló";
  return { crear: "creó", cambiar: "cambió", borrar: "borró" }[c.accion];
}

/** Campos que no aportan al leer (ids internos, fechas de sistema). */
const CAMPOS_OCULTOS = new Set(["id", "user_id", "creado_por", "cerrado_por", "es_prueba", "rendiciones", "jornada"]);

export interface LineaCambio {
  campo: string;
  /** "$ 12.000 → $ 13.000" al cambiar; solo el valor al crear o borrar. */
  texto: string;
}

/** Detalle de un cambio, una línea por campo. Al crear o borrar se muestran los primeros datos. */
export function detalleCambio(c: Pick<CambioRegistro, "accion" | "cambios">, maximo = 8): LineaCambio[] {
  const lineas: LineaCambio[] = [];
  for (const [campo, [antes, despues]] of Object.entries(c.cambios)) {
    if (CAMPOS_OCULTOS.has(campo)) continue;
    const texto =
      c.accion === "cambiar"
        ? `${textoValor(campo, antes)} → ${textoValor(campo, despues)}`
        : textoValor(campo, c.accion === "crear" ? despues : antes);
    lineas.push({ campo: nombreCampo(campo), texto });
  }
  return lineas.slice(0, maximo);
}
