// /admin → WhatsApp: leer y guardar los ajustes del bot y ver el historial.
// Solo el admin puede (lo controla la base: 0018_whatsapp.sql).

import { supabaseNavegador } from "@/lib/supabase/navegador";

export const FALTA_SQL_WHATSAPP = "Falta correr supabase/migrations/0018_whatsapp.sql en el SQL Editor de Supabase.";

export interface AjustesWhatsapp {
  /** Celular del dueño para las alertas (54 + característica + número), o vacío. */
  telefonoAlertas: string;
  avisosPedidos: boolean;
  respuestaAuto: boolean;
  alertasDueno: boolean;
}

export interface MensajeWhatsapp {
  id: number;
  creadoEn: string;
  telefono: string;
  direccion: "entrante" | "saliente";
  tipo: string;
  texto: string | null;
  pedidoId: number | null;
  estado: "enviando" | "enviado" | "error" | "prueba";
  error: string | null;
}

function errorLegible(mensaje: string): string {
  return /whatsapp_|schema cache/.test(mensaje) ? FALTA_SQL_WHATSAPP : "No se pudo cargar. Revisá la conexión.";
}

export async function traerAjustesWhatsapp(): Promise<AjustesWhatsapp> {
  const { data, error } = await supabaseNavegador()
    .from("whatsapp_ajustes")
    .select("telefono_alertas, avisos_pedidos, respuesta_auto, alertas_dueno")
    .eq("id", 1)
    .single();
  if (error) throw new Error(errorLegible(error.message));
  return {
    telefonoAlertas: data.telefono_alertas ?? "",
    avisosPedidos: data.avisos_pedidos,
    respuestaAuto: data.respuesta_auto,
    alertasDueno: data.alertas_dueno,
  };
}

/** Deja solo los números. Vacío = sin celular para alertas. */
export function normalizarCelular(texto: string): string {
  return texto.replace(/\D/g, "");
}

export async function guardarAjustesWhatsapp(ajustes: AjustesWhatsapp): Promise<void> {
  const telefono = normalizarCelular(ajustes.telefonoAlertas);
  if (telefono && (telefono.length < 10 || telefono.length > 13)) {
    throw new Error("El celular tiene que tener entre 10 y 13 números (ej.: 542273421475).");
  }
  const { data, error } = await supabaseNavegador()
    .from("whatsapp_ajustes")
    .update({
      telefono_alertas: telefono || null,
      avisos_pedidos: ajustes.avisosPedidos,
      respuesta_auto: ajustes.respuestaAuto,
      alertas_dueno: ajustes.alertasDueno,
    })
    .eq("id", 1)
    .select("id");
  if (error || !data?.length) throw new Error(error ? errorLegible(error.message) : "No se pudo guardar.");
}

export async function traerMensajesWhatsapp(cantidad = 50): Promise<MensajeWhatsapp[]> {
  const { data, error } = await supabaseNavegador()
    .from("whatsapp_mensajes")
    .select("id, creado_en, telefono, direccion, tipo, texto, pedido_id, estado, error")
    .order("id", { ascending: false })
    .limit(cantidad);
  if (error) throw new Error(errorLegible(error.message));
  return data.map((f) => ({
    id: f.id,
    creadoEn: f.creado_en,
    telefono: f.telefono,
    direccion: f.direccion,
    tipo: f.tipo,
    texto: f.texto,
    pedidoId: f.pedido_id,
    estado: f.estado,
    error: f.error,
  }));
}

/** Qué es cada tipo de mensaje, en castellano. */
export function nombreTipoMensaje(tipo: string): string {
  const nombres: Record<string, string> = {
    texto: "Mensaje",
    pedido: "Pedido",
    otro: "Audio, foto u otro",
    confirmacion: "Confirmación del pedido",
    "estado:en_preparacion": "Aviso: en preparación",
    "estado:listo": "Aviso: listo para retirar",
    "estado:en_camino": "Aviso: en camino",
    "estado:cancelado": "Aviso: cancelado",
    saludo: "Saludo con el link",
    alertas_activadas: "Alertas activadas",
    "alerta:cocina": "Alerta: cocina",
    "alerta:demora": "Alerta: demora",
  };
  return nombres[tipo] ?? (tipo.startsWith("alerta:") ? "Alerta" : tipo);
}
