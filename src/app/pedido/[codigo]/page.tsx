import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EstadoPedidoCliente } from "@/components/seguimiento/EstadoPedidoCliente";
import { leerSeguimiento } from "@/lib/seguimiento-db";

export const metadata: Metadata = {
  title: "Tu pedido — Smashing Buu",
  // Es la página privada de un cliente: que no aparezca en Google.
  robots: { index: false, follow: false },
};

// Seguimiento del pedido: /pedido/<código secreto>.
// El link le llega al cliente en la pantalla de "pedido confirmado" y en el WhatsApp.
// La parte que lee el pedido va dentro de <Suspense> (regla de Next.js para datos al momento).
export default function PaginaSeguimiento({ params }: PageProps<"/pedido/[codigo]">) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-5 py-8">
      <Link href="/" className="flex items-center gap-3 self-start">
        <Image src="/img/logo.webp" alt="" width={44} height={44} />
        <span className="font-titulos text-lg font-black">
          Smashing<span className="text-rosa">Buu</span>
        </span>
      </Link>
      <Suspense fallback={<p className="py-10 text-center text-texto-suave">Buscando tu pedido…</p>}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const pedido = await leerSeguimiento(codigo);
  if (!pedido) {
    return (
      <section className="rounded-2xl border border-rosa/50 bg-rosa/10 p-5 text-center">
        <h1 className="font-titulos text-xl font-black">No encontramos el pedido</h1>
        <p className="mt-2 text-texto-suave">Revisá que el link esté completo, o escribinos por WhatsApp.</p>
      </section>
    );
  }
  return <EstadoPedidoCliente pedido={pedido} />;
}
