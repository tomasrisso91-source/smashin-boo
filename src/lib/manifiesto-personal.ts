// "Manifiestos" de las apps del personal: es lo que hace que, al tocar en Chrome
// "Agregar a la pantalla principal" o "Instalar app", quede un ícono propio que abre
// directo su pantalla, sin la barra del navegador. Hay dos:
//   - Reparto (app/reparto/app.webmanifest): ícono amarillo, abre /reparto.
//   - Cocina  (app/cocina/app.webmanifest):  ícono rosa, abre /cocina. El admin y el
//     encargado pasan a /admin desde ahí, en la misma ventana (por eso su "scope" es "/").
// La tienda de los clientes tiene el suyo (app/manifest.ts).
// Cada una tiene su propio "id": el celular las trata como apps distintas.

import type { MetadataRoute } from "next";

interface AppPersonal {
  /** Carpeta de la app: "reparto" o "cocina" (de ahí salen la dirección y los íconos). */
  carpeta: "reparto" | "cocina";
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  /** Hasta dónde se queda dentro de la app; lo de afuera se abre en el navegador. */
  alcance: string;
  orientacion: "portrait" | "any";
}

export function manifiestoPersonal(app: AppPersonal): MetadataRoute.Manifest {
  const icono = (lado: number) => `/${app.carpeta}/icono-${lado}.png`;
  return {
    id: `/${app.carpeta}`,
    name: app.nombre,
    short_name: app.nombreCorto,
    description: app.descripcion,
    lang: "es-AR",
    start_url: `/${app.carpeta}`,
    scope: app.alcance,
    display: "standalone",
    orientation: app.orientacion,
    // Colores de la marca (los de globals.css), escritos acá porque no se leen hojas de estilo.
    background_color: "#05060f",
    theme_color: "#05060f",
    icons: [
      { src: icono(192), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icono(512), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icono(512), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

/** Respuesta con el tipo que esperan los navegadores para un manifiesto. */
export function responderManifiesto(manifiesto: MetadataRoute.Manifest): Response {
  return Response.json(manifiesto, { headers: { "Content-Type": "application/manifest+json" } });
}
