"use client";

import { Ban, Check, PackageX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Panel "Agotados" de la cocina: un toque marca un producto o un extra como agotado
// (deja de venderse en la tienda) y otro toque lo vuelve a poner a la venta.
// Lo puede usar cualquiera del personal, no solo el admin: la función
// cambiar_disponible (0013_agotado_cocina.sql) solo deja cambiar eso y nada más.
//
// Ojo: la tienda guarda el menú unos minutos en caché, así que el producto puede
// seguir viéndose un rato. Igual NO se puede pedir: el checkout revisa la base al momento.

interface Opcion {
  /** "p-gohan" o "e-3": producto o extra. */
  clave: string;
  tipo: "producto" | "extra";
  id: string | number;
  nombre: string;
  /** Categoría (productos) o "Extras". */
  grupo: string;
  disponible: boolean;
  /** Agotado automático porque no alcanza el stock de algún insumo (se arregla cargando la compra). */
  sinStock: boolean;
}

interface FilaProducto {
  id: string;
  nombre: string;
  categoria_id: string;
  disponible: boolean;
  agotado_por_stock?: boolean;
  orden: number;
}
interface FilaExtra {
  id: number;
  nombre: string;
  disponible: boolean;
  agotado_por_stock?: boolean;
  /** Existe si ya se corrió 0012_modificadores.sql: los de "quitar" (Sin cebolla) no se agotan. */
  tipo?: string;
}

const FALTA_SQL = "Falta correr 0013_agotado_cocina.sql en Supabase para poder marcar agotados desde la cocina.";

export function PanelAgotados({ onCerrar }: { onCerrar: () => void }) {
  const [opciones, setOpciones] = useState<Opcion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      const supabase = supabaseNavegador();
      // "*": funciona antes y después de correr los SQL de stock y de modificadores.
      const [productos, extras, categorias] = await Promise.all([
        supabase.from("productos").select("*").order("orden"),
        supabase.from("extras").select("*").order("orden"),
        supabase.from("categorias").select("id, nombre, orden").order("orden"),
      ]);
      if (!activo) return;
      if (productos.error || categorias.error) {
        setError("No se pudieron cargar los productos. Revisá la conexión.");
        return;
      }
      const cats = categorias.data as { id: string; nombre: string; orden: number }[];
      const nombreCategoria = new Map(cats.map((c) => [c.id, c.nombre]));
      const ordenCategoria = new Map(cats.map((c) => [c.id, c.orden]));
      const deProductos: Opcion[] = (productos.data as FilaProducto[])
        .toSorted(
          (a, b) => (ordenCategoria.get(a.categoria_id) ?? 0) - (ordenCategoria.get(b.categoria_id) ?? 0) || a.orden - b.orden,
        )
        .map((p) => ({
          clave: `p-${p.id}`,
          tipo: "producto",
          id: p.id,
          nombre: p.nombre,
          grupo: nombreCategoria.get(p.categoria_id) ?? p.categoria_id,
          disponible: p.disponible,
          sinStock: Boolean(p.agotado_por_stock),
        }));
      // Si la tabla de extras no existe todavía, se muestran solo los productos.
      const deExtras: Opcion[] = ((extras.data ?? []) as FilaExtra[])
        .filter((e) => e.tipo === undefined || e.tipo === "agregar")
        .map((e) => ({
          clave: `e-${e.id}`,
          tipo: "extra",
          id: e.id,
          nombre: e.nombre,
          grupo: "Extras",
          disponible: e.disponible,
          sinStock: Boolean(e.agotado_por_stock),
        }));
      setOpciones([...deProductos, ...deExtras]);
    }
    void cargar();
    return () => {
      activo = false;
    };
  }, []);

  async function alternar(opcion: Opcion) {
    const nuevo = !opcion.disponible;
    const poner = (disponible: boolean) =>
      setOpciones((lista) => lista?.map((o) => (o.clave === opcion.clave ? { ...o, disponible } : o)) ?? null);
    // Se muestra al instante; si falla, vuelve a como estaba.
    poner(nuevo);
    setError(null);
    const { error } = await supabaseNavegador().rpc("cambiar_disponible", {
      p_producto_id: opcion.tipo === "producto" ? opcion.id : null,
      p_extra_id: opcion.tipo === "extra" ? opcion.id : null,
      p_disponible: nuevo,
    });
    if (error) {
      poner(opcion.disponible);
      setError(
        /cambiar_disponible|Could not find|does not exist|PGRST202/.test(error.message)
          ? FALTA_SQL
          : `No se pudo cambiar "${opcion.nombre}". Revisá la conexión y probá de nuevo.`,
      );
      return;
    }
    void refrescarTienda(); // que la tienda lo muestre agotado (o de vuelta) en el acto
  }

  // Agrupadas por categoría, en el orden del menú.
  const grupos = new Map<string, Opcion[]>();
  for (const o of opciones ?? []) grupos.set(o.grupo, [...(grupos.get(o.grupo) ?? []), o]);
  const agotados = (opciones ?? []).filter((o) => !o.disponible || o.sinStock).length;

  return (
    <section className="panel mx-4 mt-4 border-rosa/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-titulos font-bold">
          <Ban size={20} className="text-rosa" /> Agotados{agotados > 0 ? <span className="text-rosa"> ({agotados})</span> : null}
        </h2>
        <button type="button" onClick={onCerrar} className="boton boton-fantasma boton-icono" aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      <p className="mt-1 text-sm text-texto-suave">
        Tocá un producto para dejar de venderlo. Tocalo de nuevo cuando vuelva a haber.
      </p>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-rosa/60 bg-rosa/10 px-3 py-2 text-rosa">
          {error}
        </p>
      )}

      {opciones === null && !error && <p className="mt-3 text-texto-suave">Cargando productos…</p>}

      {[...grupos].map(([grupo, lista]) => (
        <div key={grupo} className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-texto-suave">{grupo}</h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {lista.map((o) => (
              <li key={o.clave}>
                <button
                  type="button"
                  onClick={() => void alternar(o)}
                  aria-pressed={!o.disponible}
                  className={`flex min-h-14 w-full flex-col items-start justify-center rounded-lg border px-3 py-2 text-left ${
                    o.disponible
                      ? "border-green-400/40 hover:bg-green-500/10"
                      : "border-rosa bg-rosa/20 text-rosa"
                  }`}
                >
                  <span className={`font-semibold ${o.disponible ? "" : "line-through"}`}>{o.nombre}</span>
                  <span className="flex items-center gap-1 text-xs">
                    {!o.disponible ? (
                      <>
                        <Ban size={13} /> AGOTADO
                      </>
                    ) : o.sinStock ? (
                      <>
                        <PackageX size={13} /> Sin stock (cargá la compra)
                      </>
                    ) : (
                      <>
                        <Check size={13} className="text-green-400" /> A la venta
                      </>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
