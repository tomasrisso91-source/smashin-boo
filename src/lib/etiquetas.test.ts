import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularEtiquetas, type ProductoParaEtiqueta } from "./etiquetas";

const ahora = new Date("2026-12-04T23:00:00Z");
const carga = "2026-11-20T15:00:00Z"; // día en que se cargó todo el menú

const productos: ProductoParaEtiqueta[] = [
  { id: "gohan", categoriaId: "fase-1", creadoEn: carga },
  { id: "vegeta", categoriaId: "fase-1", creadoEn: carga },
  { id: "krillin", categoriaId: "fase-1", creadoEn: carga },
  { id: "broly", categoriaId: "fase-3", creadoEn: carga },
  { id: "coca", categoriaId: "bebidas", creadoEn: carga },
  { id: "papas", categoriaId: "papas", creadoEn: carga },
];

test("más pedidos: las 3 que más venden, sin papas ni bebidas", () => {
  const e = calcularEtiquetas(
    productos,
    [
      { productoId: "coca", unidades: 500 },
      { productoId: "papas", unidades: 400 },
      { productoId: "gohan", unidades: 90 },
      { productoId: "vegeta", unidades: 60 },
      { productoId: "krillin", unidades: 40 },
      { productoId: "broly", unidades: 20 },
    ],
    ahora,
  );
  assert.deepEqual(e, { gohan: "mas-pedido", vegeta: "mas-pedido", krillin: "mas-pedido" });
});

test("más pedidos: con pocas ventas no hay etiqueta", () => {
  assert.deepEqual(calcularEtiquetas(productos, [{ productoId: "gohan", unidades: 3 }], ahora), {});
});

test("nuevo: agregado después de la carga inicial y hace menos de 3 semanas", () => {
  const conNuevos: ProductoParaEtiqueta[] = [
    ...productos,
    { id: "combo", categoriaId: "combos", creadoEn: "2026-12-01T20:00:00Z" },
    { id: "viejo", categoriaId: "fase-2", creadoEn: "2026-11-22T20:00:00Z" },
  ];
  const e = calcularEtiquetas(conNuevos, [], ahora);
  assert.equal(e.combo, "nuevo");
  assert.equal(e.gohan, undefined); // cargado el primer día
  assert.equal(e.viejo, "nuevo"); // 12 días: todavía nuevo
  const masTarde = calcularEtiquetas(conNuevos, [], new Date("2026-12-20T23:00:00Z"));
  assert.equal(masTarde.viejo, undefined); // pasaron más de 21 días
  assert.equal(masTarde.combo, "nuevo");
});

test("un producto más pedido no lleva además 'Nuevo'", () => {
  const conNuevo: ProductoParaEtiqueta[] = [...productos, { id: "combo", categoriaId: "combos", creadoEn: "2026-12-01T20:00:00Z" }];
  const e = calcularEtiquetas(conNuevo, [{ productoId: "combo", unidades: 30 }], ahora);
  assert.equal(e.combo, "mas-pedido");
});
