import type { Metadata } from "next";
import Link from "next/link";

// Página para direcciones que no existen (error 404).
// Next.js le avisa a Google que no la guarde (noindex).
export const metadata: Metadata = {
  title: "Página no encontrada — Smashing Buu",
};

export default function PaginaNoEncontrada() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-5 py-16 text-center">
      <p className="font-titulos text-6xl font-black text-ki">404</p>
      <h1 className="font-titulos text-xl font-bold">Esta página no existe</h1>
      <p className="text-texto-suave">Capaz el link estaba mal escrito. Las hamburguesas siguen donde siempre.</p>
      {/* El div evita el margin-top:auto de .producto__boton (lo pega al fondo de la pantalla). */}
      <div className="w-full">
        <Link href="/" className="producto__boton block w-full">
          Ver el menú
        </Link>
      </div>
    </main>
  );
}
