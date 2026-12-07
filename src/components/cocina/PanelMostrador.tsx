"use client";

import { Banknote, Motorbike, CreditCard, Footprints, Landmark, Minus, Phone, Plus, Store, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import {
  agregarProducto,
  aItemsBase,
  alternarExtra,
  cambiarCantidad,
  extrasDe,
  precioLinea,
  subtotalMostrador,
  type ExtraMostrador,
  type LineaMostrador,
  type ProductoMostrador,
} from "@/lib/mostrador";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Pedido de mostrador o teléfono, cargado desde la cocina.
//   1. Tocar los productos (botones grandes por categoría).
//   2. En cada hamburguesa, tocar los extras o los "Sin …".
//   3. Nombre (opcional), retira o delivery, pago y "Cargar pedido".
// Entra directo "En preparación" y descuenta el stock. Los precios los pone la base
// (crear_pedido_mostrador, 0014_seguimiento_mostrador_practica.sql).

type Origen = "mostrador" | "telefono";
type Entrega = "take-away" | "delivery";
type Pago = "efectivo" | "transferencia" | "mercadopago";

interface Categoria {
  id: string;
  nombre: string;
}

const FALTA_SQL = "Falta correr 0014_seguimiento_mostrador_practica.sql en Supabase para cargar pedidos desde acá.";

export function PanelMostrador({ onCreado, onCerrar }: { onCreado: (numero: number) => void; onCerrar: () => void }) {
  const [productos, setProductos] = useState<ProductoMostrador[]>([]);
  const [extras, setExtras] = useState<ExtraMostrador[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [costoEnvio, setCostoEnvio] = useState(0);
  const [cargando, setCargando] = useState(true);

  const [lineas, setLineas] = useState<LineaMostrador[]>([]);
  const proximaClave = useRef(1);
  const [origen, setOrigen] = useState<Origen>("mostrador");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [entrega, setEntrega] = useState<Entrega>("take-away");
  const [direccion, setDireccion] = useState("");
  const [pago, setPago] = useState<Pago>("efectivo");
  const [pagado, setPagado] = useState(false);
  const [aclaraciones, setAclaraciones] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Menú a la venta (los agotados no aparecen).
  useEffect(() => {
    let activo = true;
    async function cargar() {
      const supabase = supabaseNavegador();
      // "*": funciona antes y después de los SQL de stock y modificadores.
      const [p, e, c, config] = await Promise.all([
        supabase.from("productos").select("*").order("orden"),
        supabase.from("extras").select("*").order("orden"),
        supabase.from("categorias").select("id, nombre, orden").order("orden"),
        supabase.from("configuracion").select("costo_envio").eq("id", 1).maybeSingle(),
      ]);
      if (!activo) return;
      setCargando(false);
      if (p.error || c.error) {
        setError("No se pudo cargar el menú. Revisá la conexión.");
        return;
      }
      type FilaP = { id: string; nombre: string; precio: number; categoria_id: string; disponible: boolean; agotado_por_stock?: boolean };
      type FilaE = { id: number; nombre: string; precio: number; categorias: string[]; disponible: boolean; agotado_por_stock?: boolean; tipo?: string };
      setProductos(
        (p.data as FilaP[])
          .filter((f) => f.disponible && !f.agotado_por_stock)
          .map((f) => ({ id: f.id, nombre: f.nombre, precio: f.precio, categoriaId: f.categoria_id })),
      );
      setExtras(
        ((e.data ?? []) as FilaE[])
          .filter((f) => f.disponible && !f.agotado_por_stock)
          .map((f) => ({
            id: f.id,
            nombre: f.nombre,
            precio: f.precio,
            categorias: f.categorias,
            tipo: f.tipo === "quitar" ? "quitar" : "agregar",
          })),
      );
      setCategorias(c.data as Categoria[]);
      setCostoEnvio((config.data as { costo_envio: number } | null)?.costo_envio ?? 0);
    }
    void cargar();
    return () => {
      activo = false;
    };
  }, []);

  function tocarProducto(producto: ProductoMostrador) {
    const tieneExtras = extrasDe(producto, extras).length > 0;
    setLineas((actuales) => agregarProducto(actuales, producto, tieneExtras, proximaClave.current++));
  }

  async function cargarPedido() {
    if (lineas.length === 0) return setError("Tocá al menos un producto.");
    if (entrega === "delivery" && direccion.trim().length < 3) return setError("Para delivery falta la dirección.");
    const tel = telefono.replace(/\D/g, "");
    if (tel && (tel.length < 8 || tel.length > 13)) return setError("El teléfono tiene que tener entre 8 y 13 números (o dejalo vacío).");
    setEnviando(true);
    setError(null);
    const { data, error } = await supabaseNavegador().rpc("crear_pedido_mostrador", {
      p_datos: { origen, nombre: nombre.trim(), telefono: tel, entrega, direccion: direccion.trim(), pago, pagado, aclaraciones: aclaraciones.trim() },
      p_items: aItemsBase(lineas),
    });
    setEnviando(false);
    if (error) {
      // La base explica qué pasó (ej.: "Gohan está agotado"); si falta el SQL, se avisa.
      setError(
        /crear_pedido_mostrador|Could not find|PGRST202/.test(error.message)
          ? FALTA_SQL
          : `No se pudo cargar: ${error.message}`,
      );
      return;
    }
    onCreado(data as number);
  }

  const subtotal = subtotalMostrador(lineas, productos, extras);
  const envio = entrega === "delivery" ? costoEnvio : 0;
  const nombreProducto = new Map(productos.map((p) => [p.id, p]));

  return (
    <section className="panel mx-4 mt-4 border-ki/40 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-titulos font-bold">
          <Plus size={20} className="text-ki" /> Nuevo pedido
        </h2>
        <div className="flex gap-1" role="group" aria-label="Origen">
          {(["mostrador", "telefono"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOrigen(o)}
              aria-pressed={origen === o}
              className={`boton boton-chico rounded-full ${origen === o ? "boton-principal" : "boton-borde"}`}
            >
              {o === "mostrador" ? <Store size={16} /> : <Phone size={16} />}
              {o === "mostrador" ? "Mostrador" : "Teléfono"}
            </button>
          ))}
        </div>
        <button type="button" onClick={onCerrar} className="boton boton-fantasma boton-icono ml-auto" aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>

      {cargando && <p className="mt-3 text-texto-suave">Cargando menú…</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
        {/* 1. Productos */}
        <div className="flex flex-col gap-3">
          {categorias.map((categoria) => {
            const deLaCategoria = productos.filter((p) => p.categoriaId === categoria.id);
            if (deLaCategoria.length === 0) return null;
            return (
              <div key={categoria.id}>
                <h3 className="mb-1.5 text-sm font-semibold text-texto-suave">{categoria.nombre}</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {deLaCategoria.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => tocarProducto(p)}
                      className="flex min-h-16 flex-col items-start justify-center rounded-lg border border-ki/30 bg-fondo px-3 py-2 text-left hover:bg-ki/10 active:bg-ki/20"
                    >
                      <span className="font-semibold">{p.nombre}</span>
                      <span className="text-sm text-texto-suave">{formatearPrecio(p.precio)}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* 2. El pedido + datos */}
        <div className="flex flex-col gap-3 rounded-lg bg-fondo p-3">
          {lineas.length === 0 ? (
            <p className="text-sm text-texto-suave">Tocá los productos para armar el pedido.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {lineas.map((linea) => {
                const producto = nombreProducto.get(linea.productoId);
                if (!producto) return null;
                const opciones = extrasDe(producto, extras);
                return (
                  <li key={linea.clave} className="border-b border-tinta/10 pb-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setLineas((l) => cambiarCantidad(l, linea.clave, linea.cantidad - 1))}
                        className="boton boton-borde boton-icono"
                        aria-label={`Uno menos de ${producto.nombre}`}
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-6 text-center font-bold">{linea.cantidad}</span>
                      <button
                        type="button"
                        onClick={() => setLineas((l) => cambiarCantidad(l, linea.clave, linea.cantidad + 1))}
                        className="boton boton-borde boton-icono"
                        aria-label={`Uno más de ${producto.nombre}`}
                      >
                        <Plus size={16} />
                      </button>
                      <span className="flex-1 font-semibold">{producto.nombre}</span>
                      <span className="text-sm">{formatearPrecio(precioLinea(linea, productos, extras) * linea.cantidad)}</span>
                    </div>
                    {opciones.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {opciones.map((extra) => {
                          const elegido = linea.extraIds.includes(extra.id);
                          return (
                            <button
                              key={extra.id}
                              type="button"
                              onClick={() => setLineas((l) => alternarExtra(l, linea.clave, extra.id))}
                              aria-pressed={elegido}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                elegido
                                  ? extra.tipo === "quitar"
                                    ? "bg-rosa text-white"
                                    : "bg-ki text-oscuro"
                                  : "border border-tinta/20"
                              }`}
                            >
                              {extra.tipo === "quitar" ? <Minus size={13} strokeWidth={3} /> : <Plus size={13} strokeWidth={3} />}
                              {extra.nombre}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre (opcional)"
              maxLength={60}
              className="rounded-lg border border-tinta/15 bg-fondo-2 px-3 py-2"
            />
            <input
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Teléfono (opcional)"
              inputMode="tel"
              maxLength={20}
              className="rounded-lg border border-tinta/15 bg-fondo-2 px-3 py-2"
            />
          </div>

          <Opciones
            valor={entrega}
            alElegir={setEntrega}
            opciones={[
              ["take-away", "Retira", Footprints],
              ["delivery", "Delivery", Motorbike],
            ]}
          />
          {entrega === "delivery" && (
            <input
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Dirección"
              maxLength={100}
              className="rounded-lg border border-tinta/15 bg-fondo-2 px-3 py-2"
            />
          )}

          <Opciones
            valor={pago}
            alElegir={setPago}
            opciones={[
              ["efectivo", "Efectivo", Banknote],
              ["transferencia", "Transf.", Landmark],
              ["mercadopago", "MP", CreditCard],
            ]}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pagado} onChange={(e) => setPagado(e.target.checked)} className="size-5" />
            Ya pagó
          </label>

          <input
            value={aclaraciones}
            onChange={(e) => setAclaraciones(e.target.value)}
            placeholder="Aclaraciones (opcional)"
            maxLength={200}
            className="rounded-lg border border-tinta/15 bg-fondo-2 px-3 py-2"
          />

          {error && (
            <p role="alert" className="rounded-lg border border-rosa/60 bg-rosa/10 px-3 py-2 text-sm text-rosa">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void cargarPedido()}
            disabled={enviando || lineas.length === 0}
            className="boton boton-principal min-h-12 font-titulos text-base"
          >
            {enviando ? "Cargando…" : `Cargar pedido · ${formatearPrecio(subtotal + envio)}`}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Botones de opción (uno solo elegido), grandes para la tablet. */
function Opciones<T extends string>({
  valor,
  alElegir,
  opciones,
}: {
  valor: T;
  alElegir: (valor: T) => void;
  opciones: [T, string, LucideIcon][];
}) {
  return (
    <div className="flex gap-1.5">
      {opciones.map(([id, texto, Icono]) => (
        <button
          key={id}
          type="button"
          onClick={() => alElegir(id)}
          aria-pressed={valor === id}
          className={`boton flex-1 px-2 ${valor === id ? "boton-principal" : "boton-borde"}`}
        >
          <Icono size={16} /> {texto}
        </button>
      ))}
    </div>
  );
}
