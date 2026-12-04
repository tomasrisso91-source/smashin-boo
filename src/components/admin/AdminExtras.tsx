"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { soloNumeros } from "@/lib/checkout";
import { formatearPrecio } from "@/lib/formato";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { CategoriaAdmin } from "./AdminProductos";
import { Aviso, Campo, claseCampo } from "./campos";

// Extras y modificadores: crear, editar, pausar y borrar.
//   - "Suma" (bacon, cheddar, medallón extra...): con precio.
//   - "Saca" (Sin cebolla, Sin pepinos...): gratis; en la tienda son botones de un toque
//     y en la cocina se ven destacados. Si se elige qué insumo saca, ese insumo no se
//     descuenta del stock (0012_modificadores.sql).
// Cada uno se ofrece en las categorías que se marquen (ej.: las tres fases).

interface ExtraAdmin {
  id: number;
  nombre: string;
  precio: number;
  disponible: boolean;
  orden: number;
  categorias: string[];
  /** "agregar" o "quitar" (si no se corrió 0012_modificadores.sql, no viene). */
  tipo?: "agregar" | "quitar";
  quita_insumo_id?: number | null;
  /** Agotado automático por falta de stock (lo marca la base). */
  agotado_por_stock?: boolean;
}

type TipoExtra = "agregar" | "quitar";

type Borrador = {
  id: number | null;
  tipo: TipoExtra;
  nombre: string;
  precio: string;
  orden: string;
  categorias: string[];
  /** Insumo que saca (solo "quitar"); "" = ninguno. */
  quitaInsumoId: string;
};

const BORRADOR_VACIO: Borrador = { id: null, tipo: "agregar", nombre: "", precio: "", orden: "100", categorias: [], quitaInsumoId: "" };

interface InsumoOpcion {
  id: number;
  nombre: string;
}

const FALTA_SQL_MODIFICADORES =
  'Para crear "Sin …" falta correr supabase/migrations/0012_modificadores.sql en el SQL Editor de Supabase.';

/** esAdmin = false (encargado): puede pausar y editar, pero no crear ni borrar. */
export function AdminExtras({ esAdmin = true }: { esAdmin?: boolean }) {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [extras, setExtras] = useState<ExtraAdmin[]>([]);
  const [insumos, setInsumos] = useState<InsumoOpcion[]>([]);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const supabase = supabaseNavegador();
    const [cats, ext, ins] = await Promise.all([
      supabase.from("categorias").select("id, nombre").order("orden"),
      supabase.from("extras").select("*").order("orden"),
      // Para elegir qué ingrediente saca un "Sin …" (si todavía no hay insumos, queda vacío).
      supabase.from("insumos").select("id, nombre").eq("activo", true).order("nombre"),
    ]);
    if (cats.error || ext.error) {
      setAviso({ tipo: "error", texto: "No se pudieron cargar los extras. ¿Corriste el SQL de la etapa 5?" });
      return;
    }
    setCategorias(cats.data as CategoriaAdmin[]);
    setExtras(ext.data as ExtraAdmin[]);
    setInsumos((ins.data ?? []) as InsumoOpcion[]);
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(espera);
  }, [cargar]);

  const nombreCategoria = (id: string) => categorias.find((c) => c.id === id)?.nombre ?? id;
  const nombreInsumo = (id: number) => insumos.find((i) => i.id === id)?.nombre ?? "un insumo";
  const saca = borrador?.tipo === "quitar";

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
    const esQuitar = borrador.tipo === "quitar";
    if (borrador.nombre.trim().length < 2) return setAviso({ tipo: "error", texto: "Escribí el nombre del extra." });
    if (!esQuitar && soloNumeros(borrador.precio) === "") {
      return setAviso({ tipo: "error", texto: "Escribí el precio (solo números)." });
    }
    if (borrador.categorias.length === 0) {
      return setAviso({ tipo: "error", texto: "Marcá al menos una categoría donde se ofrece." });
    }

    const fila = {
      nombre: borrador.nombre.trim(),
      // Los "Sin …" siempre son gratis.
      precio: esQuitar ? 0 : Number(soloNumeros(borrador.precio)),
      orden: Number(soloNumeros(borrador.orden) || "0"),
      categorias: borrador.categorias,
      // Los extras que suman se guardan sin "tipo" a propósito: así siguen funcionando
      // aunque todavía no se haya corrido 0012_modificadores.sql (la base pone "agregar").
      ...(esQuitar ? { tipo: "quitar", quita_insumo_id: borrador.quitaInsumoId ? Number(borrador.quitaInsumoId) : null } : {}),
      ...(!esQuitar && borrador.id !== null && extras.find((e) => e.id === borrador.id)?.tipo === "quitar"
        ? { tipo: "agregar", quita_insumo_id: null }
        : {}),
    };
    setGuardando(true);
    const supabase = supabaseNavegador();
    const { error } =
      borrador.id === null
        ? await supabase.from("extras").insert(fila)
        : await supabase.from("extras").update(fila).eq("id", borrador.id);
    setGuardando(false);
    if (error) {
      const faltaSql = /tipo|quita_insumo_id|schema cache/.test(error.message);
      return setAviso({ tipo: "error", texto: faltaSql ? FALTA_SQL_MODIFICADORES : "No se pudo guardar. Revisá los datos." });
    }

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
          El cliente los elige al tocar un producto. Los que sacan algo (&quot;Sin cebolla&quot;) aparecen como botones de un toque.
        </p>
        {!borrador && esAdmin && (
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
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de extra">
            {(
              [
                ["agregar", "➕ Suma algo", "con precio, ej.: Bacon"],
                ["quitar", "✕ Saca algo", "gratis, ej.: Sin cebolla"],
              ] as const
            ).map(([tipo, titulo, ayuda]) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setBorrador({ ...borrador, tipo })}
                aria-pressed={borrador.tipo === tipo}
                className={`rounded-lg border px-4 py-2 text-left ${
                  borrador.tipo === tipo ? "border-ki bg-ki/10" : "border-ki/20 hover:bg-ki/5"
                }`}
              >
                <span className="block font-semibold">{titulo}</span>
                <span className="block text-sm text-texto-suave">{ayuda}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo etiqueta="Nombre" ayuda={saca ? "Así lo ve el cliente y la cocina" : undefined}>
              <input
                value={borrador.nombre}
                onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
                maxLength={40}
                placeholder={saca ? "Ej.: Sin cebolla" : "Ej.: Bacon"}
                className={claseCampo}
              />
            </Campo>
            {saca ? (
              <Campo etiqueta="¿Qué insumo saca?" ayuda="Para no descontarlo del stock (opcional)">
                <select
                  value={borrador.quitaInsumoId}
                  onChange={(e) => setBorrador({ ...borrador, quitaInsumoId: e.target.value })}
                  className={claseCampo}
                >
                  <option value="">Ninguno (solo avisa a la cocina)</option>
                  {insumos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            ) : (
              <Campo etiqueta="Precio ($)">
                <input
                  inputMode="numeric"
                  value={borrador.precio}
                  onChange={(e) => setBorrador({ ...borrador, precio: e.target.value })}
                  className={claseCampo}
                />
              </Campo>
            )}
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
                {extra.tipo === "quitar" ? <span className="text-rosa">✕ </span> : null}
                {extra.nombre} · {extra.tipo === "quitar" ? "gratis" : formatearPrecio(extra.precio)}
              </p>
              <p className="text-sm text-texto-suave">
                {extra.categorias.map(nombreCategoria).join(", ")}
                {extra.tipo === "quitar" &&
                  (extra.quita_insumo_id ? ` · no descuenta: ${nombreInsumo(extra.quita_insumo_id)}` : " · solo avisa a la cocina")}
              </p>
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
                  tipo: extra.tipo ?? "agregar",
                  nombre: extra.nombre,
                  precio: String(extra.precio),
                  orden: String(extra.orden),
                  categorias: extra.categorias,
                  quitaInsumoId: extra.quita_insumo_id ? String(extra.quita_insumo_id) : "",
                });
              }}
              className="rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10"
            >
              ✎ Editar
            </button>
            {esAdmin && (
            <button
              type="button"
              onClick={() => void borrar(extra)}
              className="rounded-lg border border-rosa/40 px-3 py-1 text-sm text-rosa hover:bg-rosa/10"
            >
              Borrar
            </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
