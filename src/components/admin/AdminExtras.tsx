"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { CircleCheck, CircleMinus, CirclePlus, CircleSlash, PackageX, Pencil, Plus, Trash2 } from "lucide-react";
import { soloNumeros } from "@/lib/checkout";
import { formatearPrecio } from "@/lib/formato";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { faltaAlgoEnLaBase } from "@/lib/falta-sql";
import type { GrupoExtra } from "@/lib/tipos";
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
  /** Dónde se muestra en la tienda (si no se corrió 0022_extras_grupo.sql, no viene). */
  grupo?: GrupoExtra | null;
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
  /** Solo los que suman: "" = Sumale extras; "papas" = Mejorá tus papas; "fase" = Subí de fase. */
  grupo: "" | GrupoExtra;
};

const BORRADOR_VACIO: Borrador = { id: null, tipo: "agregar", nombre: "", precio: "", orden: "100", categorias: [], quitaInsumoId: "", grupo: "" };

interface InsumoOpcion {
  id: number;
  nombre: string;
  /** false = dado de baja: no se ofrece para elegir, pero se sigue mostrando si un extra ya lo usa. */
  activo: boolean;
}

const FALTA_SQL_GRUPO =
  'Para usar "Mejorá tus papas" o "Subí de fase" falta correr supabase/migrations/0022_extras_grupo.sql en el SQL Editor de Supabase.';

/** Dónde se muestra un extra que suma, en la hoja "Armá tu burger" de la tienda. */
const GRUPOS: { valor: "" | GrupoExtra; titulo: string; ayuda: string }[] = [
  { valor: "", titulo: "Sumale extras", ayuda: "Lo común: bacon, cheddar…" },
  { valor: "papas", titulo: "Mejorá tus papas", ayuda: "Ej.: Papas Sayajin. Precio = la diferencia" },
  { valor: "fase", titulo: "Subí de fase", ayuda: "Para Fase 3. Ej.: Nivel Dios (un medallón más)" },
];

const FALTA_SQL_MODIFICADORES =
  'Para crear "Sin …" falta correr supabase/migrations/0012_modificadores.sql en el SQL Editor de Supabase.';

/** esAdmin = false (encargado): puede pausar y editar, pero no crear ni borrar. */
export function AdminExtras({ esAdmin = true }: { esAdmin?: boolean }) {
  const [categorias, setCategorias] = useState<CategoriaAdmin[]>([]);
  const [extras, setExtras] = useState<ExtraAdmin[]>([]);
  const [insumos, setInsumos] = useState<InsumoOpcion[]>([]);
  /** No se pudo leer la lista de insumos (el desplegable de "Sin …" queda incompleto). */
  const [errorInsumos, setErrorInsumos] = useState(false);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    const supabase = supabaseNavegador();
    const [cats, ext, ins] = await Promise.all([
      supabase.from("categorias").select("id, nombre").order("orden"),
      supabase.from("extras").select("*").order("orden"),
      // Para elegir qué ingrediente saca un "Sin …" (si todavía no hay insumos, queda vacío).
      // Vista sin costos: también la puede leer el encargado. Se traen también los inactivos,
      // para mostrar bien un "Sin …" que quita un insumo que después se dio de baja.
      supabase.from("stock_insumos").select("id, nombre, activo").order("nombre"),
    ]);
    if (cats.error || ext.error) {
      setAviso({ tipo: "error", texto: "No se pudieron cargar los extras. ¿Corriste el SQL de la etapa 5?" });
      return;
    }
    setCategorias(cats.data as CategoriaAdmin[]);
    setExtras(ext.data as ExtraAdmin[]);
    setInsumos((ins.data ?? []) as InsumoOpcion[]);
    setErrorInsumos(Boolean(ins.error));
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(espera);
  }, [cargar]);

  const nombreCategoria = (id: string) => categorias.find((c) => c.id === id)?.nombre ?? id;
  const nombreInsumo = (id: number) => {
    const insumo = insumos.find((i) => i.id === id);
    if (!insumo) return "un insumo";
    return insumo.activo ? insumo.nombre : `${insumo.nombre} (inactivo)`;
  };
  // Para elegir: los activos, más el que ya tenía elegido el extra aunque esté dado de baja.
  const insumoElegido = borrador?.quitaInsumoId ?? "";
  const insumosParaElegir = insumos.filter((i) => i.activo || String(i.id) === insumoElegido);
  const elegidoSinNombre = insumoElegido !== "" && !insumos.some((i) => String(i.id) === insumoElegido);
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
      return;
    }
    void refrescarTienda();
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

    // El grupo solo se manda si cambió (así se puede guardar sin haber corrido 0022).
    const grupoNuevo = esQuitar ? null : borrador.grupo || null;
    const grupoAntes = borrador.id === null ? null : (extras.find((e) => e.id === borrador.id)?.grupo ?? null);
    const cambioDeGrupo: { grupo?: GrupoExtra | null } = grupoNuevo !== grupoAntes ? { grupo: grupoNuevo } : {};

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
      ...cambioDeGrupo,
    };
    setGuardando(true);
    const supabase = supabaseNavegador();
    const { error } =
      borrador.id === null
        ? await supabase.from("extras").insert(fila)
        : await supabase.from("extras").update(fila).eq("id", borrador.id);
    setGuardando(false);
    if (error) {
      // Solo culpa al SQL si la base dice que falta la columna (no ante un dato inválido o un permiso).
      const faltaSql = faltaAlgoEnLaBase(error.message) && /tipo|quita_insumo_id/.test(error.message);
      const faltaGrupo = faltaAlgoEnLaBase(error.message) && /grupo/.test(error.message);
      return setAviso({
        tipo: "error",
        texto: faltaGrupo ? FALTA_SQL_GRUPO : faltaSql ? FALTA_SQL_MODIFICADORES : "No se pudo guardar. Revisá los datos.",
      });
    }

    void refrescarTienda();
    setBorrador(null);
    setAviso({ tipo: "ok", texto: `"${fila.nombre}" guardado. Ya se ve en la tienda.` });
    void cargar();
  }

  async function borrar(extra: ExtraAdmin) {
    if (!window.confirm(`¿Borrar el extra "${extra.nombre}"? Los pedidos viejos no cambian.`)) return;
    const { error } = await supabaseNavegador().from("extras").delete().eq("id", extra.id);
    if (error) return setAviso({ tipo: "error", texto: "No se pudo borrar." });
    void refrescarTienda();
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
            className="boton boton-principal ml-auto"
          >
            <Plus size={18} aria-hidden /> Nuevo extra
          </button>
        )}
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {errorInsumos && (
        <Aviso tipo="error">
          No se pudo cargar la lista de insumos: los &quot;Sin …&quot; pueden no mostrar qué insumo sacan. Revisá la conexión y
          recargá la página.
        </Aviso>
      )}

      {borrador && (
        <form onSubmit={guardar} className="panel flex flex-col gap-4 border-ki/30 p-5">
          <h2 className="font-titulos text-lg font-bold">{borrador.id === null ? "Nuevo extra" : "Editar extra"}</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de extra">
            {(
              [
                ["agregar", CirclePlus, "Suma algo", "con precio, ej.: Bacon"],
                ["quitar", CircleMinus, "Saca algo", "gratis, ej.: Sin cebolla"],
              ] as const
            ).map(([tipo, Icono, titulo, ayuda]) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setBorrador({ ...borrador, tipo })}
                aria-pressed={borrador.tipo === tipo}
                className={`rounded-lg border px-4 py-2 text-left ${
                  borrador.tipo === tipo ? "border-ki bg-ki/10" : "border-ki/20 hover:bg-ki/5"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Icono size={18} className={tipo === "quitar" ? "text-rosa" : "text-ki"} aria-hidden />
                  {titulo}
                </span>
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
                  {insumosParaElegir.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.activo ? i.nombre : `${i.nombre} (inactivo)`}
                    </option>
                  ))}
                  {/* Si no se pudo leer la lista, el elegido igual aparece (y se guarda sin cambios). */}
                  {elegidoSinNombre && <option value={insumoElegido}>El que ya tenía elegido</option>}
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
          {!saca && (
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-2 font-semibold">Dónde se muestra en la tienda</legend>
              {GRUPOS.map((g) => (
                <label
                  key={g.valor || "comun"}
                  className={`flex cursor-pointer flex-col rounded-lg border px-3 py-1.5 ${
                    borrador.grupo === g.valor ? "border-ki bg-ki/10" : "border-ki/20"
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <input
                      type="radio"
                      name="grupo-extra"
                      checked={borrador.grupo === g.valor}
                      onChange={() => setBorrador({ ...borrador, grupo: g.valor })}
                    />
                    {g.titulo}
                  </span>
                  <span className="text-sm text-texto-suave">{g.ayuda}</span>
                </label>
              ))}
            </fieldset>
          )}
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
              className="boton boton-principal"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => setBorrador(null)}
              className="boton boton-fantasma"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <ul className="panel divide-y divide-ki/10 p-4">
        {extras.length === 0 && <li className="py-2 text-texto-suave">Todavía no hay extras.</li>}
        {extras.map((extra) => (
          <li key={extra.id} className="flex flex-wrap items-center gap-3 py-2">
            <div className="min-w-40 flex-1">
              <p className={`font-semibold ${extra.disponible ? "" : "text-texto-suave line-through"}`}>
                {extra.tipo === "quitar" ? (
                  <CircleMinus size={16} className="mr-1.5 inline align-[-3px] text-rosa" aria-label="Saca" />
                ) : null}
                {extra.nombre} · {extra.tipo === "quitar" ? "gratis" : formatearPrecio(extra.precio)}
              </p>
              <p className="text-sm text-texto-suave">
                {extra.categorias.map(nombreCategoria).join(", ")}
                {extra.grupo === "papas" && " · en «Mejorá tus papas»"}
                {extra.grupo === "fase" && " · en «Subí de fase»"}
                {extra.tipo === "quitar" &&
                  (extra.quita_insumo_id ? ` · no descuenta: ${nombreInsumo(extra.quita_insumo_id)}` : " · solo avisa a la cocina")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void cambiarDisponible(extra)}
              // Botón que muestra el estado: verde = disponible, rosa = agotado. Al tocarlo, cambia.
              className={`boton boton-chico rounded-full ${
                extra.disponible
                  ? "border-green-500/30 bg-green-500/15 text-green-300 hover:bg-green-500/25"
                  : "border-rosa/40 bg-rosa/15 text-rosa hover:bg-rosa/25"
              }`}
              title="Tocar para cambiar"
            >
              {extra.disponible ? <CircleCheck size={16} aria-hidden /> : <CircleSlash size={16} aria-hidden />}
              {extra.disponible ? "Disponible" : "Agotado"}
            </button>
            {extra.agotado_por_stock && (
              <span
                className="chip bg-ki/15 text-ki"
                title="A algún insumo de su receta no le alcanza el stock. Vuelve solo cuando cargás una compra o un conteo."
              >
                <PackageX size={14} aria-hidden /> Sin stock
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
                  grupo: extra.grupo ?? "",
                });
              }}
              className="boton boton-borde boton-chico"
            >
              <Pencil size={16} aria-hidden /> Editar
            </button>
            {esAdmin && (
            <button
              type="button"
              onClick={() => void borrar(extra)}
              className="boton boton-peligro boton-chico"
            >
              <Trash2 size={16} aria-hidden /> Borrar
            </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
