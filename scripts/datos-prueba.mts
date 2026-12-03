// =========================================================
// Datos de prueba: para probar el sistema "como si estuviera en producción".
//
// Se corre desde la terminal, en la carpeta del proyecto:
//
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts insumos    → insumos, preparaciones y recetas de ejemplo
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts pedidos    → pedidos de las últimas 60 noches (así las métricas pueden comparar con el mes anterior) (marcados como prueba)
//   npx -y tsx --env-file=.env scripts/datos-prueba.mts borrar     → borra TODOS los pedidos y repartidores de prueba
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
          extras: l.extras.map((e) => ({ nombre: e.nombre, precio: e.precio })),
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
// 3) Borrar todo lo de prueba
// =========================================================

async function borrarPrueba() {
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
else if (orden === "borrar") await borrarPrueba();
else {
  console.log("Uso: npx -y tsx --env-file=.env scripts/datos-prueba.mts [insumos | pedidos | borrar]");
  process.exit(1);
}
