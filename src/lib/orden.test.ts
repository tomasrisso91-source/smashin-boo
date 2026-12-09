// Pruebas de reordenar con flechas. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { moverUnLugar } from "@/lib/orden";

const LISTA = [
  { id: "fase-1", orden: 10 },
  { id: "fase-2", orden: 20 },
  { id: "papas", orden: 30 },
];

test("subir un lugar intercambia con el de arriba y devuelve solo lo que cambió", () => {
  assert.deepEqual(moverUnLugar(LISTA, "papas", -1), [
    { id: "papas", orden: 20 },
    { id: "fase-2", orden: 30 },
  ]);
});

test("bajar un lugar intercambia con el de abajo", () => {
  assert.deepEqual(moverUnLugar(LISTA, "fase-1", 1), [
    { id: "fase-2", orden: 10 },
    { id: "fase-1", orden: 20 },
  ]);
});

test("el primero no sube y el último no baja", () => {
  assert.deepEqual(moverUnLugar(LISTA, "fase-1", -1), []);
  assert.deepEqual(moverUnLugar(LISTA, "papas", 1), []);
  assert.deepEqual(moverUnLugar(LISTA, "no-existe", 1), []);
});

test("con números repetidos o salteados, renumera todo de 10 en 10", () => {
  const desordenada = [
    { id: "a", orden: 1 },
    { id: "b", orden: 1 },
    { id: "c", orden: 7 },
  ];
  assert.deepEqual(moverUnLugar(desordenada, "c", -1), [
    { id: "a", orden: 10 },
    { id: "c", orden: 20 },
    { id: "b", orden: 30 },
  ]);
});
