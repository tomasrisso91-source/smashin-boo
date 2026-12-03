"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { soloNumeros } from "@/lib/checkout";
import { formatearPrecio } from "@/lib/formato";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { CategoriaAdmin } from "./AdminProductos";
import { Aviso, Campo, claseCampo } from "./campos";

// Extras con precio (bacon, cheddar, medallón extra...): crear, editar, pausar y borrar.
// Cada extra se ofrece en las categorías que se marquen (ej.: las tres fases).

interface ExtraAdmin {
  id: number;
  nombre: string;
  precio: number;
  disponible: boolean;
  orden: number;
  categorias: string[];
  /** Agotado automático por falta de stock (lo marca la base). */
  agotado_por_stock?: boolean;
}

type Borrador = { id: number | null; nombre: string; precio: string; orden: string; categorias: string[] };

const BORRADOR_VACIO: Borrador = { id: null, nombre: "", precio: "", orden: "100", categorias: [] };

export function AdminExtras() {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [extras, setExtras] = useState<ExtraAdmin[]>([]);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const supabase = supabaseNavegador();
    const [cats, ext] = await Promise.all([
      supabase.from("categorias").select("id, nombre").order("orden"),
      supabase.from("extras").select("*").order("orden"),
    ]);
    if (cats.error || ext.error) {
      setAviso({ tipo: "error", texto: "No se pudieron cargar los extras. ¿Corriste el SQL de la etapa 5?" });
      return;
    }
    setCategorias(cats.data as CategoriaAdmin[]);
    setExtras(ext.data as ExtraAdmin[]);
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(espera);
  }, [cargar]);

  const nombreCategoria = (id: string) => categorias.find((c) => c.id === id)?.nombre ?? id;

  async function cambiarDisponible(extra: ExtraAdmin) {
    setExtras((lista) => lista.map((e) => (e.id === extra.id ? { ...e, disponible: !e.disponible } : e)));
    const { error } = await supabaseNavegador()
      .from("extras")
      .update({ disponible: !extra.disponible })
      .eq("id", extra.id);
    if (error) {
      setAviso({ tipo: "error", texto: "No se pudo guardar. Revisá la conexión." });
      void cargar();
    }
  }

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!borrador) return;
    if (borrador.nombre.trim().length < 2) return setAviso({ tipo: "error", texto: "Escribí el nombre del extra." });
    if (soloNumeros(borrador.precio) === "") return setAviso({ tipo: "error", texto: "Escribí el precio (solo números)." });
    if (borrador.categorias.length === 0) {
      return setAviso({ tipo: "error", texto: "Marcá al menos una categoría donde se ofrece." });
    }

    const fila = {
      nombre: borrador.nombre.trim(),
      precio: Number(soloNumeros(borrador.precio)),
      orden: Number(soloNumeros(borrador.orden) || "0"),
      categorias: borrador.categorias,
    };
    setGuardando(true);
    const supabase = supabaseNavegador();
    const { error } =
      borrador.id === null
        ? await supabase.from("extras").insert(fila)
        : await supabase.from("extras").update(fila).eq("id", borrador.id);
    setGuardando(false);
    if (error) return setAviso({ tipo: "error", texto: "No se pudo guardar. Revisá los datos." });

    setBorrador(null);
    setAviso({ tipo: "ok", texto: `"${fila.nombre}" guardado. Se ve en la tienda en 1 o 2 minutos.` });
    void cargar();
  }

  async function borrar(extra: ExtraAdmin) {
    if (!window.confirm(`¿Borrar el extra "${extra.nombre}"? Los pedidos viejos no cambian.`)) return;
    const { error } = await supabaseNavegador().from("extras").delete().eq("id", extra.id);
    if (error) return setAviso({ tipo: "error", texto: "No se pudo borrar." });
    setAviso({ tipo: "ok", texto: `"${extra.nombre}" borrado.` });
    void cargar();
  }

  function alternarCategoria(id: string) {
    if (!borrador) return;
    const categoriasNuevas = borrador.categorias.includes(id)
      ? borrador.categorias.filter((c) => c !== id)
      : [...borrador.categorias, id];
    setBorrador({ ...borrador, categorias: categoriasNuevas });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-texto-suave">
          El cliente los elige al tocar un producto (botón &quot;Extras y comentarios&quot; de la tarjeta).
        </p>
        {!borrador && (
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setBorrador(BORRADOR_VACIO);
            }}
            className="ml-auto rounded-lg bg-ki px-4 py-2 font-titulos text-sm font-bold text-fondo"
          >
            + Nuevo extra
          </button>
        )}
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {borrador && (
        <form onSubmit={guardar} className="flex flex-col gap-4 rounded-xl border border-ki/30 bg-fondo-2/60 p-4">
          <h2 className="font-titulos font-bold">{borrador.id === null ? "Nuevo extra" : "Editar extra"}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo etiqueta="Nombre">
              <input
                value={borrador.nombre}
                onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
                maxLength={40}
                placeholder="Ej.: Bacon"
                className={claseCampo}
              />
            </Campo>
            <Campo etiqueta="Precio ($)">
              <input
                inputMode="numeric"
                value={borrador.precio}
                onChange={(e) => setBorrador({ ...borrador, precio: e.target.value })}
                className={claseCampo}
              />
            </Campo>
            <Campo etiqueta="Orden" ayuda="Menor = más arriba">
              <input
                inputMode="numeric"
                value={borrador.orden}
                onChange={(e) => setBorrador({ ...borrador, orden: e.target.value })}
                className={claseCampo}
              />
            </Campo>
          </div>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 font-semibold">Se ofrece en</legend>
            {categorias.map((c) => (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 ${
                  borrador.categorias.includes(c.id) ? "border-ki bg-ki/10" : "border-ki/20"
                }`}
              >
                <input
                  type="checkbox"
                  checked={borrador.categorias.includes(c.id)}
                  onChange={() => alternarCategoria(c.id)}
                />
                {c.nombre}
              </label>
            ))}
          </fieldset>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-ki px-6 py-2.5 font-titulos font-bold text-fondo disabled:opacity-60"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => setBorrador(null)}
              className="rounded-lg border border-ki/30 px-4 py-2.5 hover:bg-ki/10"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <ul className="divide-y divide-ki/10 rounded-xl bg-fondo-2/60 p-3">
        {extras.length === 0 && <li className="py-2 text-texto-suave">Todavía no hay extras.</li>}
        {extras.map((extra) => (
          <li key={extra.id} className="flex flex-wrap items-center gap-3 py-2">
            <div className="min-w-40 flex-1">
              <p className={`font-semibold ${extra.disponible ? "" : "text-texto-suave line-through"}`}>
                {extra.nombre} · {formatearPrecio(extra.precio)}
              </p>
              <p className="text-sm text-texto-suave">{extra.categorias.map(nombreCategoria).join(", ")}</p>
            </div>
            <button
              type="button"
              onClick={() => void cambiarDisponible(extra)}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${
                extra.disponible ? "bg-green-500/20 text-green-300" : "bg-rosa/20 text-rosa"
              }`}
            >
              {extra.disponible ? "✔ Disponible" : "✕ Agotado"}
            </button>
            {extra.agotado_por_stock && (
              <span
                className="rounded-full bg-ki/15 px-3 py-1 text-sm font-semibold text-ki"
                title="A algún insumo de su receta no le alcanza el stock. Vuelve solo cuando cargás una compra o un conteo."
              >
                📦 Sin stock
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setAviso(null);
                setBorrador({
                  id: extra.id,
                  nombre: extra.nombre,
                  precio: String(extra.precio),
                  orden: String(extra.orden),
                  categorias: extra.categorias,
                });
              }}
              className="rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10"
            >
              ✎ Editar
            </button>
            <button
              type="button"
              onClick={() => void borrar(extra)}
              className="rounded-lg border border-rosa/40 px-3 py-1 text-sm text-rosa hover:bg-rosa/10"
            >
              Borrar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
