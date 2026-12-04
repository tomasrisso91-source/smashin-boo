"use client";

import { useState, type SubmitEvent } from "react";
import { ArrowLeft, Camera, ImageOff, Trash2 } from "lucide-react";
import { soloNumeros } from "@/lib/checkout";
import { aSlug, prepararFoto } from "@/lib/fotos";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { CategoriaAdmin } from "./AdminProductos";
import { Aviso, Campo, claseCampo } from "./campos";

// Formulario para crear o editar un producto (con foto).

export interface ProductoAdmin {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria_id: string;
  imagen: string;
  disponible: boolean;
  orden: number;
  /** Agotado automático: a algún insumo de la receta no le alcanza el stock (lo marca la base). */
  agotado_por_stock?: boolean;
}

interface Props {
  /** null = producto nuevo. */
  producto: ProductoAdmin | null;
  categorias: CategoriaAdmin[];
  idsExistentes: string[];
  /** Vuelve a la lista. texto = mensaje de "guardado" (null si se canceló). */
  onTerminar: (texto: string | null) => void;
  /** false = encargado: puede editar, pero no subir fotos ni borrar (la base tampoco lo deja). */
  esAdmin?: boolean;
}

export function EditorProducto({ producto, categorias, idsExistentes, onTerminar, esAdmin = true }: Props) {
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(producto?.descripcion ?? "");
  const [precio, setPrecio] = useState(producto ? String(producto.precio) : "");
  const [categoriaId, setCategoriaId] = useState(producto?.categoria_id ?? categorias[0]?.id ?? "");
  const [orden, setOrden] = useState(producto ? String(producto.orden) : "100");
  const [disponible, setDisponible] = useState(producto?.disponible ?? true);
  const [imagen, setImagen] = useState(producto?.imagen ?? "");
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Id nuevo a partir del nombre, sin repetir uno existente. */
  function idNuevo(): string {
    const base = aSlug(nombre) || "producto";
    let id = base;
    for (let n = 2; idsExistentes.includes(id); n++) id = `${base}-${n}`;
    return id;
  }

  async function subirFoto(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setSubiendo(true);
    try {
      const foto = await prepararFoto(archivo);
      const ruta = `${producto?.id ?? (aSlug(nombre) || "producto")}-${Date.now()}.webp`;
      const almacen = supabaseNavegador().storage.from("productos");
      const { error } = await almacen.upload(ruta, foto, { contentType: "image/webp" });
      if (error) throw error;
      setImagen(almacen.getPublicUrl(ruta).data.publicUrl);
    } catch {
      setError("No se pudo subir la foto. Probá con otra (JPG, PNG o WebP).");
    } finally {
      setSubiendo(false);
    }
  }

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    const precioNumero = Number(soloNumeros(precio));
    if (nombre.trim().length < 2) return setError("Escribí el nombre del producto.");
    if (soloNumeros(precio) === "") return setError("Escribí el precio (solo números).");
    if (!imagen) return setError("Subí una foto del producto.");

    const fila = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      precio: precioNumero,
      categoria_id: categoriaId,
      orden: Number(soloNumeros(orden) || "0"),
      disponible,
      imagen,
    };

    setGuardando(true);
    const supabase = supabaseNavegador();
    const { error } = producto
      ? await supabase.from("productos").update(fila).eq("id", producto.id)
      : await supabase.from("productos").insert({ id: idNuevo(), ...fila });
    setGuardando(false);

    if (error) return setError("No se pudo guardar. Revisá los datos y la conexión.");
    void refrescarTienda();
    onTerminar(`"${fila.nombre}" guardado. Ya se ve en la tienda.`);
  }

  async function borrar() {
    if (!producto) return;
    if (!window.confirm(`¿Borrar "${producto.nombre}" del menú? No se puede deshacer (los pedidos viejos no cambian).`)) return;
    setGuardando(true);
    const { error } = await supabaseNavegador().from("productos").delete().eq("id", producto.id);
    setGuardando(false);
    if (error) return setError("No se pudo borrar. Probá marcarlo como agotado.");
    void refrescarTienda();
    onTerminar(`"${producto.nombre}" borrado del menú.`);
  }

  return (
    <form onSubmit={guardar} className="panel flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-titulos text-lg font-bold">{producto ? `Editar: ${producto.nombre}` : "Nuevo producto"}</h2>
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma boton-chico">
          <ArrowLeft size={16} aria-hidden /> Volver
        </button>
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div className="flex flex-col gap-2">
          {imagen ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa del panel
            <img src={imagen} alt="Foto del producto" className="aspect-square w-40 rounded-xl object-cover" />
          ) : (
            <div className="flex aspect-square w-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ki/40 text-sm text-texto-suave">
              <ImageOff size={24} aria-hidden />
              Sin foto
            </div>
          )}
          {esAdmin && (
          // Es un <label> con el campo de archivo escondido adentro: tocarlo abre el selector de fotos.
          <label className="boton boton-borde boton-chico w-40">
            <Camera size={16} aria-hidden />
            {subiendo ? "Subiendo…" : imagen ? "Cambiar foto" : "Subir foto"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={subiendo}
              onChange={(e) => void subirFoto(e.target.files?.[0])}
            />
          </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Precio ($)">
            <input inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value)} className={claseCampo} />
          </Campo>
          <div className="sm:col-span-2">
            <Campo etiqueta="Descripción">
              <textarea
                rows={2}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                maxLength={200}
                className={`${claseCampo} resize-none`}
              />
            </Campo>
          </div>
          <Campo etiqueta="Categoría">
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className={claseCampo}>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Orden en el menú" ayuda="Menor = más arriba">
            <input inputMode="numeric" value={orden} onChange={(e) => setOrden(e.target.value)} className={claseCampo} />
          </Campo>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" checked={disponible} onChange={(e) => setDisponible(e.target.checked)} className="size-5" />
            A la venta (si lo destildás, aparece como agotado)
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={guardando || subiendo}
          className="boton boton-principal"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        {producto && esAdmin && (
          <button
            type="button"
            disabled={guardando}
            onClick={() => void borrar()}
            className="boton boton-peligro ml-auto"
          >
            <Trash2 size={18} aria-hidden /> Borrar producto
          </button>
        )}
      </div>
    </form>
  );
}
