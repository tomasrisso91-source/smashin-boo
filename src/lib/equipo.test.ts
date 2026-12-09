// Pruebas de las reglas del equipo (/admin → Equipo). Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generarContrasena,
  limpiarEmail,
  limpiarNombre,
  motivoParaNoTocar,
  ordenarEquipo,
  problemaContrasena,
  problemaNombre,
  problemaNuevaPersona,
} from "@/lib/equipo";

const bien = { nombre: "Juan Pérez", email: "juan@ejemplo.com", rol: "cocina", contrasena: "burger2026" };

test("datos de una persona nueva", () => {
  assert.equal(problemaNuevaPersona(bien), null);
  assert.match(problemaNuevaPersona({ ...bien, nombre: " J " })!, /nombre/);
  assert.match(problemaNuevaPersona({ ...bien, email: "juan@ejemplo" })!, /email/);
  assert.match(problemaNuevaPersona({ ...bien, rol: "jefe" })!, /rol/);
  assert.match(problemaNuevaPersona({ ...bien, contrasena: "corta1" })!, /8 caracteres/);
});

test("la contraseña tiene que tener letras y números", () => {
  assert.equal(problemaContrasena("smash2026"), null);
  assert.match(problemaContrasena("solamenteletras")!, /letras y números/);
  assert.match(problemaContrasena("12345678")!, /letras y números/);
  assert.match(problemaContrasena("a1".repeat(40))!, /larga/);
});

test("nombre y email se limpian", () => {
  assert.equal(limpiarNombre("  Juan   Pérez "), "Juan Pérez");
  assert.equal(limpiarEmail(" Juan@Ejemplo.COM "), "juan@ejemplo.com");
});

const yo = { userId: "yo", rol: "admin" as const };
const otroAdmin = { userId: "otro", rol: "admin" as const };
const cocinero = { userId: "coci", rol: "cocina" as const };

test("no se puede tocar el acceso propio", () => {
  assert.match(motivoParaNoTocar(yo, [yo, otroAdmin], "yo", "quitar")!, /propio/);
  assert.match(motivoParaNoTocar(yo, [yo, otroAdmin], "yo", { rol: "cocina" })!, /propio/);
});

test("no se puede dejar el sistema sin admin", () => {
  // Visto por un admin que no está en la lista (caso raro, pero la regla igual vale).
  assert.match(motivoParaNoTocar(otroAdmin, [otroAdmin, cocinero], "yo", "quitar")!, /único admin/);
  assert.match(motivoParaNoTocar(otroAdmin, [otroAdmin, cocinero], "yo", { rol: "encargado" })!, /único admin/);
  // Con dos admins sí se puede.
  assert.equal(motivoParaNoTocar(otroAdmin, [yo, otroAdmin], "yo", "quitar"), null);
});

test("a los demás se les cambia el rol o se les quita el acceso", () => {
  assert.equal(motivoParaNoTocar(cocinero, [yo, cocinero], "yo", { rol: "encargado" }), null);
  assert.equal(motivoParaNoTocar(cocinero, [yo, cocinero], "yo", "quitar"), null);
  assert.match(motivoParaNoTocar(cocinero, [yo, cocinero], "yo", { rol: "cocina" })!, /Ya tiene/);
});

test("el equipo se ordena por rol y después por nombre", () => {
  const equipo = [
    { nombre: "Zoe", rol: "cocina" as const },
    { nombre: "Ana", rol: "cocina" as const },
    { nombre: "Tomás", rol: "admin" as const },
    { nombre: "Beto", rol: "encargado" as const },
  ];
  assert.deepEqual(
    ordenarEquipo(equipo).map((p) => p.nombre),
    ["Tomás", "Beto", "Ana", "Zoe"],
  );
});

test("la contraseña generada cumple las reglas", () => {
  assert.equal(generarContrasena(() => 0), "aaaa-aaaa-aaa2");
  assert.equal(generarContrasena(() => 0.9999), "z999-9999-9999");
  assert.match(generarContrasena(Math.random), /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  for (let i = 0; i < 50; i++) assert.equal(problemaContrasena(generarContrasena(Math.random)), null);
});

test("el nombre tiene que tener entre 2 y 40 letras", () => {
  assert.equal(problemaNombre("Administrador"), null);
  assert.match(problemaNombre("  A  ")!, /nombre/);
  assert.match(problemaNombre("x".repeat(41))!, /largo/);
});
