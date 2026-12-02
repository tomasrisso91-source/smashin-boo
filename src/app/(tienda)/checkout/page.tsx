import type { Metadata } from "next";
import Link from "next/link";
import { FormularioCheckout } from "@/components/checkout/FormularioCheckout";
import { obtenerConfiguracion } from "@/lib/configuracion-db";

export const metadata: Metadata = {
  title: "Confirmar pedido — Smashing Buu",
};

// Página de checkout: resumen + datos del cliente, entrega, horario y forma de pago.
// El pedido se guarda en Supabase y aparece en el panel de cocina (/cocina).
export default async function PaginaCheckout() {
  const config = await obtenerConfiguracion();
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Link href="/" className="text-texto-suave hover:text-ki">
        ← Volver al menú
      </Link>
      <h1 className="mt-4 mb-6 font-titulos text-2xl font-black">Confirmar pedido</h1>
      <FormularioCheckout config={config} />
    </main>
  );
}
