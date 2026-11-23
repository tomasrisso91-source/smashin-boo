import Image from "next/image";
import { Encabezado } from "@/components/Encabezado";
import { GrillaProductos } from "@/components/menu/GrillaProductos";
import { categorias, productos } from "@/data/menu";

// Página principal: el menú agrupado por categoría.
// Esta parte se arma en el servidor; lo interactivo (ventana del producto, carrito)
// está en componentes "use client" dentro de src/components.
export default function PaginaMenu() {
  const categoriasOrdenadas = [...categorias].sort((a, b) => a.orden - b.orden);

  return (
    <>
      <Encabezado categorias={categoriasOrdenadas} />

      <main className="mx-auto w-full max-w-6xl px-5 pt-10 pb-28 md:pb-16">
        <section className="mb-12 flex flex-col items-center gap-3 text-center">
          <Image src="/img/logo.webp" alt="Logo de Smashing Buu" width={140} height={140} priority />
          <h1 className="font-titulos text-2xl font-black sm:text-3xl">Smash burgers con poder Saiyajin</h1>
          <p className="text-texto-suave">
            Delivery gratis y take away · 📍 Carmen de Areco · 🕗 20 a 00 hs
          </p>
        </section>

        {categoriasOrdenadas.map((categoria) => {
          const productosDeCategoria = productos.filter((p) => p.categoriaId === categoria.id);
          if (productosDeCategoria.length === 0) return null;

          return (
            <section key={categoria.id} id={categoria.id} className="mb-12">
              <h2 className="mb-5 font-titulos text-xl font-bold text-ki">{categoria.nombre}</h2>
              <GrillaProductos productos={productosDeCategoria} />
            </section>
          );
        })}
      </main>

      <footer className="border-t border-white/10 py-8 text-center text-texto-suave">
        <p>📍 Larrea 959, Carmen de Areco · 🕗 Todos los días de 20 a 00 hs</p>
        <p className="mt-2 flex justify-center gap-4">
          <a href="https://wa.me/542273421475" target="_blank" rel="noopener" className="hover:text-ki">
            💬 WhatsApp
          </a>
          <a href="https://www.instagram.com/smashingbuu_/" target="_blank" rel="noopener" className="hover:text-ki">
            📸 @smashingbuu_
          </a>
        </p>
      </footer>
    </>
  );
}
