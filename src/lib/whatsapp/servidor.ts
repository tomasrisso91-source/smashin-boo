// Bot de WhatsApp: lo que corre en el servidor (manda mensajes y lee/escribe la base
// con la llave secreta). Los textos y las decisiones están en whatsapp/mensajes.ts.
//
// Llaves (en .env y en Vercel; las crea el dueño en Meta, ver docs/cambios-comunes.md):
//   WHATSAPP_TOKEN        token permanente del "usuario del sistema" de Meta
//   WHATSAPP_NUMERO_ID    id del número de teléfono (no es el número: es un id largo de Meta)
//   WHATSAPP_APP_SECRET   clave secreta de la app de Meta (para comprobar la firma del webhook)
//   WHATSAPP_VERIFICACION palabra que inventa el dueño para conectar el webhook
//   WHATSAPP_TAREA_CLAVE  clave que usa Supabase para llamar a la tarea de cada minuto
// Sin WHATSAPP_TOKEN o WHATSAPP_NUMERO_ID, el bot anda en "modo prueba": anota los
// mensajes en el historial pero no los manda.
import "server-only";
import { cocinaDesconectada, pedidosDemorados } from "@/lib/alertas";
import { leerConfiguracion } from "@/lib/configuracion-db";
import { estadoDelLocal, momentoEnElLocal } from "@/lib/horarios";
import type { EstadoPedido } from "@/lib/pedidos-cocina";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import {
  avisoDeEstado,
  codigoDeSeguimiento,
  ESTADOS_CON_AVISO,
  MINUTOS_VENTANA,
  mismoTelefono,
  textoAlerta,
  textoAlertasActivadas,
  textoConfirmacion,
  textoSaludo,
  tocaSaludo,
  celularArgentino,
  ventanaAbierta,
  type MensajeEntrante,
} from "./mensajes";

/** Versión de la API de Meta (Graph API). Meta mantiene cada versión unos 2 años. */
const VERSION_API = "v26.0";

/** Cada cuánto se puede repetir la alerta "la cocina se desconectó". */
const MINUTOS_ENTRE_ALERTAS_COCINA = 60;

type Db = ReturnType<typeof supabaseAdmin>;

interface Ajustes {
  telefono_alertas: string | null;
  avisos_pedidos: boolean;
  respuesta_auto: boolean;
  alertas_dueno: boolean;
}

const AJUSTES_APAGADOS: Ajustes = { telefono_alertas: null, avisos_pedidos: false, respuesta_auto: false, alertas_dueno: false };

/** ¿Están las llaves de Meta? Si no, se anota todo pero no se manda (modo prueba). */
export function whatsappConectado(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_NUMERO_ID);
}

async function leerAjustes(db: Db): Promise<Ajustes> {
  const { data } = await db
    .from("whatsapp_ajustes")
    .select("telefono_alertas, avisos_pedidos, respuesta_auto, alertas_dueno")
    .eq("id", 1)
    .maybeSingle();
  return (data as Ajustes | null) ?? AJUSTES_APAGADOS;
}

// =========================================================
// Mandar un mensaje
// =========================================================

/** Llama a la API de Meta. Devuelve el id del mensaje o el error en castellano. */
async function enviarAMeta(para: string, texto: string): Promise<{ id: string | null; error: string | null }> {
  try {
    const respuesta = await fetch(
      `https://graph.facebook.com/${VERSION_API}/${process.env.WHATSAPP_NUMERO_ID}/messages`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: para,
          type: "text",
          text: { body: texto, preview_url: true },
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const datos = (await respuesta.json().catch(() => null)) as {
      messages?: { id?: string }[];
      error?: { message?: string; code?: number };
    } | null;
    if (!respuesta.ok) {
      return { id: null, error: `Meta respondió ${respuesta.status}: ${datos?.error?.message ?? "sin detalle"}`.slice(0, 300) };
    }
    return { id: datos?.messages?.[0]?.id ?? null, error: null };
  } catch (e) {
    return { id: null, error: `No se pudo conectar con Meta: ${e instanceof Error ? e.message : "error desconocido"}`.slice(0, 300) };
  }
}

interface Saliente {
  telefono: string;
  tipo: string;
  texto: string;
  pedidoId?: number | null;
}

/**
 * Anota el mensaje en el historial y lo manda.
 * Primero se anota como "enviando": si ya había un aviso igual para ese pedido,
 * la base lo rechaza (índice whatsapp_aviso_unico) y no se manda dos veces.
 */
async function mandar(db: Db, m: Saliente): Promise<"enviado" | "prueba" | "repetido" | "error"> {
  const { data: fila, error } = await db
    .from("whatsapp_mensajes")
    .insert({
      telefono: m.telefono,
      direccion: "saliente",
      tipo: m.tipo,
      texto: m.texto,
      pedido_id: m.pedidoId ?? null,
      estado: "enviando",
    })
    .select("id")
    .single();
  if (error) return error.code === "23505" ? "repetido" : "error";

  if (!whatsappConectado()) {
    await db.from("whatsapp_mensajes").update({ estado: "prueba" }).eq("id", fila.id);
    return "prueba";
  }
  const resultado = await enviarAMeta(m.telefono, m.texto);
  await db
    .from("whatsapp_mensajes")
    .update(resultado.error ? { estado: "error", error: resultado.error } : { estado: "enviado", wa_id: resultado.id })
    .eq("id", fila.id);
  return resultado.error ? "error" : "enviado";
}

// =========================================================
// Mensajes que llegan (webhook)
// =========================================================

/**
 * Qué hace el bot con cada mensaje:
 *   - con el link de seguimiento → lo une al pedido y confirma que va a avisar;
 *   - del celular del dueño → activa las alertas por 24 h (y se lo confirma);
 *   - cualquier otro → saludo con el link de la tienda (como mucho cada 12 h).
 * `origen` = dirección de la tienda (ej.: "https://smashingbuu.com.ar"), para el link.
 */
export async function procesarEntrante(m: MensajeEntrante, origen: string): Promise<void> {
  const db = supabaseAdmin();

  // 1) Anotarlo. Si Meta lo manda dos veces (pasa), la segunda vez wa_id ya existe y se corta acá.
  const { data: anotado, error } = await db
    .from("whatsapp_mensajes")
    .insert({ telefono: m.de, direccion: "entrante", tipo: m.texto === null ? "otro" : "texto", texto: m.texto, wa_id: m.waId })
    .select("id")
    .single();
  if (error) return;

  // 2) El chat: guardamos cuándo escribió (abre las 24 h gratis).
  const { data: chat } = await db
    .from("whatsapp_chats")
    .select("ultima_respuesta_auto")
    .eq("telefono", m.de)
    .maybeSingle();
  await db.from("whatsapp_chats").upsert({ telefono: m.de, nombre: m.nombre, ultimo_entrante: m.fecha.toISOString() });
  const ajustes = await leerAjustes(db);
  const ahora = new Date();

  // 3) ¿Es el mensaje de un pedido? (trae el link de seguimiento)
  const codigo = codigoDeSeguimiento(m.texto);
  if (codigo) {
    const { data: pedido } = await db
      .from("pedidos")
      .select("id, cliente_nombre, entrega, cliente_telefono, whatsapp_cliente")
      .eq("codigo_seguimiento", codigo)
      .eq("es_prueba", false)
      .gte("creado_en", new Date(ahora.getTime() - 24 * 3600000).toISOString())
      .maybeSingle();
    // Los avisos del pedido van al primer WhatsApp que mandó el link, o al del teléfono del pedido.
    // Si otra persona reenvía el link (captura, link compartido), no se los queda.
    const puedeAtarlo =
      pedido &&
      (!pedido.whatsapp_cliente || pedido.whatsapp_cliente === m.de || mismoTelefono(m.de, pedido.cliente_telefono));
    if (pedido && puedeAtarlo) {
      await db.from("pedidos").update({ whatsapp_cliente: m.de }).eq("id", pedido.id);
      await db.from("whatsapp_mensajes").update({ tipo: "pedido", pedido_id: pedido.id }).eq("id", anotado.id);
      if (ajustes.avisos_pedidos) {
        await mandar(db, {
          telefono: m.de,
          tipo: "confirmacion",
          texto: textoConfirmacion(pedido.id, pedido.cliente_nombre, pedido.entrega),
          pedidoId: pedido.id,
        });
      }
      return;
    }
  }

  // 4) ¿Es el dueño? (va después del pedido: así el dueño también puede probar un pedido)
  if (ajustes.alertas_dueno && mismoTelefono(m.de, ajustes.telefono_alertas)) {
    if (tocaSaludo(chat?.ultima_respuesta_auto, ahora)) {
      const hasta = new Date(m.fecha.getTime() + MINUTOS_VENTANA * 60000);
      await mandar(db, { telefono: m.de, tipo: "alertas_activadas", texto: textoAlertasActivadas(hasta) });
      await db.from("whatsapp_chats").update({ ultima_respuesta_auto: ahora.toISOString() }).eq("telefono", m.de);
    }
    return;
  }

  // 5) Cualquier otro mensaje: saludo con el link (no a cada rato: una persona del local también responde).
  if (ajustes.respuesta_auto && tocaSaludo(chat?.ultima_respuesta_auto, ahora)) {
    const config = await leerConfiguracion();
    await mandar(db, { telefono: m.de, tipo: "saludo", texto: textoSaludo(origen, config, momentoEnElLocal(ahora)) });
    await db.from("whatsapp_chats").update({ ultima_respuesta_auto: ahora.toISOString() }).eq("telefono", m.de);
  }
}

// =========================================================
// Tarea de cada minuto: avisos pendientes
// =========================================================

export interface ResumenTarea {
  avisos: number;
  alertas: number;
}

/** Manda lo que esté pendiente. La llama Supabase cada minuto (ver 0018_whatsapp.sql). */
export async function procesarPendientes(): Promise<ResumenTarea> {
  const db = supabaseAdmin();
  const ajustes = await leerAjustes(db);
  const ahora = new Date();
  const resumen: ResumenTarea = { avisos: 0, alertas: 0 };
  if (ajustes.avisos_pedidos) resumen.avisos = await avisosDePedidos(db, ahora);
  if (ajustes.alertas_dueno && ajustes.telefono_alertas) resumen.alertas = await alertasAlDueno(db, ajustes.telefono_alertas, ahora);
  return resumen;
}

/** Cómo va cada pedido, a los clientes que escribieron por WhatsApp. */
async function avisosDePedidos(db: Db, ahora: Date): Promise<number> {
  const { data: pedidos } = await db
    .from("pedidos")
    .select("id, estado, entrega, cliente_nombre, whatsapp_cliente")
    .not("whatsapp_cliente", "is", null)
    .eq("es_prueba", false)
    .in("estado", ESTADOS_CON_AVISO)
    .gte("creado_en", new Date(ahora.getTime() - 24 * 3600000).toISOString());
  if (!pedidos?.length) return 0;

  const telefonos = [...new Set(pedidos.map((p) => p.whatsapp_cliente as string))];
  const [{ data: chats }, { data: yaMandados }] = await Promise.all([
    db.from("whatsapp_chats").select("telefono, ultimo_entrante").in("telefono", telefonos),
    db
      .from("whatsapp_mensajes")
      .select("pedido_id, tipo")
      .eq("direccion", "saliente")
      .neq("estado", "error")
      .in("pedido_id", pedidos.map((p) => p.id)),
  ]);
  const ultimoEntrante = new Map((chats ?? []).map((c) => [c.telefono as string, c.ultimo_entrante as string]));
  const mandados = new Set((yaMandados ?? []).map((m) => `${m.pedido_id}|${m.tipo}`));
  const { direccion } = await leerConfiguracion();

  let cantidad = 0;
  for (const p of pedidos) {
    const aviso = avisoDeEstado(
      { id: p.id, estado: p.estado as EstadoPedido, entrega: p.entrega, clienteNombre: p.cliente_nombre },
      direccion,
    );
    if (!aviso || mandados.has(`${p.id}|${aviso.tipo}`)) continue;
    if (!ventanaAbierta(ultimoEntrante.get(p.whatsapp_cliente as string), ahora)) continue; // costaría plata
    const resultado = await mandar(db, { telefono: p.whatsapp_cliente as string, tipo: aviso.tipo, texto: aviso.texto, pedidoId: p.id });
    if (resultado === "enviado" || resultado === "prueba") cantidad++;
  }
  return cantidad;
}

/** Alertas urgentes al celular del dueño (solo si escribió en las últimas 24 h). */
async function alertasAlDueno(db: Db, telefonoAlertas: string, ahora: Date): Promise<number> {
  // El chat del dueño con el número exacto, como lo manda Meta (549… o 54…). Antes se buscaba
  // "cualquiera que termine igual", y un número de otro país podía recibir las alertas.
  const celular = celularArgentino(telefonoAlertas);
  if (!celular) return 0;
  const { data: chats } = await db
    .from("whatsapp_chats")
    .select("telefono, ultimo_entrante")
    .in("telefono", [`549${celular}`, `54${celular}`])
    .order("ultimo_entrante", { ascending: false })
    .limit(1);
  const chat = chats?.[0];
  if (!chat || !ventanaAbierta(chat.ultimo_entrante, ahora)) return 0;
  const para = chat.telefono as string;

  const hace = (minutos: number) => new Date(ahora.getTime() - minutos * 60000).toISOString();
  const [config, latido, activos, ajustesAlertas, guardadas, ultimaCocina] = await Promise.all([
    leerConfiguracion(),
    db.from("latidos").select("ultimo").eq("id", "cocina").maybeSingle(),
    db
      .from("pedidos")
      .select("id, creado_en, estado, cuando, horario_programado, cliente_nombre")
      .in("estado", ["nuevo", "en_preparacion", "listo", "en_camino"])
      .eq("es_prueba", false)
      .gte("creado_en", hace(12 * 60)),
    db.from("ajustes_alertas").select("demora_pedido_min").eq("id", 1).maybeSingle(),
    db
      .from("alertas")
      .select("id, titulo, detalle")
      .eq("nivel", "urgente")
      .is("enviada_en", null)
      .is("resuelta_en", null)
      .gte("creado_en", hace(6 * 60)),
    db
      .from("whatsapp_mensajes")
      .select("id")
      .eq("tipo", "alerta:cocina")
      .neq("estado", "error")
      .gte("creado_en", hace(MINUTOS_ENTRE_ALERTAS_COCINA))
      .limit(1),
  ]);

  let cantidad = 0;
  const contar = (r: Awaited<ReturnType<typeof mandar>>) => {
    if (r === "enviado" || r === "prueba") cantidad++;
  };

  // La cocina se desconectó (o nadie abrió /cocina) con el local abierto.
  const abierto = estadoDelLocal(momentoEnElLocal(ahora), config).abierto;
  const cocina = cocinaDesconectada((latido.data as { ultimo: string } | null)?.ultimo ?? null, ahora, abierto);
  if (cocina && !ultimaCocina.data?.length) {
    contar(await mandar(db, { telefono: para, tipo: "alerta:cocina", texto: textoAlerta(cocina.titulo, cocina.detalle) }));
  }

  // Pedidos muy demorados (solo los urgentes: 1,5 veces el límite). Uno por pedido.
  const demoraMin = (ajustesAlertas.data as { demora_pedido_min: number } | null)?.demora_pedido_min ?? 45;
  const demorados = pedidosDemorados(
    (activos.data ?? []).map((p) => ({
      id: p.id,
      creadoEn: p.creado_en,
      estado: p.estado as EstadoPedido,
      cuando: p.cuando,
      horarioProgramado: p.horario_programado,
      clienteNombre: p.cliente_nombre,
    })),
    ahora,
    momentoEnElLocal(ahora).minutos,
    demoraMin,
  );
  for (const d of demorados.filter((a) => a.nivel === "urgente")) {
    const pedidoId = Number(d.clave.replace("demora-", ""));
    contar(await mandar(db, { telefono: para, tipo: "alerta:demora", texto: textoAlerta(d.titulo, d.detalle), pedidoId }));
  }

  // Alertas guardadas en la base (sin stock, agotado automático…) que son urgentes.
  for (const a of guardadas.data ?? []) {
    const r = await mandar(db, { telefono: para, tipo: `alerta:${a.id}`, texto: textoAlerta(a.titulo, a.detalle) });
    if (r !== "error") await db.from("alertas").update({ enviada_en: ahora.toISOString() }).eq("id", a.id);
    contar(r);
  }
  return cantidad;
}
