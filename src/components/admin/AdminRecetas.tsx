"use client";

import { useState } from "react";
import { ArrowLeft, ChevronRight, CirclePlus } from "lucide-react";
import {
  costosDeProductos,
  costosUnitarios,
  costoReceta,
  estadoFoodCost,
  itemsDe,
  precioSugerido,
  textoPesos,
  type CostoUnitario,
  type DuenoReceta,
  type Insumo,
  type ItemReceta,
} from "@/lib/costos";
import { guardarReceta } from "@/lib/costos-datos";
import { formatearPrecio } from "@/lib/formato";
import { Aviso, claseCampo } from "./campos";
import { EtiquetaFoodCost } from "./costos/EtiquetaFoodCost";
import { costoLineas, EditorReceta, nuevaLinea, validarLineas, type LineaEditable } from "./costos/EditorReceta";
import { useDatosCostos } from "./costos/useDatosCostos";

// Recetas: qué lleva cada producto y cada extra. Con eso se calcula su costo,
// el food cost (qué parte del precio se va en mercadería) y el margen.

interface Seleccion {
  dueno: Extract<DuenoReceta, { tipo: "producto" | "extra" }>;
  nombre: string;
  precio: number;
}

const aTexto = (n: number) => String(n).replace(".", ",");

export function AdminRecetas() {
  const { datos, error, recargar } = useDatosCostos();
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <p className="text-texto-suave">Cargando recetas…</p>;

  const costos = costosUnitarios(datos.insumos, datos.items);

  if (seleccion) {
    return (
      <EditorRecetaProducto
        key={`${seleccion.dueno.tipo}-${seleccion.dueno.id}`}
        seleccion={seleccion}
        insumos={datos.insumos}
        items={datos.items}
        costos={costos}
        objetivo={datos.objetivo}
        copiables={[
          ...datos.productos.map((p) => ({ dueno: { tipo: "producto" as const, id: p.id }, nombre: p.nombre })),
          ...datos.extras.map((e) => ({ dueno: { tipo: "extra" as const, id: e.id }, nombre: `Extra: ${e.nombre}` })),
        ].filter((c) => itemsDe(datos.items, c.dueno).length > 0)}
        onTerminar={(texto) => {
          setSeleccion(null);
          if (texto) setAviso({ tipo: "ok", texto });
          void recargar();
        }}
      />
    );
  }

  const productos = costosDeProductos(datos.productos, datos.items, costos, datos.objetivo);
  const sinReceta = productos.filter((p) => !p.tieneReceta).length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-texto-suave">
        Tocá un producto para cargar qué lleva. El costo sale de los precios de la pestaña{" "}
        <strong className="text-texto">Insumos</strong>. Objetivo de food cost: {Math.round(datos.objetivo * 100)}% (se cambia
        en <strong className="text-texto">Costos</strong>).
      </p>
      {datos.insumos.length === 0 && (
        <Aviso tipo="error">Primero cargá los insumos (pestaña Insumos) para poder armar las recetas.</Aviso>
      )}
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {sinReceta > 0 && (
        <p className="text-sm text-texto-suave">
          {sinReceta} {sinReceta === 1 ? "producto no tiene" : "productos no tienen"} receta todavía.
        </p>
      )}

      {datos.categorias.map((categoria) => {
        const lista = productos.filter((p) => p.categoriaId === categoria.id);
        if (lista.length === 0) return null;
        return (
          <section key={categoria.id} className="panel flex flex-col gap-1 p-4">
            <h2 className="font-titulos font-bold">{categoria.nombre}</h2>
            <ul className="divide-y divide-ki/10">
              {lista.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setAviso(null);
                      setSeleccion({ dueno: { tipo: "producto", id: p.id }, nombre: p.nombre, precio: p.precio });
                    }}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 text-left hover:bg-ki/5"
                  >
                    <span className="min-w-40 flex-1 font-semibold">{p.nombre}</span>
                    <span className="text-sm text-texto-suave tabular-nums">
                      {formatearPrecio(p.precio)}
                      {p.tieneReceta && ` · costo ${formatearPrecio(Math.round(p.costo))}`}
                    </span>
                    {p.tieneReceta && p.foodCost !== null ? (
                      <EtiquetaFoodCost foodCost={p.foodCost} objetivo={datos.objetivo} incompleto={!p.completo} />
                    ) : (
                      <span className="chip bg-tinta/10 text-texto-suave">Sin receta</span>
                    )}
                    {/* Flechita: indica que la fila se toca para abrir la receta */}
                    <ChevronRight size={18} className="text-texto-suave" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {datos.extras.length > 0 && (
        <section className="panel flex flex-col gap-1 p-4">
          <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
            <CirclePlus size={20} className="text-ki" aria-hidden /> Extras
          </h2>
          <ul className="divide-y divide-ki/10">
            {datos.extras.map((extra) => {
              const receta = costoReceta(itemsDe(datos.items, { tipo: "extra", id: extra.id }), costos);
              const tiene = receta.filas.length > 0;
              return (
                <li key={extra.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setAviso(null);
                      setSeleccion({ dueno: { tipo: "extra", id: extra.id }, nombre: extra.nombre, precio: extra.precio });
                    }}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 text-left hover:bg-ki/5"
                  >
                    <span className="min-w-40 flex-1 font-semibold">{extra.nombre}</span>
                    <span className="text-sm text-texto-suave tabular-nums">
                      +{formatearPrecio(extra.precio)}
                      {tiene && ` · costo ${formatearPrecio(Math.round(receta.costo))}`}
                    </span>
                    {tiene && extra.precio > 0 ? (
                      <EtiquetaFoodCost foodCost={receta.costo / extra.precio} objetivo={datos.objetivo} incompleto={!receta.completo} />
                    ) : (
                      <span className="chip bg-tinta/10 text-texto-suave">Sin receta</span>
                    )}
                    {/* Flechita: indica que la fila se toca para abrir la receta */}
                    <ChevronRight size={18} className="text-texto-suave" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function EditorRecetaProducto({
  seleccion,
  insumos,
  items,
  costos,
  objetivo,
  copiables,
  onTerminar,
}: {
  seleccion: Seleccion;
  insumos: Insumo[];
  items: ItemReceta[];
  costos: Map<number, CostoUnitario>;
  objetivo: number;
  copiables: { dueno: DuenoReceta; nombre: string }[];
  onTerminar: (texto: string | null) => void;
}) {
  const [lineas, setLineas] = useState<LineaEditable[]>(() => {
    const actuales = itemsDe(items, seleccion.dueno).map((i) => nuevaLinea(i.insumoId, aTexto(i.cantidad)));
    return actuales.length > 0 ? actuales : [nuevaLinea()];
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const costo = costoLineas(lineas, costos);
  const foodCost = seleccion.precio > 0 ? costo / seleccion.precio : null;
  const sugerido = precioSugerido(costo, objetivo);
  const opciones = insumos.filter((i) => i.activo || lineas.some((l) => l.insumoId === i.id));

  function copiarDe(indice: string) {
    const origen = copiables[Number(indice)];
    if (!origen) return;
    if (lineas.some((l) => l.insumoId !== null) && !window.confirm(`¿Reemplazar lo cargado por la receta de "${origen.nombre}"?`)) {
      return;
    }
    setLineas(itemsDe(items, origen.dueno).map((i) => nuevaLinea(i.insumoId, aTexto(i.cantidad))));
  }

  async function guardar() {
    setError(null);
    const validas = validarLineas(lineas);
    if (typeof validas === "string") return setError(validas);
    setGuardando(true);
    try {
      await guardarReceta(
        seleccion.dueno.tipo === "producto" ? { productoId: seleccion.dueno.id } : { extraId: seleccion.dueno.id },
        validas,
      );
      onTerminar(`Receta de "${seleccion.nombre}" guardada.`);
    } catch {
      setError("No se pudo guardar la receta. Revisá la conexión.");
      setGuardando(false);
    }
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma boton-chico">
          <ArrowLeft size={16} aria-hidden /> Volver
        </button>
        <h2 className="font-titulos text-lg font-bold">
          {seleccion.dueno.tipo === "extra" ? "Extra: " : ""}
          {seleccion.nombre}
        </h2>
        <span className="text-texto-suave">
          {seleccion.dueno.tipo === "extra" ? "+" : ""}
          {formatearPrecio(seleccion.precio)}
        </span>
        {copiables.length > 0 && (
          <select
            value=""
            onChange={(e) => copiarDe(e.target.value)}
            aria-label="Copiar la receta de otro producto"
            className={`${claseCampo} ml-auto text-sm`}
          >
            <option value="">Copiar receta de…</option>
            {copiables.map((c, i) => (
              <option key={`${c.dueno.tipo}-${c.dueno.id}`} value={i}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
      </div>

      <EditorReceta lineas={lineas} opciones={opciones} costos={costos} onCambiar={setLineas} />

      {/* Resultado, calculado mientras se edita */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-tinta/5 bg-hundido/20 p-4 sm:grid-cols-4">
        <Dato titulo="Costo" valor={textoPesos(Math.round(costo))} />
        <div className="flex flex-col gap-1">
          <span className="text-sm text-texto-suave">Food cost</span>
          {foodCost === null ? <span>—</span> : <EtiquetaFoodCost foodCost={foodCost} objetivo={objetivo} />}
        </div>
        <Dato titulo="Margen" valor={formatearPrecio(Math.round(seleccion.precio - costo))} />
        <Dato
          titulo={`Precio para ${Math.round(objetivo * 100)}%`}
          valor={sugerido === null ? "—" : formatearPrecio(sugerido)}
          nota={
            sugerido !== null && foodCost !== null && estadoFoodCost(foodCost, objetivo) !== "bien"
              ? `+${formatearPrecio(sugerido - seleccion.precio)}`
              : undefined
          }
        />
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void guardar()}
          disabled={guardando}
          className="boton boton-principal"
        >
          {guardando ? "Guardando…" : "Guardar receta"}
        </button>
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma">
          Cancelar
        </button>
      </div>
    </div>
  );
}

function Dato({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-texto-suave">{titulo}</span>
      <span className="font-titulos font-bold tabular-nums">{valor}</span>
      {nota && <span className="text-xs text-texto-suave">{nota}</span>}
    </div>
  );
}
