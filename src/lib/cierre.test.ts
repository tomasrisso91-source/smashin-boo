// Pruebas del cierre del día. Se corren con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cambioElResumen,
  efectivoEsperado,
  esTablaCierresInexistente,
  estadoDiferencia,
  MONTO_MAXIMO_CIERRE,
  puedeEditarNoche,
  rendidosParaFormulario,
  resumirCierre,
  validarMontosCierre,
  type PedidoCierre,
} from "@/lib/cierre";

let ultimoId = 0;
function pedido(datos: Partial<PedidoCierre>): PedidoCierre {
  return {
    id: ++ultimoId,
    estado: "entregado",
    clienteNombre: "Cliente",
    entrega: "take-away",
    pago: "efectivo",
    pagado: true,
    envio: 0,
    total: 10000,
    repartidorId: null,
    ...datos,
  };
}

const NOCHE = [
  pedido({}), // retira y paga en efectivo: $ 10.000
  pedido({ pago: "transferencia", pagado: false }), // transferencia sin verificar
  pedido({ entrega: "delivery", repartidorId: "ana", envio: 1000, total: 11000 }), // Ana cobra en efectivo
  pedido({ entrega: "delivery", repartidorId: "ana", envio: 1000, total: 21000, pago: "mercadopago" }),
  pedido({ entrega: "delivery", repartidorId: "beto", envio: 1000, total: 6000 }), // Beto cobra en efectivo
  pedido({ entrega: "delivery", envio: 1000, total: 5000, estado: "en_camino" }), // sin repartidor y sin entregar
  pedido({ estado: "cancelado", total: 99999 }), // no cuenta
];
const REPARTIDORES = [
  { id: "beto", nombre: "Beto" },
  { id: "ana", nombre: "Ana" },
];

test("ventas por medio de pago, sin los cancelados", () => {
  const r = resumirCierre(NOCHE, REPARTIDORES, { enviosRepartidor: false });
  assert.equal(r.pedidos, 6);
  assert.equal(r.cancelados, 1);
  assert.equal(r.ventas, 63000);
  assert.deepEqual(
    r.porMedio.map((m) => [m.medio, m.total, m.sinMarcar.length]),
    [["efectivo", 32000, 0], ["transferencia", 10000, 1], ["mercadopago", 21000, 0]],
  );
  assert.equal(r.efectivoLocal, 10000);
  assert.deepEqual(r.sinTerminar.map((p) => p.estado), ["en_camino"]);
});

test("cada repartidor rinde el efectivo que cobró (por nombre; los sin asignar al final)", () => {
  const r = resumirCierre(NOCHE, REPARTIDORES, { enviosRepartidor: false });
  assert.deepEqual(
    r.repartidores.map((x) => [x.nombre, x.efectivo, x.envios, x.aRendir]),
    [["Ana", 11000, 2000, 11000], ["Beto", 6000, 1000, 6000], ["Sin repartidor asignado", 5000, 1000, 5000]],
  );
});

test("si se quedan con el envío, se descuenta de lo que rinden", () => {
  const r = resumirCierre(NOCHE, REPARTIDORES, { enviosRepartidor: true });
  assert.equal(r.repartidores[0].aRendir, 9000); // Ana: 11.000 − 2.000 de envíos
  assert.equal(r.repartidores[1].aRendir, 5000); // Beto: 6.000 − 1.000
});

test("efectivo esperado en la caja", () => {
  const r = resumirCierre(NOCHE, REPARTIDORES, { enviosRepartidor: false });
  // cambio 5.000 + local 10.000 + repartidores 22.000 − salidas 2.000
  assert.equal(efectivoEsperado(r, 5000, 2000), 35000);
  // con lo que de verdad rindieron (20.000): el faltante es del repartidor, no de la caja
  assert.equal(efectivoEsperado(r, 0, 0, 20000), 30000);
});

test("diferencia de caja", () => {
  assert.equal(estadoDiferencia(0), "justo");
  assert.equal(estadoDiferencia(-500), "falta");
  assert.equal(estadoDiferencia(200), "sobra");
});

test("una noche sin pedidos", () => {
  const r = resumirCierre([], [], { enviosRepartidor: false });
  assert.equal(r.ventas, 0);
  assert.equal(r.repartidores.length, 0);
});

test("si el repartidor cobró menos que sus envíos, tiene que rendir un negativo (la caja le paga)", () => {
  const noche = [pedido({ entrega: "delivery", repartidorId: "ana", envio: 1000, total: 9000, pago: "transferencia" })];
  const r = resumirCierre(noche, REPARTIDORES, { enviosRepartidor: true });
  assert.equal(r.repartidores[0].aRendir, -1000);
  // la caja tiene $ 1.000 menos porque se los dio a Ana
  assert.equal(efectivoEsperado(r, 5000, 0), 4000);
});

test("montos del cierre: tope de $ 100.000.000", () => {
  const bien = { fondo: 5000, salidas: 0, contado: MONTO_MAXIMO_CIERRE, rendidos: [{ nombre: "Ana", monto: -2000 }] };
  assert.equal(validarMontosCierre(bien), null);
  assert.match(validarMontosCierre({ ...bien, salidas: MONTO_MAXIMO_CIERRE + 1 }) ?? "", /salió de la caja/);
  assert.match(
    validarMontosCierre({ ...bien, rendidos: [{ nombre: "Beto", monto: 900_000_000 }] }) ?? "",
    /rindió Beto es demasiado grande/,
  );
});

test("cambioElResumen: detecta pedidos nuevos, cancelados o reasignados", () => {
  const antes = resumirCierre(NOCHE, REPARTIDORES, { enviosRepartidor: false });
  assert.equal(cambioElResumen(antes, resumirCierre([...NOCHE], REPARTIDORES, { enviosRepartidor: false })), false);
  // entró un pedido más
  assert.equal(cambioElResumen(antes, resumirCierre([...NOCHE, pedido({})], REPARTIDORES, { enviosRepartidor: false })), true);
  // el de Beto pasó a Ana: mismas ventas, otra rendición
  const reasignada = NOCHE.map((p) => (p.repartidorId === "beto" ? { ...p, repartidorId: "ana" } : p));
  assert.equal(cambioElResumen(antes, resumirCierre(reasignada, REPARTIDORES, { enviosRepartidor: false })), true);
});

test("rendidosParaFormulario: solo los distintos de lo que había que rendir, y nunca negativos", () => {
  assert.deepEqual(
    rendidosParaFormulario([
      { repartidorId: "ana", aRendir: 9000, rendido: 9000 }, // rindió justo: queda vacío
      { repartidorId: "beto", aRendir: 5000, rendido: 4500 }, // rindió de menos: se carga
      { repartidorId: null, aRendir: 3000, rendido: 0 },
      { repartidorId: "caro", aRendir: -2000, rendido: -1000 }, // negativo: no se carga como texto
    ]),
    { beto: "4500", "": "0" },
  );
});

test("puedeEditarNoche: el encargado solo esta noche o la anterior; el admin cualquiera", () => {
  assert.equal(puedeEditarNoche("2026-12-10", "2026-12-10", false), true);
  assert.equal(puedeEditarNoche("2026-12-09", "2026-12-10", false), true);
  assert.equal(puedeEditarNoche("2026-12-08", "2026-12-10", false), false);
  assert.equal(puedeEditarNoche("2026-11-30", "2026-12-01", false), true); // cambio de mes
  assert.equal(puedeEditarNoche("2026-01-01", "2026-12-10", true), true);
});

test("esTablaCierresInexistente: solo cuando falta la tabla, no ante cualquier error", () => {
  assert.equal(esTablaCierresInexistente({ code: "42P01", message: 'relation "public.cierres_dia" does not exist' }), true);
  assert.equal(
    esTablaCierresInexistente({ code: "PGRST205", message: "Could not find the table 'public.cierres_dia' in the schema cache" }),
    true,
  );
  assert.equal(esTablaCierresInexistente({ message: "Could not find the table 'public.cierres_dia' in the schema cache" }), true);
  assert.equal(esTablaCierresInexistente({ code: "42501", message: "permission denied for table cierres_dia" }), false);
  assert.equal(esTablaCierresInexistente({ message: "Failed to fetch" }), false);
});
