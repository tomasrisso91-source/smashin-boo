import Image from "next/image";
import Link from "next/link";
import { BotonCarrito } from "@/components/carrito/BotonCarrito";
import type { Categoria } from "@/lib/tipos";

/** Encabezado fijo arriba: logo, links a cada categoría y botón "Mi pedido". */
export function Encabezado({ categorias }: { categorias: Categoria[] }) {
  return (
    <header className="sticky top-0 z-20 border-b border-ki/25 bg-fondo/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/img/logo.webp" alt="" width={40} height={40} className="rounded-full" />
          <span className="font-titulos text-lg font-black tracking-widest">
            Smashing<span className="text-ki">Buu</span>
          </span>
        </Link>
        <BotonCarrito />
      </div>

      {/* Categorías: en el celular se deslizan de costado */}
      <nav aria-label="Categorías del menú" className="mx-auto max-w-6xl overflow-x-auto px-5 pb-3">
        <ul className="flex gap-2">
          {categorias.map((categoria) => (
            <li key={categoria.id}>
              <a
                href={`#${categoria.id}`}
                className="block whitespace-nowrap rounded-full border border-white/10 px-4 py-1.5 font-semibold text-texto-suave transition hover:border-ki/50 hover:text-ki"
              >
                {categoria.nombre}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
