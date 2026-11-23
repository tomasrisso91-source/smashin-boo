import Image from "next/image";
import { categorias, productos } from "@/data/menu";
import { formatearPrecio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";

// Página principal: el menú agrupado por categoría.
// Por ahora es solo lectura. El carrito llega en la parte 2 de la etapa 1.
export default function PaginaMenu() {
  const categoriasOrdenadas = [...categorias].sort((a, b) => a.orden - b.orden);

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10">
      <header className="mb-10 flex flex-col items-center gap-3 text-center">
        <Image src="/img/logo.webp" alt="Logo de Smashing Buu" width={120} height={120} priority />
        <h1 className="font-titulos text-3xl font-black tracking-widest drop-shadow-[0_0_10px_rgba(255,197,49,0.5)]">
          Smashing<span className="text-ki">Buu</span>
        </h1>
        <p className="text-texto-suave">Smash burgers con poder Saiyajin · Carmen de Areco · 20 a 00 hs</p>
      </header>

      {categoriasOrdenadas.map((categoria) => {
        const productosDeCategoria = productos.filter((p) => p.categoriaId === categoria.id);
        if (productosDeCategoria.length === 0) return null;

        return (
          <section key={categoria.id} id={categoria.id} className="mb-12">
            <h2 className="mb-5 font-titulos text-xl font-bold text-ki">{categoria.nombre}</h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {productosDeCategoria.map((producto) => (
                <TarjetaProducto key={producto.id} producto={producto} />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}

function TarjetaProducto({ producto }: { producto: Producto }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-ki/25 bg-white/5 backdrop-blur">
      <div className="relative aspect-[4/3] bg-fondo-2">
        <Image
          src={producto.imagen}
          alt={producto.nombre}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-titulos text-lg font-bold">{producto.nombre}</h3>
        <p className="flex-1 text-texto-suave">{producto.descripcion}</p>
        <div className="flex items-center justify-between pt-2">
          <span className="font-titulos text-xl font-bold text-ki">{formatearPrecio(producto.precio)}</span>
          {!producto.disponible && <span className="text-sm text-rosa">Agotado</span>}
        </div>
      </div>
    </article>
  );
}
