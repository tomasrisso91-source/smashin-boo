"use client"; // Las páginas de error tienen que ser componentes del navegador (regla de Next.js).

import Link from "next/link";
import { useEffect } from "react";

// Se muestra si algo falla al armar una página (por ejemplo, si Supabase no responde
// al cargar el menú). Reemplaza a la pantalla genérica de Next.js, que está en inglés.
//
// No lleva el link de WhatsApp: el número está en la base de datos, que puede ser
// justamente lo que está fallando.
export default function PaginaError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Queda en la consola del navegador (y en los registros del servidor) para poder revisarlo.
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-5 py-16 text-center">
      <p className="font-titulos text-5xl font-black text-ki">¡Ups!</p>
      <h1 className="font-titulos text-xl font-bold">Algo no cargó bien</h1>
      <p className="text-texto-suave">
        Puede ser la conexión o un problema nuestro por un momento. Probá de nuevo; si sigue igual, esperá un ratito.
      </p>
      {/* El div evita el margin-top:auto de .producto__boton (lo pega al fondo de la pantalla). */}
      <div className="w-full">
        <button type="button" onClick={retry} className="producto__boton w-full">
          Probar de nuevo
        </button>
      </div>
      <Link href="/" className="font-semibold text-ki hover:underline">
        Volver al menú
      </Link>
    </main>
  );
}
