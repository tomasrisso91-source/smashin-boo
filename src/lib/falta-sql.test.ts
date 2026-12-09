// Pruebas de los avisos "falta correr el SQL". Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { faltaAlgoEnLaBase, MIGRACION, mensajeDeError, textoDelError, textoFaltaSql } from "@/lib/falta-sql";

const REGLAS = [[/alertas|latidos/, MIGRACION.alertas] as const, [/stock/, MIGRACION.stock] as const];
const COMUN = "No se pudieron cargar las alertas.";

test("reconoce los errores de 'no existe' de Postgres y de Supabase", () => {
  assert.ok(faltaAlgoEnLaBase('relation "public.alertas" does not exist'));
  assert.ok(faltaAlgoEnLaBase("Could not find the function public.registrar_compra in the schema cache"));
  assert.ok(faltaAlgoEnLaBase("PGRST205 Could not find the table"));
  assert.ok(faltaAlgoEnLaBase('column pedidos.es_prueba does not exist'));
  assert.ok(!faltaAlgoEnLaBase("permission denied for table alertas"));
  assert.ok(!faltaAlgoEnLaBase('new row violates check constraint "gastos_monto_check"'));
});

test("si falta una tabla, dice qué SQL correr", () => {
  const error = new Error('relation "public.latidos" does not exist');
  assert.equal(mensajeDeError(error, REGLAS, COMUN), textoFaltaSql(MIGRACION.alertas));
  assert.equal(
    textoFaltaSql(MIGRACION.alertas),
    "Falta correr el SQL de las alertas (supabase/migrations/0008_alertas.sql) en Supabase.",
  );
});

test("un permiso denegado que nombra la tabla NO culpa al SQL", () => {
  const error = new Error("permission denied for table alertas");
  assert.equal(mensajeDeError(error, REGLAS, COMUN), COMUN);
});

test("falta algo pero ninguna regla coincide: mensaje común", () => {
  assert.equal(mensajeDeError(new Error('relation "public.otra" does not exist'), REGLAS, COMUN), COMUN);
});

test("la primera regla que coincide gana", () => {
  const error = new Error('relation "public.alertas_stock" does not exist');
  assert.equal(mensajeDeError(error, REGLAS, COMUN), textoFaltaSql(MIGRACION.alertas));
});

test("lee errores de Supabase (objeto con code y message) y textos sueltos", () => {
  assert.equal(textoDelError({ code: "PGRST202", message: "Could not find the function" }), "PGRST202 Could not find the function");
  assert.equal(textoDelError("algo falló"), "algo falló");
  assert.equal(textoDelError(null), "");
  assert.equal(mensajeDeError({ code: "42P01", message: "x" }, [[/x/, MIGRACION.stock]], COMUN), textoFaltaSql(MIGRACION.stock));
});

test("columnas del stock que avisa: pide correr la 0030", async () => {
  const { mensajeErrorStock } = await import("@/lib/stock-datos");
  assert.match(mensajeErrorStock({ message: "column insumos.conteo_diario does not exist" }), /0030_stock_avisa\.sql/);
});
