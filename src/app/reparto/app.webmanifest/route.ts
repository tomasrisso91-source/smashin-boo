import { manifiestoPersonal, responderManifiesto } from "@/lib/manifiesto-personal";

// Acceso directo del repartidor (lo pide app/reparto/page.tsx). Detalle en lib/manifiesto-personal.ts.
export function GET() {
  return responderManifiesto(
    manifiestoPersonal({
      carpeta: "reparto",
      nombre: "Reparto Smashing Buu",
      nombreCorto: "Reparto",
      descripcion: "Los pedidos que te asigna la cocina de Smashing Buu.",
      alcance: "/reparto",
      orientacion: "portrait",
    }),
  );
}
