import type { MetadataRoute } from "next";

// "Manifiesto" de la tienda: le dice al celular cómo mostrarla si el cliente la instala
// (Chrome → "Agregar a la pantalla principal"). Queda un ícono como el de una app, que abre
// la tienda a pantalla completa, sin la barra del navegador. Next.js lo sirve en /manifest.webmanifest.
// Colores de la marca (los de globals.css): acá van escritos porque no se leen hojas de estilo.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smashing Buu — Smash Burgers",
    short_name: "Smashing Buu",
    description: "Pedí tus smash burgers online. Delivery y take away en Carmen de Areco.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#05060f",
    theme_color: "#05060f",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
