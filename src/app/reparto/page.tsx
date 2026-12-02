import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioPin } from "@/components/reparto/FormularioPin";
import { ListaReparto } from "@/components/reparto/ListaReparto";
import { datosDelRepartidor } from "@/lib/reparto/datos";
import { repartidorActual } from "@/lib/reparto/sesion";

export const metadata: Metadata = {
  title: "Reparto — Smashing Buu",
  robots: { index: false, follow: false },
};

// Pantalla del repartidor (/reparto), pensada para el celular.
// Sin sesión: pide el PIN. Con sesión: sus pedidos asignados.
// Lee la cookie de sesión, por eso va dentro de <Suspense> (regla de Next.js).
export default function PaginaReparto() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-6">
      <Suspense fallback={<p className="py-10 text-center text-texto-suave">Cargando…</p>}>
        <ContenidoReparto />
      </Suspense>
    </main>
  );
}

async function ContenidoReparto() {
  const repartidor = await repartidorActual();
  if (!repartidor) return <FormularioPin />;

  const datos = await datosDelRepartidor(repartidor.id);
  return <ListaReparto nombre={repartidor.nombre} datos={datos} />;
}
