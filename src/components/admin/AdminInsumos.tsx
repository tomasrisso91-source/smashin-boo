"use client";

import { useState, type ReactNode, type SubmitEvent } from "react";
import { ArrowLeft, ChefHat, Pencil, Plus, Trash2 } from "lucide-react";
import {
  CATEGORIAS_INSUMO,
  costosUnitarios,
  itemsDe,
  leerNumero,
  NOMBRE_UNIDAD,
  textoCantidad,
  textoCostoUnitario,
  textoPesos,
  type CategoriaInsumo,
  type CostoUnitario,
  type Insumo,
  type ItemReceta,
  type TipoInsumo,
  type Unidad,
} from "@/lib/costos";
import { guardarReceta } from "@/lib/costos-datos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, Campo, claseCampo } from "./campos";
import { costoLineas, EditorReceta, nuevaLinea, validarLineas, type LineaEditable } from "./costos/EditorReceta";
import { useDatosCostos } from "./costos/useDatosCostos";

// Insumos: lo que se compra (con su precio) y las preparaciones de la cocina (con su receta).
// Con esto se calcula el costo de cada producto en la pestaña Recetas.

export function AdminInsumos() {
  const { datos, error, recargar } = useDatosCostos();
  const [editando, setEditando] = useState<Insumo | { nuevo: TipoInsumo } | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <p className="text-texto-suave">Cargando insumos…</p>;

  const costos = costosUnitarios(datos.insumos, datos.items);

  if (editando) {
    return (
      <EditorInsumo
        insumo={"nuevo" in editando ? null : editando}
        tipo={"nuevo" in editando ? editando.nuevo : editando.tipo}
        insumos={datos.insumos}
        items={datos.items}
        costos={costos}
        onTerminar={(texto) => {
          setEditando(null);
          if (texto) setAviso({ tipo: "ok", texto });
          void recargar();
        }}
      />
    );
  }

  // ¿En cuántas recetas se usa cada insumo?
  const usos = new Map<number, number>();
  for (const item of datos.items) usos.set(item.insumoId, (usos.get(item.insumoId) ?? 0) + 1);

  async function borrar(insumo: Insumo) {
    if (!window.confirm(`¿Borrar "${insumo.nombre}"?`)) return;
    const { error } = await supabaseNavegador().from("insumos").delete().eq("id", insumo.id);
    if (error) return setAviso({ tipo: "error", texto: "No se pudo borrar. Si está en alguna receta, sacalo primero." });
    setAviso({ tipo: "ok", texto: `"${insumo.nombre}" borrado.` });
    void recargar();
  }

  const preparaciones = datos.insumos.filter((i) => i.tipo === "preparacion");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-texto-suave">
          Cargá lo que comprás con su precio. Las <strong className="text-texto">preparaciones</strong> son lo que se
          arma en la cocina (bolita de carne, porción de papas…).
        </p>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setEditando({ nuevo: "compra" });
            }}
            className="boton boton-principal"
          >
            <Plus size={18} aria-hidden /> Insumo
          </button>
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setEditando({ nuevo: "preparacion" });
            }}
            className="boton boton-borde"
          >
            <Plus size={18} aria-hidden /> Preparación
          </button>
        </div>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      {datos.insumos.length === 0 && (
        <p className="panel p-4 text-texto-suave">
          Todavía no hay insumos. Empezá por los 10 o 15 más caros: carne, panes, cheddar, bacon, papas, bebidas y packaging.
        </p>
      )}

      {preparaciones.length > 0 && (
        <GrupoInsumos
          titulo="Preparaciones"
          icono={<ChefHat size={20} className="text-ki" aria-hidden />}
          insumos={preparaciones}
          costos={costos}
          usos={usos}
          onEditar={(i) => {
            setAviso(null);
            setEditando(i);
          }}
          onBorrar={borrar}
        />
      )}

      {CATEGORIAS_INSUMO.map((cat) => {
        const lista = datos.insumos.filter((i) => i.tipo === "compra" && i.categoria === cat.id);
        if (lista.length === 0) return null;
        return (
          <GrupoInsumos
            key={cat.id}
            titulo={cat.titulo}
            insumos={lista}
            costos={costos}
            usos={usos}
            onEditar={(i) => {
              setAviso(null);
              setEditando(i);
            }}
            onBorrar={borrar}
          />
        );
      })}
    </div>
  );
}

function GrupoInsumos({
  titulo,
  icono,
  insumos,
  costos,
  usos,
  onEditar,
  onBorrar,
}: {
  titulo: string;
  /** Ícono opcional a la izquierda del título. */
  icono?: ReactNode;
  insumos: Insumo[];
  costos: Map<number, CostoUnitario>;
  usos: Map<number, number>;
  onEditar: (insumo: Insumo) => void;
  onBorrar: (insumo: Insumo) => void;
}) {
  return (
    <section className="panel flex flex-col gap-1 p-4">
      <h2 className="flex items-center gap-2 font-titulos font-bold">
        {icono}
        {titulo}
      </h2>
      <ul className="divide-y divide-ki/10">
        {insumos.map((insumo) => {
          const costo = costos.get(insumo.id);
          const enUso = usos.get(insumo.id) ?? 0;
          return (
            <li key={insumo.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <div className="min-w-48 flex-1">
                <p className={`font-semibold ${insumo.activo ? "" : "text-texto-suave line-through"}`}>{insumo.nombre}</p>
                <p className="text-sm text-texto-suave">
                  {insumo.tipo === "compra"
                    ? `${insumo.presentacion || "Compra"}: ${textoCantidad(insumo.cantidadCompra ?? 0, insumo.unidad)} a ${textoPesos(insumo.costoCompra ?? 0)}${insumo.merma > 0 ? ` · merma ${insumo.merma}%` : ""}`
                    : `Rinde ${textoCantidad(insumo.rendimiento ?? 0, insumo.unidad)}`}
                  {" · "}
                  {enUso === 0 ? "sin usar" : `en ${enUso} ${enUso === 1 ? "receta" : "recetas"}`}
                </p>
              </div>
              <span className="text-right text-sm tabular-nums">
                {costo ? textoCostoUnitario(costo.costo, insumo.unidad) : "—"}
                {costo && !costo.completo && <span className="block text-xs text-rosa">incompleto</span>}
              </span>
              <button
                type="button"
                onClick={() => onEditar(insumo)}
                className="boton boton-borde boton-chico"
              >
                <Pencil size={16} aria-hidden /> Editar
              </button>
              <button
                type="button"
                onClick={() => onBorrar(insumo)}
                disabled={enUso > 0}
                title={enUso > 0 ? "Está en recetas: sacalo de ellas para poder borrarlo" : undefined}
                className="boton boton-peligro boton-chico"
              >
                <Trash2 size={16} aria-hidden /> Borrar
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------- Formulario de un insumo ----------

interface Borrador {
  nombre: string;
  categoria: CategoriaInsumo;
  unidad: Unidad;
  presentacion: string;
  cantidadCompra: string;
  costoCompra: string;
  merma: string;
  rendimiento: string;
  activo: boolean;
}

const aTexto = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

function EditorInsumo({
  insumo,
  tipo,
  insumos,
  items,
  costos,
  onTerminar,
}: {
  insumo: Insumo | null;
  tipo: TipoInsumo;
  insumos: Insumo[];
  items: ItemReceta[];
  costos: Map<number, CostoUnitario>;
  onTerminar: (texto: string | null) => void;
}) {
  const [borrador, setBorrador] = useState<Borrador>({
    nombre: insumo?.nombre ?? "",
    categoria: insumo?.categoria ?? (tipo === "preparacion" ? "otros" : "carnes"),
    unidad: insumo?.unidad ?? (tipo === "preparacion" ? "u" : "g"),
    presentacion: insumo?.presentacion ?? "",
    cantidadCompra: aTexto(insumo?.cantidadCompra ?? null),
    costoCompra: aTexto(insumo?.costoCompra ?? null),
    merma: aTexto(insumo?.merma ?? 0),
    rendimiento: aTexto(insumo?.rendimiento ?? null),
    activo: insumo?.activo ?? true,
  });
  const [lineas, setLineas] = useState<LineaEditable[]>(() =>
    insumo && tipo === "preparacion"
      ? itemsDe(items, { tipo: "preparacion", id: insumo.id }).map((i) => nuevaLinea(i.insumoId, aTexto(i.cantidad)))
      : [nuevaLinea()],
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiar = (cambios: Partial<Borrador>) => setBorrador({ ...borrador, ...cambios });
  const cantidadCompra = leerNumero(borrador.cantidadCompra);
  const costoCompra = leerNumero(borrador.costoCompra);
  const merma = leerNumero(borrador.merma) ?? 0;
  const rendimiento = leerNumero(borrador.rendimiento);

  // Vista previa del costo por unidad, mientras se escribe.
  let vistaPrevia: number | null = null;
  if (tipo === "compra" && cantidadCompra && costoCompra !== null && merma < 90) {
    vistaPrevia = costoCompra / cantidadCompra / (1 - merma / 100);
  }
  const costoPreparacion = costoLineas(lineas, costos);
  if (tipo === "preparacion" && rendimiento) vistaPrevia = costoPreparacion / rendimiento;

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    if (borrador.nombre.trim().length < 2) return setError("Escribí el nombre.");

    const fila: Record<string, unknown> = {
      nombre: borrador.nombre.trim(),
      tipo,
      categoria: borrador.categoria,
      unidad: borrador.unidad,
      activo: borrador.activo,
    };
    let receta: { insumoId: number; cantidad: number }[] = [];
    if (tipo === "compra") {
      if (!cantidadCompra || cantidadCompra <= 0) return setError("Escribí cuánto trae cada compra (mayor a 0).");
      if (costoCompra === null || costoCompra < 0) return setError("Escribí el precio de la compra.");
      if (merma < 0 || merma >= 90) return setError("La merma tiene que estar entre 0 y 89 %.");
      Object.assign(fila, {
        presentacion: borrador.presentacion.trim() || null,
        cantidad_compra: cantidadCompra,
        costo_compra: costoCompra,
        merma,
        rendimiento: null,
      });
    } else {
      if (!rendimiento || rendimiento <= 0) return setError("Escribí cuánto rinde la preparación (mayor a 0).");
      const validas = validarLineas(lineas);
      if (typeof validas === "string") return setError(validas);
      if (validas.length === 0) return setError("Agregá al menos un insumo a la preparación.");
      receta = validas;
      Object.assign(fila, { rendimiento, presentacion: null, cantidad_compra: null, costo_compra: null, merma: 0 });
    }

    setGuardando(true);
    try {
      const supabase = supabaseNavegador();
      const respuesta = insumo
        ? await supabase.from("insumos").update(fila).eq("id", insumo.id).select("id").single()
        : await supabase.from("insumos").insert(fila).select("id").single();
      if (respuesta.error) {
        throw new Error(respuesta.error.code === "23505" ? "Ya hay un insumo con ese nombre." : "No se pudo guardar.");
      }
      if (tipo === "preparacion") await guardarReceta({ preparacionId: respuesta.data.id as number }, receta);
      onTerminar(`"${fila.nombre}" guardado.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  // Una preparación solo puede llevar insumos de compra.
  const opciones = insumos.filter((i) => i.tipo === "compra" && (i.activo || lineas.some((l) => l.insumoId === i.id)));
  const usado = insumo ? items.some((i) => i.insumoId === insumo.id) : false;

  return (
    <form onSubmit={guardar} className="panel flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma boton-chico">
          <ArrowLeft size={16} aria-hidden /> Volver
        </button>
        <h2 className="font-titulos text-lg font-bold">
          {insumo ? "Editar" : "Nuevo"} {tipo === "compra" ? "insumo" : "preparación"}
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Nombre">
          <input
            value={borrador.nombre}
            onChange={(e) => cambiar({ nombre: e.target.value })}
            maxLength={60}
            placeholder={tipo === "compra" ? "Ej.: Pan de papa" : "Ej.: Bolita de carne 100 g"}
            className={claseCampo}
          />
        </Campo>
        {tipo === "compra" && (
          <Campo etiqueta="Categoría">
            <select
              value={borrador.categoria}
              onChange={(e) => cambiar({ categoria: e.target.value as CategoriaInsumo })}
              className={claseCampo}
            >
              {CATEGORIAS_INSUMO.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <Campo
          etiqueta="Se mide en"
          ayuda={usado ? "Si la cambiás, revisá las cantidades en las recetas que lo usan." : undefined}
        >
          <select value={borrador.unidad} onChange={(e) => cambiar({ unidad: e.target.value as Unidad })} className={claseCampo}>
            {(Object.keys(NOMBRE_UNIDAD) as Unidad[]).map((u) => (
              <option key={u} value={u}>
                {NOMBRE_UNIDAD[u]}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      {tipo === "compra" ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <Campo etiqueta="Cómo lo comprás" ayuda="Opcional. Ej.: Caja x 48">
            <input
              value={borrador.presentacion}
              onChange={(e) => cambiar({ presentacion: e.target.value })}
              maxLength={60}
              className={claseCampo}
            />
          </Campo>
          <Campo etiqueta={`Cada compra trae (${borrador.unidad})`} ayuda={borrador.unidad === "g" ? "1 kg = 1000 g" : undefined}>
            <input
              inputMode="decimal"
              value={borrador.cantidadCompra}
              onChange={(e) => cambiar({ cantidadCompra: e.target.value })}
              className={claseCampo}
            />
          </Campo>
          <Campo etiqueta="Precio de la compra ($)">
            <input
              inputMode="decimal"
              value={borrador.costoCompra}
              onChange={(e) => cambiar({ costoCompra: e.target.value })}
              className={claseCampo}
            />
          </Campo>
          <Campo etiqueta="Merma (%)" ayuda="Lo que se pierde al limpiar o pelar">
            <input
              inputMode="decimal"
              value={borrador.merma}
              onChange={(e) => cambiar({ merma: e.target.value })}
              className={claseCampo}
            />
          </Campo>
        </div>
      ) : (
        <>
          <Campo
            etiqueta={`Rinde (${borrador.unidad})`}
            ayuda="Cuánto sale de esta receta. Ej.: con 1 kg de carne salen 10 bolitas → rinde 10 u."
          >
            <input
              inputMode="decimal"
              value={borrador.rendimiento}
              onChange={(e) => cambiar({ rendimiento: e.target.value })}
              className={`${claseCampo} sm:max-w-48`}
            />
          </Campo>
          <div className="flex flex-col gap-2">
            <span className="font-semibold">Lleva</span>
            <EditorReceta lineas={lineas} opciones={opciones} costos={costos} onCambiar={setLineas} />
            <p className="text-sm text-texto-suave">Costo de toda la receta: {textoPesos(costoPreparacion)}</p>
          </div>
        </>
      )}

      <label className="flex items-center gap-2">
        <input type="checkbox" checked={borrador.activo} onChange={(e) => cambiar({ activo: e.target.checked })} />
        Activo (si lo desactivás, no aparece para elegir en recetas nuevas)
      </label>

      <p className="rounded-lg border border-tinta/5 bg-hundido/20 px-4 py-3">
        Costo por unidad:{" "}
        <strong className="font-titulos text-ki">
          {vistaPrevia === null ? "—" : textoCostoUnitario(vistaPrevia, borrador.unidad)}
        </strong>
        {vistaPrevia !== null && borrador.unidad !== "u" && (
          <span className="text-sm text-texto-suave"> ({textoPesos(vistaPrevia)} por {borrador.unidad})</span>
        )}
      </p>

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={guardando}
          className="boton boton-principal"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma">
          Cancelar
        </button>
      </div>
    </form>
  );
}
