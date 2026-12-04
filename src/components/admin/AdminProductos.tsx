"use client";

import { useCallback, useEffect, useState } from "react";
import { formatearPrecio } from "@/lib/formato";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso } from "./campos";
import { EditorProducto, type ProductoAdmin } from "./EditorProducto";

// Lista de productos por categoría: marcar agotado con un toque, editar, crear y borrar.

export interface CategoriaAdmin {
  id: string;
  nombre: string;
}

/** esAdmin = false (encargado): edita precios, textos y agotados, pero no crea ni borra productos. */
export function AdminProductos({ esAdmin = true }: { esAdmin?: boolean }) {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [editando, setEditando] = useState<ProductoAdmin | "nuevo" | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const supabase = supabaseNavegador();
    const [cats, prods] = await Promise.all([
      supabase.from("categorias").select("id, nombre").order("orden"),
      supabase
        .from("productos")
        .select("*") // incluye agotado_por_stock si ya se corrió el SQL del stock
        .order("orden"),
    ]);
    if (cats.error || prods.error) {
      setAviso({ tipo: "error", texto: "No se pudieron cargar los productos." });
      return;
    }
    setCategorias(cats.data as CategoriaAdmin[]);
    setProductos(prods.data as ProductoAdmin[]);
  }, []);

  useEffect(() => {
    // La primera carga arranca acá; los datos llegan después (no se cambia el estado en el momento).
    const espera = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(espera);
  }, [cargar]);

  async function cambiarDisponible(producto: ProductoAdmin) {
    setProductos((lista) => lista.map((p) => (p.id === producto.id ? { ...p, disponible: !p.disponible } : p)));
    const { error } = await supabaseNavegador()
      .from("productos")
      .update({ disponible: !producto.disponible })
      .eq("id", producto.id);
    if (error) {
      setAviso({ tipo: "error", texto: "No se pudo guardar. Revisá la conexión." });
      void cargar();
    }
  }

  function alTerminar(texto: string | null) {
    setEditando(null);
    if (texto) setAviso({ tipo: "ok", texto });
    void cargar();
  }

  if (editando) {
    return (
      <EditorProducto
        producto={editando === "nuevo" ? null : editando}
        categorias={categorias}
        idsExistentes={productos.map((p) => p.id)}
        onTerminar={alTerminar}
        esAdmin={esAdmin}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-texto-suave">
          Tocá <strong className="text-texto">Agotado</strong> para pausar un producto. Los cambios se ven en la tienda en 1
          o 2 minutos.
        </p>
        {esAdmin && (
        <button
          type="button"
          onClick={() => setEditando("nuevo")}
          className="ml-auto rounded-lg bg-ki px-4 py-2 font-titulos text-sm font-bold text-fondo"
        >
          + Nuevo producto
        </button>
        )}
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {categorias.map((categoria) => {
        const deLaCategoria = productos.filter((p) => p.categoria_id === categoria.id);
        return (
          <section key={categoria.id} className="rounded-xl bg-fondo-2/60 p-3">
            <h2 className="mb-2 font-titulos font-bold">{categoria.nombre}</h2>
            {deLaCategoria.length === 0 && <p className="text-sm text-texto-suave">Sin productos.</p>}
            <ul className="divide-y divide-ki/10">
              {deLaCategoria.map((producto) => (
                <li key={producto.id} className="flex flex-wrap items-center gap-3 py-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel, no hace falta optimizarla */}
                  <img src={producto.imagen} alt="" className="size-12 rounded-lg object-cover" />
                  <div className="min-w-40 flex-1">
                    <p className={`font-semibold ${producto.disponible ? "" : "text-texto-suave line-through"}`}>
                      {producto.nombre}
                    </p>
                    <p className="text-sm text-texto-suave">{formatearPrecio(producto.precio)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cambiarDisponible(producto)}
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${
                      producto.disponible ? "bg-green-500/20 text-green-300" : "bg-rosa/20 text-rosa"
                    }`}
                    title="Tocar para cambiar"
                  >
                    {producto.disponible ? "✔ A la venta" : "✕ Agotado"}
                  </button>
                  {producto.agotado_por_stock && (
                    <span
                      className="rounded-full bg-ki/15 px-3 py-1 text-sm font-semibold text-ki"
                      title="A algún insumo de su receta no le alcanza el stock. Vuelve solo cuando cargás una compra o un conteo."
                    >
                      📦 Sin stock
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditando(producto)}
                    className="rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10"
                  >
                    ✎ Editar
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
