import type { Metadata } from "next";
import Link from "next/link";
import { ResumenPedido } from "@/components/checkout/ResumenPedido";

export const metadata: Metadata = {
  title: "Confirmar pedido — Smashing Buu",
};

// Página de checkout.
// Por ahora muestra el resumen del pedido. En el próximo paso se suma el formulario:
// datos del cliente, delivery/take away, horario y forma de pago.
export default function PaginaCheckout() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Link href="/" className="text-texto-suave hover:text-ki">
        ← Volver al menú
      </Link>
      <h1 className="mt-4 mb-6 font-titulos text-2xl font-black">Tu pedido</h1>
      <ResumenPedido />
    </main>
  );
}
