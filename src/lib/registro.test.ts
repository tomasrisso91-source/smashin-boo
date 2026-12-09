// Pruebas del registro de cambios (cómo se muestra en castellano). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOMBRE_TABLA, detalleCambio, nombreCampo, textoValor, tituloCambio, verboCambio } from "@/lib/registro";

const espacios = (t: string) => t.replace(/\s/g, " "); // formatearPrecio usa un espacio especial

test("un cambio de precio y de agotado", () => {
  const c = { tabla: "productos", registro: "gohan", etiqueta: "Gohan", accion: "cambiar" as const,
    cambios: { precio: [12000, 13000] as [unknown, unknown], disponible: [true, false] as [unknown, unknown] } };
  assert.equal(tituloCambio(c), "Producto «Gohan»");
  assert.equal(verboCambio(c), "cambió");
  assert.deepEqual(detalleCambio(c).map((l) => `${l.campo}: ${espacios(l.texto)}`), [
    "Precio: $ 12.000 → $ 13.000",
    "A la venta: sí → no",
  ]);
});

test("la cancelación de un pedido se lee como 'canceló'", () => {
  const c = { tabla: "pedidos", registro: "2731", etiqueta: "Ana", accion: "cambiar" as const,
    cambios: { estado: ["en_preparacion", "cancelado"] as [unknown, unknown] } };
  assert.equal(tituloCambio(c), "Pedido #2731 (Ana)");
  assert.equal(verboCambio(c), "canceló");
  assert.equal(detalleCambio(c)[0].texto, "En preparación → Cancelado");
});

test("valores: horas, vacíos y campos sin nombre conocido", () => {
  assert.equal(textoValor("apertura", 1200), "20:00");
  assert.equal(textoValor("proveedor", null), "(vacío)");
  assert.equal(nombreCampo("algo_nuevo"), "Algo nuevo");
  assert.equal(tituloCambio({ tabla: "configuracion", registro: "1", etiqueta: null }), "Datos del local");
});

test("al crear se muestran los datos (sin ids internos)", () => {
  const c = { accion: "crear" as const,
    cambios: { id: [null, 5] as [unknown, unknown], descripcion: [null, "Alquiler"] as [unknown, unknown], monto: [null, 500000] as [unknown, unknown] } };
  assert.deepEqual(detalleCambio(c).map((l) => `${l.campo}: ${espacios(l.texto)}`), ["Descripción: Alquiler", "Monto: $ 500.000"]);
});

test("ajustes de WhatsApp: título y campos en castellano", () => {
  assert.equal(tituloCambio({ tabla: "whatsapp_ajustes", registro: "1", etiqueta: null }), "Ajustes de WhatsApp");
  assert.equal(tituloCambio({ tabla: "puntos_config", registro: "1", etiqueta: null }), "Programa de puntos");
  assert.deepEqual(detalleCambio({ accion: "cambiar", cambios: { avisos_pedidos: [true, false] } }), [
    { campo: "Avisar a los clientes", texto: "sí → no" },
  ]);
});

test("los cambios en lo que trae un combo se ven como \"Combo\"", () => {
  assert.equal(NOMBRE_TABLA.combo_items, "Combo");
  assert.equal(NOMBRE_TABLA.categorias, "Categoría");
});

test("el horario por día se muestra resumido, no como [object Object]", () => {
  const dia = (abre: boolean) => ({ abre, apertura: 1200, cierre: 1440 });
  const semana = [dia(true), dia(false), dia(true), dia(true), dia(true), dia(true), dia(true)];
  assert.equal(textoValor("horario_semanal", semana), "Lunes: cerrado · Martes a domingo: 20 a 00 hs");
  assert.equal(textoValor("horario_semanal", null), "(vacío)");
});
