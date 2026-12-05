"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import { ArrowLeft, Camera, ImageOff, Minus, Plus, Trash2 } from "lucide-react";
import { soloNumeros } from "@/lib/checkout";
import { formatearPrecio } from "@/lib/formato";
import { aSlug, avisosFoto, prepararFoto, type DatosFoto } from "@/lib/fotos";
import { VistaPreviaFoto } from "./VistaPreviaFoto";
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
  /** Todos los productos: para elegir qué trae un combo. */
  productos?: ProductoAdmin[];
  /** Vuelve a la lista. texto = mensaje de "guardado" (null si se canceló). */
  onTerminar: (texto: string | null) => void;
  /** false = encargado: puede editar, pero no subir fotos ni borrar (la base tampoco lo deja). */
  esAdmin?: boolean;
}

/** Categoría de los combos (0021_combos.sql): un producto con precio cerrado que trae otros. */
const CATEGORIA_COMBOS = "combos";

export function EditorProducto({ producto, categorias, idsExistentes, productos = [], onTerminar, esAdmin = true }: Props) {
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(producto?.descripcion ?? "");
  const [precio, setPrecio] = useState(producto ? String(producto.precio) : "");
  const [categoriaId, setCategoriaId] = useState(producto?.categoria_id ?? categorias[0]?.id ?? "");
  const [orden, setOrden] = useState(producto ? String(producto.orden) : "100");
  const [disponible, setDisponible] = useState(producto?.disponible ?? true);
  const [imagen, setImagen] = useState(producto?.imagen ?? "");
  const [subiendo, setSubiendo] = useState(false);
  /** Datos de la foto recién subida (para los avisos: chica, vertical, bebida con fondo). */
  const [datosFoto, setDatosFoto] = useState<DatosFoto | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Solo los combos: id de producto → cuántos trae. */
  const [incluye, setIncluye] = useState<Record<string, number>>({});
  const esCombo = categoriaId === CATEGORIA_COMBOS;

  // Si se edita un combo, se trae lo que tiene cargado.
  useEffect(() => {
    if (!producto || producto.categoria_id !== CATEGORIA_COMBOS) return;
    let activo = true;
    void supabaseNavegador()
      .from("combo_items")
      .select("producto_id, cantidad")
      .eq("combo_id", producto.id)
      .then(({ data }) => {
        if (activo && data) setIncluye(Object.fromEntries(data.map((f) => [f.producto_id as string, f.cantidad as number])));
      });
    return () => {
      activo = false;
    };
  }, [producto]);

  const paraElegir = productos.filter((p) => p.categoria_id !== CATEGORIA_COMBOS && p.id !== producto?.id);
  const precioSuelto = paraElegir.reduce((suma, p) => suma + p.precio * (incluye[p.id] ?? 0), 0);

  function cambiarCantidad(id: string, cantidad: number) {
    setIncluye((actual) => {
      const nuevo = { ...actual };
      if (cantidad <= 0) delete nuevo[id];
      else nuevo[id] = Math.min(cantidad, 10);
      return nuevo;
    });
  }

  /** Reemplaza lo que trae el combo por lo elegido. */
  async function guardarCombo(comboId: string): Promise<boolean> {
    const supabase = supabaseNavegador();
    const { error: errorBorrar } = await supabase.from("combo_items").delete().eq("combo_id", comboId);
    if (errorBorrar) return false;
    const filas = Object.entries(incluye).map(([productoId, cantidad]) => ({ combo_id: comboId, producto_id: productoId, cantidad }));
    if (filas.length === 0) return true;
    const { error: errorInsertar } = await supabase.from("combo_items").insert(filas);
    return !errorInsertar;
  }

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
      const { error } = await almacen.upload(ruta, foto.archivo, { contentType: "image/webp" });
      if (error) throw error;
      setImagen(almacen.getPublicUrl(ruta).data.publicUrl);
      setDatosFoto(foto.datos);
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
    if (esCombo && esAdmin && Object.keys(incluye).length === 0) return setError("Elegí qué trae el combo.");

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
    const id = producto?.id ?? idNuevo();
    const { error } = producto
      ? await supabase.from("productos").update(fila).eq("id", id)
      : await supabase.from("productos").insert({ id, ...fila });
    if (error) {
      setGuardando(false);
      return setError("No se pudo guardar. Revisá los datos y la conexión.");
    }
    if (esCombo && esAdmin && !(await guardarCombo(id))) {
      setGuardando(false);
      return setError(
        "Se guardó el producto, pero no lo que trae el combo. ¿Ya se corrió supabase/migrations/0021_combos.sql? Probá guardar de nuevo.",
      );
    }
    setGuardando(false);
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

      {imagen && (
        <VistaPreviaFoto
          imagen={imagen}
          categoriaId={categoriaId}
          avisos={datosFoto ? avisosFoto(datosFoto, categoriaId) : []}
        />
      )}

      {esCombo && esAdmin && (
        <section className="flex flex-col gap-3 rounded-xl border border-ki/30 p-4">
          <div>
            <h3 className="font-titulos font-bold">Qué trae el combo</h3>
            <p className="text-sm text-texto-suave">
              El stock descuenta la receta de cada cosa que trae, y si algo se agota, el combo también. En la comanda sale
              con lo que trae, así la cocina sabe qué armar.
            </p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {paraElegir.map((p) => {
              const cantidad = incluye[p.id] ?? 0;
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-3 rounded-lg border p-2 ${cantidad > 0 ? "border-ki/60 bg-ki/10" : "border-white/10"}`}
                >
                  <span className="flex-1">
                    <span className="font-semibold">{p.nombre}</span>
                    <span className="block text-sm text-texto-suave">{formatearPrecio(p.precio)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => cambiarCantidad(p.id, cantidad - 1)}
                    disabled={cantidad === 0}
                    className="boton boton-borde boton-icono"
                    aria-label={`Uno menos de ${p.nombre}`}
                  >
                    <Minus size={16} aria-hidden />
                  </button>
                  <span className="w-5 text-center font-bold tabular-nums">{cantidad}</span>
                  <button
                    type="button"
                    onClick={() => cambiarCantidad(p.id, cantidad + 1)}
                    className="boton boton-borde boton-icono"
                    aria-label={`Uno más de ${p.nombre}`}
                  >
                    <Plus size={16} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          {precioSuelto > 0 && (
            <p className="text-sm">
              Todo suelto: <strong>{formatearPrecio(precioSuelto)}</strong>
              {Number(soloNumeros(precio)) > 0 && Number(soloNumeros(precio)) < precioSuelto && (
                <>
                  {" "}
                  · El cliente ahorra{" "}
                  <strong className="text-green-300">{formatearPrecio(precioSuelto - Number(soloNumeros(precio)))}</strong>{" "}
                  (se muestra en la tienda)
                </>
              )}
            </p>
          )}
        </section>
      )}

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
