"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, CircleCheck, CircleSlash, PackageX, Pencil, Plus } from "lucide-react";
import { formatearPrecio } from "@/lib/formato";
import { moverUnLugar } from "@/lib/orden";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { AdminCategorias } from "./AdminCategorias";
import { Aviso } from "./campos";
import { EditorProducto, type ProductoAdmin } from "./EditorProducto";
import { guardarOrden } from "./guardar-orden";

// Lista de productos por categoría: marcar agotado con un toque, ordenar con flechas, editar, crear y borrar.
// Arriba, el admin también maneja las categorías (AdminCategorias).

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
  const [moviendo, setMoviendo] = useState(false);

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
      return;
    }
    void refrescarTienda();
  }

  /** Sube o baja un producto un lugar dentro de su categoría (se guarda en el acto). */
  async function mover(producto: ProductoAdmin, deLaCategoria: ProductoAdmin[], direccion: -1 | 1) {
    const cambios = moverUnLugar(deLaCategoria, producto.id, direccion);
    if (cambios.length === 0) return;
    setMoviendo(true);
    const ok = await guardarOrden("productos", cambios);
    setMoviendo(false);
    if (!ok) setAviso({ tipo: "error", texto: "No se pudo cambiar el orden. Revisá la conexión." });
    else void refrescarTienda();
    void cargar();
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
        productos={productos}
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
          className="boton boton-principal ml-auto"
        >
          <Plus size={18} aria-hidden /> Nuevo producto
        </button>
        )}
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {esAdmin && (
        <AdminCategorias
          productosPorCategoria={Object.fromEntries(categorias.map((c) => [c.id, productos.filter((p) => p.categoria_id === c.id).length]))}
          alCambiar={() => void cargar()}
        />
      )}

      {categorias.map((categoria) => {
        const deLaCategoria = productos.filter((p) => p.categoria_id === categoria.id);
        return (
          <section key={categoria.id} className="panel p-4">
            <h2 className="mb-2 font-titulos font-bold">{categoria.nombre}</h2>
            {deLaCategoria.length === 0 && <p className="text-sm text-texto-suave">Sin productos.</p>}
            <ul className="divide-y divide-ki/10">
              {deLaCategoria.map((producto, indice) => (
                <li key={producto.id} className="flex flex-wrap items-center gap-3 py-2">
                  {esAdmin && (
                    // Flechas: el orden en que aparece dentro de su categoría en la tienda.
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => void mover(producto, deLaCategoria, -1)}
                        disabled={indice === 0 || moviendo}
                        className="boton boton-borde boton-icono boton-chico"
                        aria-label={`Subir ${producto.nombre}`}
                        title="Subir"
                      >
                        <ArrowUp size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void mover(producto, deLaCategoria, 1)}
                        disabled={indice === deLaCategoria.length - 1 || moviendo}
                        className="boton boton-borde boton-icono boton-chico"
                        aria-label={`Bajar ${producto.nombre}`}
                        title="Bajar"
                      >
                        <ArrowDown size={14} aria-hidden />
                      </button>
                    </div>
                  )}
                  {/* next/image baja una versión chica (48 px) en vez de la foto entera. */}
                  <Image src={producto.imagen} alt="" width={48} height={48} sizes="48px" className="size-12 rounded-lg object-cover" />
                  <div className="min-w-40 flex-1">
                    <p className={`font-semibold ${producto.disponible ? "" : "text-texto-suave line-through"}`}>
                      {producto.nombre}
                    </p>
                    <p className="text-sm text-texto-suave">{formatearPrecio(producto.precio)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cambiarDisponible(producto)}
                    // Botón que muestra el estado: verde = a la venta, rosa = agotado. Al tocarlo, cambia.
                    className={`boton boton-chico rounded-full ${
                      producto.disponible
                        ? "border-green-500/30 bg-green-500/15 text-green-300 hover:bg-green-500/25"
                        : "border-rosa/40 bg-rosa/15 text-rosa hover:bg-rosa/25"
                    }`}
                    title="Tocar para cambiar"
                  >
                    {producto.disponible ? <CircleCheck size={16} aria-hidden /> : <CircleSlash size={16} aria-hidden />}
                    {producto.disponible ? "A la venta" : "Agotado"}
                  </button>
                  {producto.agotado_por_stock && (
                    <span
                      className="chip bg-ki/15 text-ki"
                      title="A algún insumo de su receta no le alcanza el stock. Vuelve solo cuando cargás una compra o un conteo."
                    >
                      <PackageX size={14} aria-hidden /> Sin stock
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditando(producto)}
                    className="boton boton-borde boton-chico"
                  >
                    <Pencil size={16} aria-hidden /> Editar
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
