import { manifiestoPersonal, responderManifiesto } from "@/lib/manifiesto-personal";

// Acceso directo del personal (lo piden app/cocina/page.tsx y app/admin/page.tsx).
// Abre la cocina; el admin y el encargado pasan a /admin sin salir de la app.
// Detalle en lib/manifiesto-personal.ts.
export function GET() {
  return responderManifiesto(
    manifiestoPersonal({
      carpeta: "cocina",
      nombre: "Cocina Smashing Buu",
      nombreCorto: "Cocina",
      descripcion: "Pedidos en tiempo real y administración de Smashing Buu.",
      alcance: "/",
      orientacion: "any", // en la tablet de la cocina se usa acostada
    }),
  );
}
