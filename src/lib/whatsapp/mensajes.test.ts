import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { CONFIG_POR_DEFECTO } from "@/lib/configuracion";
import { firmaValida, mismaClave } from "./firma";
import {
  avisoDeEstado,
  codigoDeSeguimiento,
  leerWebhook,
  mismoTelefono,
  textoConfirmacion,
  textoSaludo,
  tocaSaludo,
  ventanaAbierta,
} from "./mensajes";

const ahora = new Date("2026-12-04T23:00:00Z");

test("teléfonos: 549… de Meta es el mismo que 54… o el número suelto", () => {
  assert.equal(mismoTelefono("5492273421475", "542273421475"), true);
  assert.equal(mismoTelefono("5492273421475", "2273 42-1475"), true);
  assert.equal(mismoTelefono("5492273421475", "5492273421476"), false);
  assert.equal(mismoTelefono("5492273421475", null), false);
  assert.equal(mismoTelefono("123", "123"), false);
  // Otro país con los mismos 10 números finales: no es el mismo.
  assert.equal(mismoTelefono("4412273421475", "542273421475"), false);
  assert.equal(mismoTelefono("02273421475", "5492273421475"), true);
});

test("ventana de 24 h: gratis solo si escribió hace menos de un día", () => {
  assert.equal(ventanaAbierta("2026-12-04T10:00:00Z", ahora), true);
  assert.equal(ventanaAbierta("2026-12-03T23:30:00Z", ahora), true);
  assert.equal(ventanaAbierta("2026-12-03T23:05:00Z", ahora), false); // dentro del margen de 10 min
  assert.equal(ventanaAbierta("2026-12-03T20:00:00Z", ahora), false);
  assert.equal(ventanaAbierta(null, ahora), false);
});

test("el saludo automático no se repite antes de 12 h", () => {
  assert.equal(tocaSaludo(null, ahora), true);
  assert.equal(tocaSaludo("2026-12-04T20:00:00Z", ahora), false);
  assert.equal(tocaSaludo("2026-12-04T10:00:00Z", ahora), true);
});

test("leer lo que manda Meta: textos, otros tipos y basura", () => {
  const cuerpo = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              contacts: [{ wa_id: "5492273000001", profile: { name: "Ana" } }],
              messages: [
                { id: "wamid.1", from: "5492273000001", timestamp: "1796425200", type: "text", text: { body: "hola" } },
                { id: "wamid.2", from: "5492273000001", timestamp: "1796425260", type: "audio", audio: {} },
                { from: "5492273000001", type: "text", text: { body: "sin id" } },
              ],
            },
          },
          { field: "messages", value: { statuses: [{ id: "wamid.x", status: "read" }] } },
        ],
      },
    ],
  };
  const mensajes = leerWebhook(cuerpo);
  assert.equal(mensajes.length, 2);
  assert.deepEqual(
    { ...mensajes[0], fecha: mensajes[0].fecha.toISOString() },
    { waId: "wamid.1", de: "5492273000001", nombre: "Ana", texto: "hola", fecha: "2026-12-04T23:00:00.000Z" },
  );
  assert.equal(mensajes[1].texto, null);
  assert.deepEqual(leerWebhook(null), []);
  assert.deepEqual(leerWebhook({ entry: "x" }), []);
});

test("el código del link de seguimiento sale del mensaje del pedido", () => {
  const texto = "🍔 *Pedido #2731*\n…\n📍 *Seguí tu pedido:* https://smashingbuu.com.ar/pedido/3F2504E0-4F89-41D3-9A0C-0305E82C3301";
  assert.equal(codigoDeSeguimiento(texto), "3f2504e0-4f89-41d3-9a0c-0305e82c3301");
  assert.equal(codigoDeSeguimiento("hola, ¿abren hoy?"), null);
  assert.equal(codigoDeSeguimiento(null), null);
});

test("avisos de estado: cuáles se mandan y con qué texto", () => {
  const pedido = { id: 2731, entrega: "delivery" as const, clienteNombre: "Ana Pérez" };
  assert.equal(avisoDeEstado({ ...pedido, estado: "en_preparacion" }, "Larrea 959")?.texto, "👨‍🍳 Ana, ya estamos preparando tu pedido *#2731*.");
  assert.equal(avisoDeEstado({ ...pedido, estado: "listo" }, "Larrea 959"), null); // delivery: se avisa al salir
  assert.equal(avisoDeEstado({ ...pedido, estado: "listo", entrega: "take-away" }, "Larrea 959")?.tipo, "estado:listo");
  assert.match(avisoDeEstado({ ...pedido, estado: "en_camino" }, "x")!.texto, /salió/);
  assert.equal(avisoDeEstado({ ...pedido, estado: "cancelado" }, "x")?.tipo, "estado:cancelado");
  assert.equal(avisoDeEstado({ ...pedido, estado: "nuevo" }, "x"), null);
  assert.equal(avisoDeEstado({ ...pedido, estado: "entregado" }, "x"), null);
});

test("textos de confirmación y saludo", () => {
  assert.match(textoConfirmacion(12, "Ana Pérez", "delivery"), /Gracias, Ana!.*\*#12\*/);
  assert.match(textoConfirmacion(12, "Ana", "delivery"), /en camino/);
  assert.match(textoConfirmacion(12, "Ana", "take-away"), /listo para retirar/);
  const abierto = textoSaludo("https://x.com", CONFIG_POR_DEFECTO, { dia: 5, minutos: 21 * 60 });
  assert.match(abierto, /https:\/\/x\.com/);
  assert.match(abierto, /Abierto hasta las 00 hs/);
  assert.match(textoSaludo("https://x.com", CONFIG_POR_DEFECTO, { dia: 5, minutos: 15 * 60 }), /Cerrado · abrimos a las 20 hs/);
  const cerrado = textoSaludo("https://x.com", { ...CONFIG_POR_DEFECTO, estado: "cerrado", mensajeCerrado: "Hoy descansamos" }, { dia: 5, minutos: 21 * 60 });
  assert.match(cerrado, /Hoy descansamos/);
});

test("firma de Meta y clave de la tarea", () => {
  const cuerpo = '{"entry":[]}';
  const firma = "sha256=" + createHmac("sha256", "secreto").update(cuerpo).digest("hex");
  assert.equal(firmaValida(cuerpo, firma, "secreto"), true);
  assert.equal(firmaValida(cuerpo + " ", firma, "secreto"), false);
  assert.equal(firmaValida(cuerpo, firma, "otro"), false);
  assert.equal(firmaValida(cuerpo, null, "secreto"), false);
  assert.equal(firmaValida(cuerpo, "sha256=abc", "secreto"), false);
  assert.equal(mismaClave("abc", "abc"), true);
  assert.equal(mismaClave("abc", "abd"), false);
  assert.equal(mismaClave(null, "abc"), false);
  assert.equal(mismaClave("abc", undefined), false);
});
