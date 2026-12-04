// =========================================================
// Datos de prueba: para probar el sistema "como si estuviera en producción".
//
// Se corre desde la terminal, en la carpeta del proyecto:
//
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts insumos    → insumos, preparaciones y recetas de ejemplo
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts pedidos    → pedidos de las últimas 60 noches (así las métricas pueden comparar con el mes anterior) (marcados como prueba)
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts stock      → simula el stock de esas noches (compras, mermas y conteos)
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts gastos     → gastos de ejemplo de esos meses (alquiler, sueldos, luz…)
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts borrar     → borra TODO lo de prueba (pedidos, repartidores, stock, alertas y gastos)
//
// Usa la llave SECRETA (del archivo .env): solo se corre en tu computadora, nunca en la página.
// Los pedidos quedan con es_prueba = true y los repartidores con "(prueba)" en el nombre.
// Los precios de los insumos son DE EJEMPLO: reemplazalos por los reales en /admin → Insumos.
// =========================================================

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const llave = process.env.SUPABASE_SECRET_KEY;
if (!url || !llave) {
  console.error("Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el archivo .env");
  process.exit(1);
}
const db = createClient(url, llave, { auth: { persistSession: false } });

// ---------- Números al azar "repetibles" (misma semilla = mismos datos) ----------
let semilla = 20261202;
function azar(): number {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min: number, max: number) => min + azar() * (max - min);
const entero = (min: number, max: number) => Math.floor(entre(min, max + 1));
const chance = (p: number) => azar() < p;
function elegir<T>(opciones: [T, number][]): T {
  const total = opciones.reduce((s, [, peso]) => s + peso, 0);
  let r = azar() * total;
  for (const [valor, peso] of opciones) {
    r -= peso;
    if (r <= 0) return valor;
  }
  return opciones[opciones.length - 1][0];
}

function fallar(texto: string, error?: { message: string } | null): never {
  console.error(`✖ ${texto}${error ? `: ${error.message}` : ""}`);
  process.exit(1);
}

// =========================================================
// 1) Insumos, preparaciones y recetas de ejemplo
// =========================================================

type FilaCompra = [nombre: string, categoria: string, unidad: "g" | "ml" | "u", presentacion: string, cantidad: number, precio: number, merma?: number];

const COMPRAS: FilaCompra[] = [
  ["Carne picada especial (smash)", "carnes", "g", "Kg", 1000, 9500],
  ["Bacon en fetas", "carnes", "g", "Kg", 1000, 19000],
  ["Jamón cocido", "carnes", "g", "Kg", 1000, 12000],
  ["Pan de papa", "panes", "u", "Docena", 12, 6000],
  ["Pan artesano", "panes", "u", "Docena", 12, 4800],
  ["Pan de semillas", "panes", "u", "Docena", 12, 6000],
  ["Pan de queso", "panes", "u", "Docena", 12, 7200],
  ["Cheddar en fetas", "lacteos", "u", "Paquete x 96 fetas", 96, 28800],
  ["Queso tybo en fetas", "lacteos", "u", "Paquete x 40 fetas", 40, 9600],
  ["Queso roquefort", "lacteos", "g", "Kg", 1000, 21000],
  ["Cheddar líquido", "lacteos", "g", "Pote 3,6 kg", 3600, 26000],
  ["Lechuga", "verduras", "g", "Kg", 1000, 3000, 25],
  ["Tomate", "verduras", "g", "Kg", 1000, 2600, 10],
  ["Rúcula", "verduras", "g", "Kg", 1000, 7000, 20],
  ["Cebolla morada", "verduras", "g", "Kg", 1000, 1600, 10],
  ["Cebolla de verdeo", "verduras", "g", "Kg", 1000, 4000, 30],
  ["Papas congeladas extra crunch", "papas", "g", "Caja 10 kg", 10000, 42000],
  ["Aceite de girasol", "papas", "ml", "Bidón 5 l", 5000, 11500],
  ["Coca Cola 500cc", "bebidas", "u", "Pack x 12", 12, 15600],
  ["Sprite 500cc", "bebidas", "u", "Pack x 12", 12, 15000],
  ["Fanta 500cc", "bebidas", "u", "Pack x 12", 12, 15000],
  ["Agua mineral 500cc", "bebidas", "u", "Pack x 12", 12, 7200],
  ["Cerveza Brahma 473cc", "bebidas", "u", "Pack x 6", 6, 7800],
  ["Cerveza Heineken 473cc", "bebidas", "u", "Pack x 6", 6, 12600],
  ["Caja de hamburguesa", "packaging", "u", "Paquete x 100", 100, 26000],
  ["Papel antigrasa", "packaging", "u", "Paquete x 500", 500, 11000],
  ["Bolsa kraft", "packaging", "u", "Paquete x 100", 100, 16000],
  ["Sachet de aderezo", "packaging", "u", "Caja x 200", 200, 9000],
  ["Cucurucho de papas", "packaging", "u", "Paquete x 100", 100, 9500],
  ["Caja de papas", "packaging", "u", "Paquete x 100", 100, 18000],
];

// [nombre, unidad, rinde, receta: [insumo, cantidad][]]
const PREPARACIONES: [string, "g" | "u", number, [string, number][]][] = [
  ["Medallón smash 100 g", "u", 10, [["Carne picada especial (smash)", 1000]]],
  ["Porción de papas (guarnición)", "u", 1, [["Papas congeladas extra crunch", 180], ["Aceite de girasol", 15], ["Cucurucho de papas", 1]]],
  ["Porción de papas grande", "u", 1, [["Papas congeladas extra crunch", 300], ["Aceite de girasol", 25], ["Caja de papas", 1]]],
  ["Baño de cheddar", "u", 1, [["Cheddar líquido", 60]]],
  ["Baño de bacon", "u", 1, [["Bacon en fetas", 25]]],
  ["Cebolla caramelizada", "g", 450, [["Cebolla morada", 1000], ["Aceite de girasol", 30]]],
  ["Cebolla crispy", "g", 300, [["Cebolla morada", 1000], ["Aceite de girasol", 150]]],
  ["Empaque de hamburguesa", "u", 1, [["Caja de hamburguesa", 1], ["Papel antigrasa", 1], ["Sachet de aderezo", 2], ["Bolsa kraft", 1]]],
];

const MED = "Medallón smash 100 g";
const PAPAS = "Porción de papas (guarnición)";
const EMP = "Empaque de hamburguesa";
const CH = "Cheddar en fetas";

const RECETAS: Record<string, [string, number][]> = {
  gohan: [["Pan de papa", 1], [MED, 1], [CH, 2], [PAPAS, 1], [EMP, 1]],
  "gohan-f2": [["Pan de papa", 1], [MED, 2], [CH, 3], [PAPAS, 1], [EMP, 1]],
  "gohan-f3": [["Pan de papa", 1], [MED, 3], [CH, 5], [PAPAS, 1], [EMP, 1]],
  krillin: [["Pan artesano", 1], [MED, 1], ["Jamón cocido", 30], ["Queso tybo en fetas", 1], [PAPAS, 1], [EMP, 1]],
  "krillin-f2": [["Pan artesano", 1], [MED, 2], [CH, 1], ["Queso tybo en fetas", 1], ["Jamón cocido", 40], [PAPAS, 1], [EMP, 1]],
  "krillin-f3": [["Pan artesano", 1], [MED, 3], [CH, 2], [PAPAS, 1], [EMP, 1]],
  vegeta: [["Pan de papa", 1], [MED, 1], [CH, 2], ["Bacon en fetas", 30], [PAPAS, 1], [EMP, 1]],
  "vegeta-f2": [["Pan de papa", 1], [MED, 2], [CH, 3], [PAPAS, 2], [EMP, 1]],
  "vegeta-f3": [["Pan de papa", 1], [MED, 3], [CH, 4], ["Bacon en fetas", 40], [PAPAS, 1], [EMP, 1]],
  "goku-f2": [["Pan de papa", 1], [MED, 2], [CH, 3], ["Bacon en fetas", 40], ["Baño de cheddar", 1], ["Baño de bacon", 1], [PAPAS, 1], [EMP, 1]],
  "goku-dios": [["Pan de papa", 1], [MED, 3], [CH, 4], ["Bacon en fetas", 50], ["Baño de cheddar", 1], ["Baño de bacon", 1], [PAPAS, 1], [EMP, 1]],
  broly: [["Pan de semillas", 1], [MED, 1], [CH, 2], ["Bacon en fetas", 30], ["Lechuga", 20], ["Tomate", 30], [EMP, 1]],
  "broly-f2": [["Pan de semillas", 1], [MED, 1], [CH, 2], ["Cebolla crispy", 20], ["Bacon en fetas", 30], ["Lechuga", 20], ["Tomate", 30], [PAPAS, 1], [EMP, 1]],
  "broly-f3": [["Pan de semillas", 1], [MED, 2], [CH, 3], ["Cebolla crispy", 25], ["Bacon en fetas", 40], ["Lechuga", 20], ["Tomate", 30], [PAPAS, 1], [EMP, 1]],
  freezer: [["Pan de queso", 1], [MED, 1], [CH, 2], ["Queso roquefort", 30], ["Rúcula", 15], ["Cebolla caramelizada", 40], [PAPAS, 1], [EMP, 1]],
  "freezer-f2": [["Pan de queso", 1], [MED, 2], [CH, 3], ["Queso roquefort", 40], ["Rúcula", 15], ["Cebolla caramelizada", 50], [PAPAS, 1], [EMP, 1]],
  "papas-base": [["Porción de papas grande", 1]],
  "papas-sayajin": [["Porción de papas grande", 1], ["Baño de cheddar", 1]],
  "papas-super": [["Porción de papas grande", 1], ["Baño de cheddar", 1], ["Bacon en fetas", 40], ["Cebolla de verdeo", 10]],
  coca: [["Coca Cola 500cc", 1]],
  sprite: [["Sprite 500cc", 1]],
  fanta: [["Fanta 500cc", 1]],
  agua: [["Agua mineral 500cc", 1]],
  brahma: [["Cerveza Brahma 473cc", 1]],
  heineken: [["Cerveza Heineken 473cc", 1]],
};

/** Receta de los extras, por nombre (en mayúsculas o minúsculas). */
const RECETAS_EXTRAS: Record<string, [string, number][]> = {
  bacon: [["Bacon en fetas", 30]],
  cheddar: [[CH, 2]],
  "medallón extra": [[MED, 1]],
  "medallon extra": [[MED, 1]],
};

async function cargarInsumos() {
  const existentes = await db.from("insumos").select("id", { count: "exact", head: true });
  if (existentes.error) fallar("No se pudo leer la tabla insumos (¿corriste 0006_insumos_recetas.sql?)", existentes.error);
  if ((existentes.count ?? 0) > 0) fallar("Ya hay insumos cargados: no se cargan los de ejemplo para no pisar nada.");

  const compras = await db
    .from("insumos")
    .insert(
      COMPRAS.map(([nombre, categoria, unidad, presentacion, cantidad, precio, merma]) => ({
        nombre, tipo: "compra", categoria, unidad, presentacion, cantidad_compra: cantidad, costo_compra: precio, merma: merma ?? 0,
      })),
    )
    .select("id, nombre");
  if (compras.error) fallar("No se pudieron cargar los insumos", compras.error);

  const preps = await db
    .from("insumos")
    .insert(PREPARACIONES.map(([nombre, unidad, rinde]) => ({ nombre, tipo: "preparacion", categoria: "otros", unidad, rendimiento: rinde })))
    .select("id, nombre");
  if (preps.error) fallar("No se pudieron cargar las preparaciones", preps.error);

  const id = new Map([...compras.data, ...preps.data].map((i) => [i.nombre as string, i.id as number]));
  const buscar = (nombre: string) => id.get(nombre) ?? fallar(`Insumo desconocido en una receta: ${nombre}`);

  const filas: Record<string, unknown>[] = [];
  for (const [nombre, , , receta] of PREPARACIONES) {
    for (const [insumo, cantidad] of receta) filas.push({ preparacion_id: buscar(nombre), insumo_id: buscar(insumo), cantidad });
  }
  const productos = await db.from("productos").select("id");
  const idsProductos = new Set((productos.data ?? []).map((p) => p.id as string));
  let conReceta = 0;
  for (const [producto, receta] of Object.entries(RECETAS)) {
    if (!idsProductos.has(producto)) continue; // si el producto no existe, se saltea
    conReceta++;
    for (const [insumo, cantidad] of receta) filas.push({ producto_id: producto, insumo_id: buscar(insumo), cantidad });
  }
  const extras = await db.from("extras").select("id, nombre");
  for (const extra of extras.data ?? []) {
    const receta = RECETAS_EXTRAS[(extra.nombre as string).trim().toLowerCase()];
    for (const [insumo, cantidad] of receta ?? []) filas.push({ extra_id: extra.id, insumo_id: buscar(insumo), cantidad });
  }
  const recetas = await db.from("receta_items").insert(filas);
  if (recetas.error) fallar("No se pudieron cargar las recetas", recetas.error);

  console.log(`✔ ${compras.data.length} insumos, ${preps.data.length} preparaciones y recetas de ${conReceta} productos.`);
  console.log("  Los precios son DE EJEMPLO: cambialos por los reales en /admin → 🥩 Insumos.");
}

// =========================================================
// 2) Pedidos de prueba de las últimas noches
// =========================================================

const NOMBRES = ["Juan", "Sofía", "Mateo", "Valentina", "Santiago", "Martina", "Benjamín", "Lucía", "Tomás", "Catalina", "Joaquín", "Emma", "Lautaro", "Mía", "Facundo", "Julieta", "Nicolás", "Camila", "Agustín", "Florencia", "Ignacio", "Milagros", "Franco", "Abril", "Gonzalo", "Micaela", "Ezequiel", "Rocío", "Matías", "Agustina"];
const APELLIDOS = ["González", "Rodríguez", "Gómez", "Fernández", "López", "Díaz", "Martínez", "Pérez", "García", "Sánchez", "Romero", "Sosa", "Álvarez", "Torres", "Ruiz", "Ramírez", "Flores", "Acosta", "Benítez", "Medina", "Herrera", "Suárez", "Aguirre", "Giménez"];
const CALLES = ["Mitre", "Sarmiento", "Belgrano", "San Martín", "Rivadavia", "Moreno", "Larrea", "Azcuénaga", "Lavalle", "Italia", "España", "25 de Mayo", "9 de Julio", "Alem", "Pellegrini"];

const PESO_HAMBURGUESAS: [string, number][] = [
  ["gohan", 14], ["krillin", 6], ["vegeta", 12], ["broly", 7], ["freezer", 5],
  ["gohan-f2", 11], ["krillin-f2", 3], ["vegeta-f2", 6], ["goku-f2", 13], ["broly-f2", 5], ["freezer-f2", 4],
  ["gohan-f3", 5], ["krillin-f3", 1.5], ["vegeta-f3", 3], ["goku-dios", 6], ["broly-f3", 2],
];
const PESO_PAPAS: [string, number][] = [["papas-base", 5], ["papas-sayajin", 3], ["papas-super", 2]];
const PESO_BEBIDAS: [string, number][] = [["coca", 40], ["sprite", 12], ["fanta", 10], ["agua", 10], ["brahma", 15], ["heineken", 13]];
/** Pedidos promedio por noche según el día (0 = domingo). */
const PEDIDOS_POR_DIA = [20, 6, 7, 9, 13, 26, 32];
const MOTIVOS: [string, number][] = [
  ["El cliente canceló", 40], ["No se pudo entregar", 20], ["No hay stock", 15], ["Pedido duplicado o de prueba", 15], ["Otro motivo", 10],
];
/** Minutos desde las 20:00 en que entran los pedidos (pico de 21 a 22:30). */
const FRANJAS: [number, number][] = [[0, 8], [30, 14], [60, 20], [90, 20], [120, 15], [150, 10], [180, 7], [210, 6]];

/** Hora argentina (UTC-3) → instante. */
function instante(fecha: string, minutosDesdeMedianoche: number): number {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a, m - 1, d, 3, 0) + minutosDesdeMedianoche * 60_000; // 00:00 en Argentina = 03:00 UTC
}
function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
const hoyArgentina = () => new Date(Date.now() - 3 * 3_600_000 - 6 * 3_600_000).toISOString().slice(0, 10); // jornada actual

async function cargarPedidos(noches: number) {
  const prueba = await db.from("pedidos").select("id", { count: "exact", head: true }).eq("es_prueba", true);
  if (prueba.error) fallar("No se pudo leer pedidos (¿corriste 0006_insumos_recetas.sql?)", prueba.error);
  if ((prueba.count ?? 0) > 0) fallar(`Ya hay ${prueba.count} pedidos de prueba. Borralos primero con: ... datos-prueba.mts borrar`);

  const productos = await db.from("productos").select("id, nombre, precio, categoria_id");
  const extras = await db.from("extras").select("id, nombre, precio, categorias").eq("disponible", true);
  if (productos.error || extras.error) fallar("No se pudo leer el menú", productos.error ?? extras.error);
  const producto = new Map(productos.data.map((p) => [p.id as string, p]));

  // Repartidores de prueba: inactivos (no pueden entrar) y con una clave que nunca coincide con un PIN.
  const claveImposible = () => "zz" + Array.from({ length: 11 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[entero(0, 35)]).join("");
  const repartidores = await db
    .from("repartidores")
    .insert(["Lucas (prueba)", "Mati (prueba)", "Fede (prueba)"].map((nombre) => ({ nombre, activo: false, pin_hash: claveImposible() })))
    .select("id");
  if (repartidores.error) fallar("No se pudieron crear los repartidores de prueba", repartidores.error);
  const idsRepartidores: [string, number][] = repartidores.data.map((r, i) => [r.id as string, [5, 3, 2][i]]);

  // Clientes: algunos piden seguido y muchos de vez en cuando.
  const clientes = Array.from({ length: 600 }, (_, i) => ({
    nombre: `${NOMBRES[entero(0, NOMBRES.length - 1)]} ${APELLIDOS[entero(0, APELLIDOS.length - 1)]}`,
    telefono: `22739${String(10000 + i * 37).padStart(5, "0")}`,
    direccion: `${CALLES[entero(0, CALLES.length - 1)]} ${entero(100, 1500)}`,
    peso: 1 / Math.pow(i + 1, 0.4),
  }));

  const hoy = hoyArgentina();
  type Pedido = { fila: Record<string, unknown>; items: Record<string, unknown>[]; eventos: [string, number][] };
  const pedidos: Pedido[] = [];

  for (let n = noches; n >= 1; n--) {
    const fecha = sumarDias(hoy, -n);
    const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    const cantidad = Math.max(1, Math.round(PEDIDOS_POR_DIA[dia] * entre(0.8, 1.2) * (1 + (noches - n) * 0.005)));
    const carga = cantidad / 20; // noches cargadas = cocina más lenta

    for (let k = 0; k < cantidad; k++) {
      const cliente = elegir(clientes.map((c) => [c, c.peso] as [typeof c, number]));
      const delivery = chance(0.72);
      const franja = elegir(FRANJAS.map(([desde, peso]) => [desde, peso] as [number, number]));
      const minutoPedido = Math.min(1439, 20 * 60 + franja + entero(0, 29));
      const programado = minutoPedido < 22 * 60 + 30 && chance(0.08); // programar para más tarde esa noche
      const creado = instante(fecha, minutoPedido) + entero(0, 59_999);

      // ----- productos -----
      const lineas = new Map<string, { productoId: string; cantidad: number; extras: { id: number; nombre: string; precio: number }[]; comentario: string | null }>();
      const sumar = (productoId: string, conExtras: { id: number; nombre: string; precio: number }[] = [], comentario: string | null = null) => {
        if (!producto.has(productoId)) return;
        const clave = `${productoId}|${conExtras.map((e) => e.id).join(",")}|${comentario ?? ""}`;
        const linea = lineas.get(clave) ?? { productoId, cantidad: 0, extras: conExtras, comentario };
        linea.cantidad += 1;
        lineas.set(clave, linea);
      };
      const hamburguesas = elegir([[1, 40], [2, 35], [3, 15], [4, 10]] as [number, number][]);
      for (let h = 0; h < hamburguesas; h++) {
        const id = elegir(PESO_HAMBURGUESAS);
        const categoria = producto.get(id)?.categoria_id as string | undefined;
        const posibles = (extras.data ?? []).filter((e) => (e.categorias as string[]).includes(categoria ?? ""));
        const conExtras = posibles.length > 0 && chance(0.22) ? [posibles[entero(0, posibles.length - 1)]] : [];
        sumar(
          id,
          conExtras.map((e) => ({ id: e.id as number, nombre: e.nombre as string, precio: e.precio as number })),
          chance(0.08) ? elegir([["Sin cebolla", 3], ["Sin tomate", 2], ["Bien cocida", 1]] as [string, number][]) : null,
        );
      }
      if (chance(0.3)) sumar(elegir(PESO_PAPAS));
      if (chance(0.45)) for (let b = 0; b < entero(1, hamburguesas); b++) sumar(elegir(PESO_BEBIDAS));

      const items = [...lineas.values()].map((l) => {
        const base = producto.get(l.productoId)!;
        return {
          producto_id: l.productoId,
          nombre: base.nombre,
          precio_unitario: (base.precio as number) + l.extras.reduce((s, e) => s + e.precio, 0),
          cantidad: l.cantidad,
          comentario: l.comentario,
          extras: l.extras.map((e) => ({ id: e.id, nombre: e.nombre, precio: e.precio })),
        };
      });
      const subtotal = items.reduce((s, i) => s + i.precio_unitario * i.cantidad, 0);
      const pago = chance(0.55) ? "efectivo" : "transferencia";

      // ----- recorrido de estados, con tiempos realistas -----
      const eventos: [string, number][] = [];
      let horarioProgramado: number | null = null;
      let entra = creado;
      if (programado) {
        horarioProgramado = Math.min(1425, minutoPedido + elegir([[45, 1], [60, 2], [90, 2], [120, 1]] as [number, number][]));
        horarioProgramado -= horarioProgramado % 15;
        entra = instante(fecha, horarioProgramado) - entero(25, 35) * 60_000; // la cocina lo arranca a tiempo
      }
      eventos.push(["nuevo", creado]);
      const cancelado = chance(0.04);
      let t = Math.max(entra, creado) + entre(1, 3 + carga * 2) * 60_000;
      let estado = "entregado";
      let motivo: string | null = null;
      if (cancelado) {
        estado = "cancelado";
        motivo = elegir(MOTIVOS);
        if (chance(0.4)) eventos.push(["en_preparacion", t]);
        eventos.push(["cancelado", t + entre(2, 15) * 60_000]);
      } else {
        eventos.push(["en_preparacion", t]);
        t += entre(9, 14 + carga * 4) * 60_000;
        eventos.push(["listo", t]);
        if (delivery) {
          t += entre(2, 6 + carga * 3) * 60_000;
          eventos.push(["en_camino", t]);
          t += entre(7, 18) * 60_000;
        } else {
          t += entre(4, 20) * 60_000;
        }
        eventos.push(["entregado", t]);
      }

      pedidos.push({
        fila: {
          creado_en: new Date(creado).toISOString(),
          actualizado_en: new Date(eventos[eventos.length - 1][1]).toISOString(),
          estado,
          cliente_nombre: cliente.nombre,
          cliente_telefono: cliente.telefono,
          entrega: delivery ? "delivery" : "take-away",
          direccion: delivery ? cliente.direccion : null,
          referencia: null,
          cuando: programado ? "programado" : "ya",
          horario_programado: horarioProgramado,
          pago,
          paga_con: pago === "efectivo" && chance(0.6) ? Math.ceil((subtotal + 1) / 5000) * 5000 : null,
          pagado: estado === "entregado",
          aclaraciones: null,
          subtotal,
          envio: 0,
          total: subtotal,
          repartidor_id: delivery && estado === "entregado" ? elegir(idsRepartidores) : null,
          motivo_cancelacion: motivo,
          es_prueba: true,
        },
        items,
        eventos,
      });
    }
  }

  // ----- guardar en tandas -----
  let guardados = 0;
  for (let i = 0; i < pedidos.length; i += 100) {
    const tanda = pedidos.slice(i, i + 100);
    const res = await db.from("pedidos").insert(tanda.map((p) => p.fila)).select("id, creado_en");
    if (res.error) fallar("No se pudieron guardar los pedidos", res.error);
    const idPorHora = new Map(res.data.map((r) => [Date.parse(r.creado_en as string), r.id as number]));
    const ids: number[] = [];
    const items: Record<string, unknown>[] = [];
    const eventos: Record<string, unknown>[] = [];
    for (const p of tanda) {
      const id = idPorHora.get(Date.parse(p.fila.creado_en as string)) ?? fallar("No se encontró un pedido recién guardado");
      ids.push(id);
      for (const item of p.items) items.push({ ...item, pedido_id: id });
      for (const [estado, cuando] of p.eventos) eventos.push({ pedido_id: id, estado, creado_en: new Date(cuando).toISOString() });
    }
    // La base anota sola un evento al crear cada pedido: se reemplaza por el recorrido completo.
    const borrar = await db.from("pedido_eventos").delete().in("pedido_id", ids);
    const resItems = await db.from("pedido_items").insert(items);
    const resEventos = await db.from("pedido_eventos").insert(eventos);
    if (borrar.error || resItems.error || resEventos.error) fallar("No se pudieron guardar los detalles", borrar.error ?? resItems.error ?? resEventos.error);
    guardados += tanda.length;
    process.stdout.write(`\r  ${guardados} de ${pedidos.length} pedidos…`);
  }
  console.log(`\n✔ ${pedidos.length} pedidos de prueba en ${noches} noches (del ${sumarDias(hoy, -noches)} al ${sumarDias(hoy, -1)}) y 3 repartidores de prueba.`);
}

// =========================================================
// 3) Stock de prueba: simula el stock de esas noches con los pedidos de prueba
// =========================================================
// Conteo inicial el primer día, compras martes y viernes, algunas mermas y un
// conteo cada lunes (con pequeñas diferencias, como en la vida real).
// Para mostrar el agotado automático, el pan de queso no se repone la última semana.

/** Proveedores de ejemplo, por categoría. */
const PROVEEDOR_DE: Record<string, string> = {
  carnes: "Frigorífico Areco (prueba)",
  panes: "Panadería La Espiga (prueba)",
  lacteos: "Lácteos del Sur (prueba)",
  verduras: "Verdulería Don Pepe (prueba)",
  papas: "Mayorista Central (prueba)",
  salsas: "Mayorista Central (prueba)",
  otros: "Mayorista Central (prueba)",
  bebidas: "Bebidas Norte (prueba)",
  packaging: "Envases Pampa (prueba)",
};
const PERECEDEROS = new Set(["carnes", "verduras", "lacteos", "panes", "papas", "salsas"]);
const SIN_REPONER_AL_FINAL = "Pan de queso";

type InsumoBase = {
  id: number;
  nombre: string;
  tipo: string;
  categoria: string;
  unidad: string;
  cantidad_compra: number | null;
  costo_compra: number | null;
  merma: number;
  rendimiento: number | null;
  stock: number;
};
type Mov = {
  t: number;
  insumo_id: number;
  tipo: string;
  cantidad: number;
  pedido_id?: number;
  compra?: string;
  conteo?: string;
  motivo?: string;
  total?: number;
};

async function cargarStock() {
  const previos = await db.from("movimientos_stock").select("id", { count: "exact", head: true });
  if (previos.error) fallar("No se pudo leer el stock (¿corriste 0007_stock.sql?)", previos.error);
  if ((previos.count ?? 0) > 0) fallar(`Ya hay ${previos.count} movimientos de stock. Borrá lo de prueba primero con: ... datos-prueba.mts borrar`);

  const [insumosRes, recetasRes, extrasRes] = await Promise.all([
    db.from("insumos").select("id, nombre, tipo, categoria, unidad, cantidad_compra, costo_compra, merma, rendimiento, stock"),
    db.from("receta_items").select("producto_id, extra_id, preparacion_id, insumo_id, cantidad"),
    db.from("extras").select("id, nombre"),
  ]);
  if (insumosRes.error || recetasRes.error || extrasRes.error) {
    fallar("No se pudieron leer insumos y recetas", insumosRes.error ?? recetasRes.error ?? extrasRes.error);
  }
  const aNum = (v: unknown) => (v === null ? null : Number(v));
  const insumos: InsumoBase[] = (insumosRes.data as InsumoBase[]).map((i) => ({
    ...i,
    cantidad_compra: aNum(i.cantidad_compra),
    costo_compra: aNum(i.costo_compra),
    merma: Number(i.merma),
    rendimiento: aNum(i.rendimiento),
    stock: Number(i.stock),
  }));
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const compra = insumos.filter((i) => i.tipo === "compra");
  if (compra.length === 0) fallar("No hay insumos. Cargalos primero con: ... datos-prueba.mts insumos");

  // ----- recetas "abiertas" en insumos de compra (igual que la vista receta_explotada) -----
  type FilaReceta = { producto_id: string | null; extra_id: number | null; preparacion_id: number | null; insumo_id: number; cantidad: number };
  const recetas = recetasRes.data as FilaReceta[];
  const abierta = new Map<string, Map<number, number>>(); // "p:gohan" o "e:3" → insumo → cantidad
  const sumarA = (clave: string, insumo: number, cantidad: number) => {
    const m = abierta.get(clave) ?? new Map<number, number>();
    m.set(insumo, (m.get(insumo) ?? 0) + cantidad);
    abierta.set(clave, m);
  };
  for (const r of recetas) {
    if (r.preparacion_id !== null) continue;
    const clave = r.producto_id ? `p:${r.producto_id}` : `e:${r.extra_id}`;
    const insumo = porId.get(r.insumo_id)!;
    if (insumo.tipo === "compra") {
      sumarA(clave, insumo.id, Number(r.cantidad) / (1 - insumo.merma / 100));
      continue;
    }
    for (const sub of recetas.filter((s) => s.preparacion_id === insumo.id)) {
      const c = porId.get(sub.insumo_id)!;
      sumarA(clave, c.id, ((Number(r.cantidad) / insumo.rendimiento!) * Number(sub.cantidad)) / (1 - c.merma / 100));
    }
  }
  const extraPorNombre = new Map((extrasRes.data as { id: number; nombre: string }[]).map((e) => [e.nombre.toLowerCase(), e.id]));

  // ----- pedidos de prueba con sus horarios -----
  type PedidoStock = {
    id: number;
    pedido_items: { producto_id: string | null; cantidad: number; extras: { id?: number; nombre: string }[] }[];
    pedido_eventos: { estado: string; creado_en: string }[];
  };
  const pedidos: PedidoStock[] = [];
  for (let inicio = 0; ; inicio += 500) {
    const res = await db
      .from("pedidos")
      .select("id, pedido_items(producto_id, cantidad, extras), pedido_eventos(estado, creado_en)")
      .eq("es_prueba", true)
      .order("id")
      .range(inicio, inicio + 499);
    if (res.error) fallar("No se pudieron leer los pedidos de prueba", res.error);
    pedidos.push(...(res.data as unknown as PedidoStock[]));
    if (res.data.length < 500) break;
  }
  if (pedidos.length === 0) fallar("No hay pedidos de prueba. Cargalos primero con: ... datos-prueba.mts pedidos");

  const movs: Mov[] = [];
  const consumoTotal = new Map<number, number>();
  let primero = Infinity;
  for (const p of pedidos) {
    const prep = p.pedido_eventos.find((e) => e.estado === "en_preparacion");
    if (!prep) continue; // cancelado antes de prepararse: no usó nada
    const consumo = new Map<number, number>();
    for (const item of p.pedido_items) {
      const claves = [`p:${item.producto_id}`, ...item.extras.map((e) => `e:${e.id ?? extraPorNombre.get(e.nombre.toLowerCase())}`)];
      for (const clave of claves) {
        for (const [insumo, c] of abierta.get(clave) ?? []) consumo.set(insumo, (consumo.get(insumo) ?? 0) + c * item.cantidad);
      }
    }
    const t = Date.parse(prep.creado_en);
    primero = Math.min(primero, t);
    const cancelado = p.pedido_eventos.find((e) => e.estado === "cancelado");
    for (const [insumo, c] of consumo) {
      const cantidad = Math.round(c * 1000) / 1000;
      movs.push({ t, insumo_id: insumo, tipo: "venta", cantidad: -cantidad, pedido_id: p.id });
      if (cancelado) movs.push({ t: Date.parse(cancelado.creado_en), insumo_id: insumo, tipo: "devolucion", cantidad, pedido_id: p.id });
      else consumoTotal.set(insumo, (consumoTotal.get(insumo) ?? 0) + cantidad);
    }
  }

  const fecha0 = new Date(primero - 9 * 3_600_000).toISOString().slice(0, 10); // jornada del primer pedido
  const hoy = hoyArgentina();
  const noches = Math.max(1, Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${fecha0}T12:00:00Z`)) / 86_400_000));
  const porDia = (id: number) => (consumoTotal.get(id) ?? 0) / noches;
  const redondear = (i: InsumoBase, c: number) => (i.unidad === "u" ? Math.round(c) : Math.round(c / 10) * 10);

  // ----- calendario: conteo inicial, compras (martes y viernes), mermas y conteos (lunes) -----
  type Evento = { t: number; tipo: "inicial" | "compra" | "merma" | "conteo"; diasHastaProxima?: number; ultimaSemana?: boolean };
  const eventos: Evento[] = [{ t: instante(fecha0, 15 * 60), tipo: "inicial" }];
  for (let d = 0; d <= noches; d++) {
    const fecha = sumarDias(fecha0, d);
    const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    const ultimaSemana = noches - d <= 7;
    if (dia === 2 || dia === 5) eventos.push({ t: instante(fecha, 15 * 60 + 30), tipo: "compra", diasHastaProxima: dia === 2 ? 3 : 4, ultimaSemana });
    if (dia === 1 && d > 3) eventos.push({ t: instante(fecha, 16 * 60), tipo: "conteo" });
    for (let k = 0; k < 2; k++) if (chance(0.35)) eventos.push({ t: instante(fecha, entero(17 * 60, 19 * 60)), tipo: "merma" });
  }
  const ahora = Date.now();

  // ----- simulación en orden -----
  const stock = new Map<number, number>(compra.map((i) => [i.id, 0]));
  const compras: { clave: string; proveedor: string; fecha: string; t: number; total: number }[] = [];
  const conteos: { clave: string; t: number; nota: string }[] = [];
  type Paso = { t: number; mov?: Mov; ev?: Evento };
  const pasos: Paso[] = [
    ...movs.map((m) => ({ t: m.t, mov: m })),
    ...eventos.filter((e) => e.t < ahora).map((e) => ({ t: e.t, ev: e })),
  ].sort((a, b) => a.t - b.t);
  const salida: Mov[] = [];
  const MERMAS: [string, string, number, number][] = [
    ["carnes", "Se quemó", 100, 300],
    ["verduras", "Venció", 200, 700],
    ["panes", "Venció", 2, 6],
    ["papas", "Se cayó", 300, 900],
    ["lacteos", "Venció", 2, 8],
  ];

  for (const paso of pasos) {
    if (paso.mov) {
      stock.set(paso.mov.insumo_id, (stock.get(paso.mov.insumo_id) ?? 0) + paso.mov.cantidad);
      salida.push(paso.mov);
      continue;
    }
    const ev = paso.ev!;
    if (ev.tipo === "inicial" || ev.tipo === "conteo") {
      const clave = `conteo-${ev.t}`;
      conteos.push({ clave, t: ev.t, nota: ev.tipo === "inicial" ? "Conteo inicial (prueba)" : "Conteo del lunes (prueba)" });
      for (const i of compra) {
        const teorico = stock.get(i.id) ?? 0;
        let contado: number;
        if (ev.tipo === "inicial") contado = redondear(i, porDia(i.id) * entre(3, 6) + (i.cantidad_compra ?? 0));
        else if (PERECEDEROS.has(i.categoria)) contado = Math.max(0, redondear(i, Math.max(0, teorico) * (1 - entre(0, 0.035))));
        else contado = Math.max(0, Math.round(teorico) - (chance(0.3) ? entero(1, 2) : 0));
        const cantidad = ev.tipo === "inicial" ? contado - i.stock : contado - teorico;
        stock.set(i.id, contado);
        salida.push({ t: ev.t, insumo_id: i.id, tipo: ev.tipo, cantidad: Math.round(cantidad * 1000) / 1000, conteo: clave });
      }
    } else if (ev.tipo === "compra") {
      const porProveedor = new Map<string, Mov[]>();
      for (const i of compra) {
        if (!i.cantidad_compra || porDia(i.id) <= 0) continue;
        if (ev.ultimaSemana && i.nombre === SIN_REPONER_AL_FINAL) continue;
        const falta = porDia(i.id) * (ev.diasHastaProxima! + 2) - Math.max(0, stock.get(i.id) ?? 0);
        if (falta <= 0) continue;
        const paquetes = Math.ceil(falta / i.cantidad_compra);
        const proveedor = PROVEEDOR_DE[i.categoria] ?? PROVEEDOR_DE.otros;
        const lista = porProveedor.get(proveedor) ?? [];
        lista.push({ t: ev.t, insumo_id: i.id, tipo: "compra", cantidad: paquetes * i.cantidad_compra, total: paquetes * (i.costo_compra ?? 0) });
        porProveedor.set(proveedor, lista);
      }
      let k = 0;
      for (const [proveedor, lista] of porProveedor) {
        const t = ev.t + k++ * 60_000; // un minuto entre proveedor y proveedor
        const clave = `compra-${t}`;
        compras.push({ clave, proveedor, fecha: new Date(t - 3 * 3_600_000).toISOString().slice(0, 10), t, total: lista.reduce((s, m) => s + (m.total ?? 0), 0) });
        for (const m of lista) {
          stock.set(m.insumo_id, (stock.get(m.insumo_id) ?? 0) + m.cantidad);
          salida.push({ ...m, t, compra: clave });
        }
      }
    } else {
      const [categoria, motivo, min, max] = MERMAS[entero(0, MERMAS.length - 1)];
      const opciones = compra.filter((i) => i.categoria === categoria && (stock.get(i.id) ?? 0) > max);
      if (opciones.length === 0) continue;
      const i = opciones[entero(0, opciones.length - 1)];
      const cantidad = i.unidad === "u" ? entero(min, max) : Math.round(entre(min, max) / 10) * 10;
      stock.set(i.id, (stock.get(i.id) ?? 0) - cantidad);
      salida.push({ t: ev.t, insumo_id: i.id, tipo: "merma", cantidad: -cantidad, motivo: `${motivo} (prueba)` });
    }
  }

  // ----- guardar: primero conteos y compras, después los movimientos en orden -----
  const idConteo = new Map<string, number>();
  for (const c of conteos) {
    const res = await db.from("conteos").insert({ nota: c.nota, es_prueba: true, creado_en: new Date(c.t).toISOString() }).select("id").single();
    if (res.error) fallar("No se pudo guardar un conteo", res.error);
    idConteo.set(c.clave, res.data.id as number);
  }
  const idCompra = new Map<string, number>();
  for (let i = 0; i < compras.length; i += 100) {
    const tanda = compras.slice(i, i + 100);
    const res = await db
      .from("compras")
      .insert(tanda.map((c) => ({ proveedor: c.proveedor, fecha: c.fecha, total: c.total, es_prueba: true, creado_en: new Date(c.t).toISOString() })))
      .select("id, creado_en");
    if (res.error) fallar("No se pudieron guardar las compras", res.error);
    const porHora = new Map(res.data.map((r) => [Date.parse(r.creado_en as string), r.id as number]));
    for (const c of tanda) idCompra.set(c.clave, porHora.get(c.t) ?? fallar("No se encontró una compra recién guardada"));
  }

  let guardados = 0;
  for (let i = 0; i < salida.length; i += 500) {
    const tanda = salida.slice(i, i + 500).map((m) => ({
      insumo_id: m.insumo_id,
      tipo: m.tipo,
      cantidad: m.cantidad,
      costo_unitario: m.tipo === "compra" && m.total !== undefined ? m.total / m.cantidad : null,
      pedido_id: m.pedido_id ?? null,
      compra_id: m.compra ? idCompra.get(m.compra) : null,
      conteo_id: m.conteo ? idConteo.get(m.conteo) : null,
      motivo: m.motivo ?? null,
      es_prueba: true,
      creado_en: new Date(m.t).toISOString(),
      creado_por: null,
    }));
    const res = await db.from("movimientos_stock").insert(tanda);
    if (res.error) fallar("No se pudieron guardar los movimientos", res.error);
    guardados += tanda.length;
    process.stdout.write(`\r  ${guardados} de ${salida.length} movimientos…`);
  }

  // ----- mínimos (4 días de consumo) y proveedores de ejemplo -----
  for (const i of compra) {
    const d = porDia(i.id);
    const minimo = d > 0 ? (i.unidad === "u" ? Math.ceil(d * 4) : Math.ceil((d * 4) / 100) * 100) : null;
    const res = await db.from("insumos").update({ stock_minimo: minimo, proveedor: PROVEEDOR_DE[i.categoria] ?? PROVEEDOR_DE.otros }).eq("id", i.id);
    if (res.error) fallar("No se pudieron guardar los mínimos", res.error);
  }

  // ----- control: lo simulado tiene que coincidir con lo que calculó la base -----
  const final = await db.from("insumos").select("id, stock").eq("tipo", "compra");
  const distintos = (final.data ?? []).filter((f) => Math.abs(Number(f.stock) - (stock.get(f.id as number) ?? 0)) > 0.01).length;
  const cuantos = (tipo: string) => salida.filter((m) => m.tipo === tipo).length;
  console.log(
    `\n✔ Stock de prueba: ${conteos.length} conteos, ${compras.length} compras, ${cuantos("merma")} mermas y ${cuantos("venta")} descuentos por pedidos.`,
  );
  console.log(distintos === 0 ? "  El stock que calculó la base coincide con la simulación." : `  ⚠ ${distintos} insumos no coinciden con la simulación.`);
  console.log(`  "${SIN_REPONER_AL_FINAL}" no se repuso la última semana: los productos que lo llevan quedan agotados solos.`);

  // Los movimientos de prueba no generan alertas solos: se revisa el estado final (si ya está 0008_alertas.sql).
  const alertas = await db.rpc("revisar_alertas");
  if (!alertas.error) console.log("  Alertas revisadas: mirá /admin → 🔔 Alertas.");
}

// =========================================================
// 4) Gastos de prueba: los de cada mes que tiene pedidos de prueba
// =========================================================

/** Gastos típicos de un mes (montos de ejemplo, diciembre 2026). */
const GASTOS_DEL_MES: { dia: number; categoria: string; tipo: "fijo" | "variable"; descripcion: string; monto: number; variacion?: number }[] = [
  { dia: 1, categoria: "alquiler", tipo: "fijo", descripcion: "Alquiler del local", monto: 650000 },
  { dia: 5, categoria: "sueldos", tipo: "fijo", descripcion: "Sueldos de cocina (2 personas)", monto: 2800000 },
  { dia: 5, categoria: "sueldos", tipo: "fijo", descripcion: "Sueldo de atención y caja", monto: 1100000 },
  { dia: 8, categoria: "impuestos", tipo: "fijo", descripcion: "Monotributo", monto: 95000 },
  { dia: 10, categoria: "servicios", tipo: "fijo", descripcion: "Luz", monto: 210000, variacion: 0.15 },
  { dia: 12, categoria: "servicios", tipo: "fijo", descripcion: "Gas", monto: 85000, variacion: 0.2 },
  { dia: 15, categoria: "servicios", tipo: "fijo", descripcion: "Internet", monto: 32000 },
  { dia: 15, categoria: "sistemas", tipo: "fijo", descripcion: "Dominio y hosting", monto: 25000 },
  { dia: 20, categoria: "publicidad", tipo: "variable", descripcion: "Publicidad en Instagram", monto: 120000, variacion: 0.3 },
  { dia: 28, categoria: "repartidores", tipo: "variable", descripcion: "Pago a repartidores por viaje", monto: 1450000, variacion: 0.1 },
  { dia: 28, categoria: "comisiones", tipo: "variable", descripcion: "Comisiones de cobros", monto: 180000, variacion: 0.15 },
  { dia: 18, categoria: "limpieza", tipo: "variable", descripcion: "Artículos de limpieza", monto: 70000, variacion: 0.2 },
];

async function cargarGastos() {
  const previos = await db.from("gastos").select("id", { count: "exact", head: true }).eq("es_prueba", true);
  if (previos.error || previos.count === null) fallar("No se pudieron leer los gastos (¿corriste 0010_gastos.sql?)", previos.error);
  if (previos.count > 0) fallar(`Ya hay ${previos.count} gastos de prueba. Borralos primero con: ... datos-prueba.mts borrar`);

  // Meses con pedidos de prueba (según la jornada: antes de las 6 a. m. cuenta para la noche anterior).
  const meses = new Set<string>();
  for (let inicio = 0; ; inicio += 1000) {
    const r = await db.from("pedidos").select("creado_en").eq("es_prueba", true).order("id").range(inicio, inicio + 999);
    if (r.error) fallar("No se pudieron leer los pedidos de prueba", r.error);
    for (const p of r.data) meses.add(new Date(new Date(p.creado_en).getTime() - 9 * 3600 * 1000).toISOString().slice(0, 7));
    if (r.data.length < 1000) break;
  }
  if (meses.size === 0) fallar("No hay pedidos de prueba: cargalos primero con: ... datos-prueba.mts pedidos");

  // El mes en curso solo lleva los fijos (los variables se pagan a fin de mes).
  const mesEnCurso = new Date(Date.now() - 9 * 3600 * 1000).toISOString().slice(0, 7);
  const filas = [];
  for (const mes of [...meses].sort()) {
    for (const g of GASTOS_DEL_MES) {
      if (mes === mesEnCurso && g.tipo === "variable") continue;
      const variacion = g.variacion ? 1 + (azar() * 2 - 1) * g.variacion : 1;
      filas.push({
        fecha: `${mes}-${String(g.dia).padStart(2, "0")}`,
        categoria: g.categoria,
        tipo: g.tipo,
        descripcion: g.descripcion,
        monto: Math.round((g.monto * variacion) / 1000) * 1000,
        es_prueba: true,
      });
    }
    // Un arreglo de vez en cuando
    if (mes !== mesEnCurso && azar() < 0.6) {
      filas.push({ fecha: `${mes}-14`, categoria: "mantenimiento", tipo: "variable", descripcion: "Arreglo de la plancha", monto: 95000, es_prueba: true });
    }
  }
  const r = await db.from("gastos").insert(filas);
  if (r.error) fallar("No se pudieron cargar los gastos", r.error);
  console.log(`✔ ${filas.length} gastos de prueba en ${meses.size} meses (${[...meses].sort().join(", ")}). Mirá /admin → 💵 Gastos.`);
}

// =========================================================
// 5) Borrar todo lo de prueba
// =========================================================

async function borrarPrueba() {
  // Stock de prueba (si ya se corrió 0007_stock.sql): movimientos, compras y conteos.
  const movimientos = await db.from("movimientos_stock").delete({ count: "exact" }).eq("es_prueba", true);
  if (!movimientos.error) {
    await db.from("compras").delete().eq("es_prueba", true);
    await db.from("conteos").delete().eq("es_prueba", true);
    // Cada insumo vuelve a como estaba: si no le quedan movimientos reales, queda "sin contar".
    const insumos = await db.from("insumos").select("id, proveedor").eq("tipo", "compra");
    for (const i of insumos.data ?? []) {
      const ultimo = await db
        .from("movimientos_stock")
        .select("stock_despues")
        .eq("insumo_id", i.id)
        .not("stock_despues", "is", null)
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      const cambios: Record<string, unknown> = ultimo.data ? { stock: ultimo.data.stock_despues } : { stock: 0, controla_stock: false };
      if (String(i.proveedor ?? "").endsWith("(prueba)")) Object.assign(cambios, { proveedor: null, stock_minimo: null });
      await db.from("insumos").update(cambios).eq("id", i.id);
    }
    const recalculo = await db.rpc("recalcular_agotados", { p_insumo_id: null });
    if (recalculo.error) {
      await db.from("productos").update({ agotado_por_stock: false }).eq("agotado_por_stock", true);
      await db.from("extras").update({ agotado_por_stock: false }).eq("agotado_por_stock", true);
    }
    console.log(`✔ Borrados ${movimientos.count ?? 0} movimientos de stock de prueba (y sus compras y conteos).`);
  }
  // Alertas (si ya se corrió 0008_alertas.sql): se borran todas y se vuelven a calcular
  // con el stock real. Se corre antes de abrir al público, cuando todavía no hay alertas reales.
  const alertas = await db.from("alertas").delete({ count: "exact" }).gte("id", 0);
  if (!alertas.error) {
    await db.rpc("revisar_alertas");
    console.log(`✔ Borradas ${alertas.count ?? 0} alertas (y revisadas de nuevo con el stock real).`);
  }
  // Gastos de prueba (si ya se corrió 0010_gastos.sql).
  const gastos = await db.from("gastos").delete({ count: "exact" }).eq("es_prueba", true);
  if (!gastos.error) console.log(`✔ Borrados ${gastos.count ?? 0} gastos de prueba.`);
  const pedidos = await db.from("pedidos").delete({ count: "exact" }).eq("es_prueba", true);
  if (pedidos.error) fallar("No se pudieron borrar los pedidos de prueba", pedidos.error);
  const repartidores = await db.from("repartidores").delete({ count: "exact" }).like("nombre", "% (prueba)").eq("activo", false);
  if (repartidores.error) fallar("No se pudieron borrar los repartidores de prueba", repartidores.error);
  console.log(`✔ Borrados ${pedidos.count ?? 0} pedidos y ${repartidores.count ?? 0} repartidores de prueba.`);
  console.log("  Los insumos y recetas NO se borran (son la base para cargar los reales).");
}

// ---------- ¿Qué se pidió? ----------
const orden = process.argv[2];
if (orden === "insumos") await cargarInsumos();
else if (orden === "pedidos") await cargarPedidos(Number(process.argv[3] ?? 60));
else if (orden === "stock") await cargarStock();
else if (orden === "gastos") await cargarGastos();
else if (orden === "borrar") await borrarPrueba();
else {
  console.log("Uso: npx -y tsx --env-file=.env scripts/datos-prueba.mts [insumos | pedidos | stock | gastos | borrar]");
  process.exit(1);
}
