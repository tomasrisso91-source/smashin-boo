import type { Metadata } from "next";
import { DestinoAccesoDirecto } from "@/components/personal/DestinoAccesoDirecto";
import { GUIA_COCINA, GUIA_IMPRESION_DIRECTA, GUIA_IMPRESORA, GUIA_REPARTO } from "@/components/personal/guias";
import { PasosGuia } from "@/components/personal/PasosGuia";

// Hoja para imprimir y pegar en la cocina: los mismos pasos del botón "¿Cómo se usa?".
// Al imprimir (Ctrl + P) sale en blanco y negro para ahorrar tinta.

export const metadata: Metadata = {
  title: "Guía del personal — Smashing Buu",
  robots: { index: false, follow: false },
};

export default function PaginaGuia() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 print:max-w-none print:gap-5 print:bg-white print:p-0 print:text-black print:[&_*]:border-black/30 print:[&_*]:bg-white print:[&_*]:text-black">
      <header className="flex flex-col gap-1">
        <h1 className="font-titulos text-2xl font-black text-ki">Guía del personal</h1>
        <p className="text-texto-suave print:hidden">Para imprimir: Ctrl + P (en el celular, Compartir → Imprimir).</p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-titulos text-xl font-bold">Cocina (tablet)</h2>
        <PasosGuia pasos={GUIA_COCINA} />
      </section>

      <section className="flex flex-col gap-3 print:break-inside-avoid">
        <h2 className="font-titulos text-xl font-bold">Reparto (celular)</h2>
        <PasosGuia pasos={GUIA_REPARTO} />
      </section>

      <section className="flex flex-col gap-3 print:break-before-page">
        <h2 className="font-titulos text-xl font-bold">Configurar la impresora térmica (una sola vez)</h2>
        <p className="text-sm text-texto-suave">
          En la compu de la cocina. Si el ticket sale bien pero después tira papel en blanco (como si fuera una hoja A4),
          es esto.
        </p>
        <PasosGuia pasos={GUIA_IMPRESORA} />
      </section>

      <section className="flex flex-col gap-3 print:break-inside-avoid">
        <h2 className="font-titulos text-xl font-bold">Imprimir sin el cartel de Chrome (opcional)</h2>
        <p className="text-sm text-texto-suave">
          Con este acceso directo la comanda sale sola apenas se acepta el pedido, sin tocar nada en el cartel de impresión.
        </p>
        <PasosGuia pasos={GUIA_IMPRESION_DIRECTA} />
        <DestinoAccesoDirecto />
      </section>
    </main>
  );
}
