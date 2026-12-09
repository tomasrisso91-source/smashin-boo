"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Lock, Plus, Save, Trash2 } from "lucide-react";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { ESTACIONES, esDelSistema, idNuevoCategoria, type Estacion } from "@/lib/categorias";
import { moverUnLugar } from "@/lib/orden";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, claseCampo } from "./campos";
import { guardarOrden } from "./guardar-orden";

// Categorías del menú (solo el admin): renombrar, ordenar con flechas, elegir la estación de cocina,
// crear nuevas y borrar las que no tienen productos.
// Los permisos están en la base (0023_categorias_admin.sql): sin ese SQL, la base no deja guardar.

interface FilaCategoria {
  id: string;
  nombre: string;
  orden: number;
  estacion: Estacion;
}

/** Lo que se está editando de cada categoría (como texto, tal cual lo escribe el admin). */
type Borradores = Record<string, { nombre: string; estacion: Estacion }>;

const FALTA_SQL = "Para cambiar categorías falta correr supabase/migrations/0023_categorias_admin.sql en el SQL Editor de Supabase.";

interface Props {
  /** Cuántos productos tiene cada categoría (las que tienen no se pueden borrar). */
  productosPorCategoria: Record<string, number>;
  /** Avisa que algo cambió, para recargar la lista de productos. */
  alCambiar: () => void;
}

export function AdminCategorias({ productosPorCategoria, alCambiar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [categorias, setCategorias] = useState<FilaCategoria[]>([]);
  const [borradores, setBorradores] = useState<Borradores>({});
  const [nueva, setNueva] = useState({ nombre: "", estacion: "plancha" as Estacion });
  const [guardando, setGuardando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const { data, error } = await supabaseNavegador().from("categorias").select("id, nombre, orden, estacion").order("orden");
    if (error) return setAviso({ tipo: "error", texto: "No se pudieron cargar las categorías." });
    const filas = data as FilaCategoria[];
    setCategorias(filas);
    setBorradores(Object.fromEntries(filas.map((c) => [c.id, { nombre: c.nombre, estacion: c.estacion }])));
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const espera = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(espera);
  }, [abierto, cargar]);

  /** Después de un cambio: la tienda lo muestra al instante y se recarga todo. */
  function listo(texto: string) {
    void refrescarTienda();
    setAviso({ tipo: "ok", texto });
    void cargar();
    alCambiar();
  }

  function cambio(categoria: FilaCategoria): boolean {
    const b = borradores[categoria.id];
    return Boolean(b) && (b.nombre.trim() !== categoria.nombre || b.estacion !== categoria.estacion);
  }

  async function guardar(categoria: FilaCategoria) {
    const b = borradores[categoria.id];
    if (b.nombre.trim().length < 2) return setAviso({ tipo: "error", texto: "Escribí el nombre de la categoría." });
    setGuardando(categoria.id);
    // .select(): si la base no deja (falta el SQL), no da error, pero no devuelve ninguna fila.
    const { data, error } = await supabaseNavegador()
      .from("categorias")
      .update({ nombre: b.nombre.trim(), estacion: b.estacion })
      .eq("id", categoria.id)
      .select("id");
    setGuardando(null);
    if (error) return setAviso({ tipo: "error", texto: "No se pudo guardar. Revisá los datos." });
    if (!data?.length) return setAviso({ tipo: "error", texto: FALTA_SQL });
    listo(`"${b.nombre.trim()}" guardada. Ya se ve en la tienda.`);
  }

  /** Sube o baja una categoría un lugar en el menú (se guarda en el acto). */
  async function mover(categoria: FilaCategoria, direccion: -1 | 1) {
    const cambios = moverUnLugar(categorias, categoria.id, direccion);
    if (cambios.length === 0) return;
    setGuardando(categoria.id);
    const ok = await guardarOrden("categorias", cambios);
    setGuardando(null);
    if (!ok) return setAviso({ tipo: "error", texto: FALTA_SQL });
    listo(`"${categoria.nombre}" ${direccion === -1 ? "subió" : "bajó"} un lugar en el menú.`);
  }

  async function crear(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nombre = nueva.nombre.trim();
    if (nombre.length < 2) return setAviso({ tipo: "error", texto: "Escribí el nombre de la categoría nueva." });
    const id = idNuevoCategoria(nombre, categorias.map((c) => c.id));
    // Va al final del menú; después se puede cambiar el orden.
    const orden = Math.max(0, ...categorias.map((c) => c.orden)) + 1;
    setGuardando("nueva");
    const { error } = await supabaseNavegador().from("categorias").insert({ id, nombre, orden, estacion: nueva.estacion });
    setGuardando(null);
    if (error) {
      return setAviso({ tipo: "error", texto: /row-level security/i.test(error.message) ? FALTA_SQL : "No se pudo crear. Revisá los datos." });
    }
    setNueva({ nombre: "", estacion: "plancha" });
    listo(`"${nombre}" creada. Ya podés cargarle productos.`);
  }

  async function borrar(categoria: FilaCategoria) {
    if (!window.confirm(`¿Borrar la categoría "${categoria.nombre}"? No tiene productos.`)) return;
    const { data, error } = await supabaseNavegador().from("categorias").delete().eq("id", categoria.id).select("id");
    if (error) return setAviso({ tipo: "error", texto: "No se pudo borrar." });
    if (!data?.length) return setAviso({ tipo: "error", texto: FALTA_SQL });
    listo(`"${categoria.nombre}" borrada.`);
  }

  return (
    <section className="panel p-4">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="font-titulos font-bold">Categorías del menú</span>
          <span className="block text-sm text-texto-suave">Cambiar el orden en el menú, renombrar, crear nuevas (ej.: Postres)</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 transition ${abierto ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {abierto && (
        <div className="mt-4 flex flex-col gap-4">
          {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

          <ul className="flex flex-col gap-2">
            {categorias.map((categoria, indice) => {
              const b = borradores[categoria.id];
              if (!b) return null;
              const cantidad = productosPorCategoria[categoria.id] ?? 0;
              const sistema = esDelSistema(categoria.id);
              return (
                <li key={categoria.id} className="flex flex-wrap items-end gap-2 rounded-lg border border-ki/15 p-3">
                  {/* Flechas: el orden en que aparece en el menú de la tienda (de arriba hacia abajo). */}
                  <div className="flex flex-col gap-1 self-center">
                    <button
                      type="button"
                      onClick={() => void mover(categoria, -1)}
                      disabled={indice === 0 || guardando !== null}
                      className="boton boton-borde boton-icono boton-chico"
                      aria-label={`Subir ${categoria.nombre}`}
                      title="Subir en el menú"
                    >
                      <ArrowUp size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => void mover(categoria, 1)}
                      disabled={indice === categorias.length - 1 || guardando !== null}
                      className="boton boton-borde boton-icono boton-chico"
                      aria-label={`Bajar ${categoria.nombre}`}
                      title="Bajar en el menú"
                    >
                      <ArrowDown size={16} aria-hidden />
                    </button>
                  </div>
                  <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm">
                    <span className="flex items-center gap-1.5 text-texto-suave">
                      Nombre
                      {sistema && (
                        <span className="inline-flex items-center gap-1 text-xs" title="La usa la tienda: se puede renombrar, no borrar">
                          <Lock size={12} aria-hidden /> del sistema
                        </span>
                      )}
                    </span>
                    <input
                      value={b.nombre}
                      maxLength={30}
                      onChange={(e) => setBorradores({ ...borradores, [categoria.id]: { ...b, nombre: e.target.value } })}
                      className={claseCampo}
                    />
                  </label>
                  <label className="flex w-36 flex-col gap-1 text-sm">
                    <span className="text-texto-suave">Estación</span>
                    <select
                      value={b.estacion}
                      onChange={(e) =>
                        setBorradores({ ...borradores, [categoria.id]: { ...b, estacion: e.target.value as Estacion } })
                      }
                      className={claseCampo}
                    >
                      {ESTACIONES.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="pb-2.5 text-sm text-texto-suave">
                    {cantidad} {cantidad === 1 ? "producto" : "productos"}
                  </span>
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      onClick={() => void guardar(categoria)}
                      disabled={!cambio(categoria) || guardando === categoria.id}
                      className="boton boton-borde boton-chico"
                    >
                      <Save size={16} aria-hidden /> {guardando === categoria.id ? "Guardando…" : "Guardar"}
                    </button>
                    {!sistema && cantidad === 0 && (
                      <button
                        type="button"
                        onClick={() => void borrar(categoria)}
                        className="boton boton-peligro boton-chico"
                        aria-label={`Borrar ${categoria.nombre}`}
                      >
                        <Trash2 size={16} aria-hidden />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <form onSubmit={crear} className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-ki/30 p-3">
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm">
              <span className="text-texto-suave">Nueva categoría</span>
              <input
                value={nueva.nombre}
                maxLength={30}
                placeholder="Ej.: Postres"
                onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })}
                className={claseCampo}
              />
            </label>
            <label className="flex w-36 flex-col gap-1 text-sm">
              <span className="text-texto-suave">Estación</span>
              <select
                value={nueva.estacion}
                onChange={(e) => setNueva({ ...nueva, estacion: e.target.value as Estacion })}
                className={claseCampo}
              >
                {ESTACIONES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={guardando === "nueva"} className="boton boton-principal boton-chico">
              <Plus size={16} aria-hidden /> {guardando === "nueva" ? "Creando…" : "Crear"}
            </button>
          </form>
          <p className="text-sm text-texto-suave">
            Las categorías con candado las usa la tienda (subir de fase, papas, bebidas, combos): se pueden renombrar pero no
            borrar. Una categoría nueva aparece en el menú en cuanto tenga productos.
          </p>
        </div>
      )}
    </section>
  );
}
