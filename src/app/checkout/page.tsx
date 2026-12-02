import type { Metadata } from "next";
import Link from "next/link";
import { FormularioCheckout } from "@/components/checkout/FormularioCheckout";

export const metadata: Metadata = {
  title: "Confirmar pedido — Smashing Buu",
};

// Página de checkout: resumen + datos del cliente, entrega, horario y forma de pago.
// Por ahora el pedido se envía por WhatsApp; cuando conectemos Supabase
// también se va a guardar y a aparecer en el panel de cocina.
export default function PaginaCheckout() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Link href="/" className="text-texto-suave hover:text-ki">
        ← Volver al menú
      </Link>
      <h1 className="mt-4 mb-6 font-titulos text-2xl font-black">Confirmar pedido</h1>
      <FormularioCheckout />
    </main>
  );
}
