import type { Metadata, Viewport } from "next";
import { Inter, Orbitron, Rajdhani } from "next/font/google";
import "./globals.css";
import "./estilos-marca.css";

// Las fuentes se descargan al compilar y se sirven desde nuestro propio dominio.
const orbitron = Orbitron({
  variable: "--fuente-orbitron",
  subsets: ["latin"],
  weight: ["500", "700", "900"],
});

const rajdhani = Rajdhani({
  variable: "--fuente-rajdhani",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Inter: letra para leer (ingredientes, precios y formularios). Ver --fuente-lectura en estilos-marca.css.
const inter = Inter({
  variable: "--fuente-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Dirección pública del sitio: se usa para armar los links de las vistas previas
  // (cuando se comparte la tienda por WhatsApp o Instagram).
  metadataBase: new URL(process.env.NEXT_PUBLIC_URL_SITIO ?? "http://localhost:3000"),
  title: "Smashing Buu — Smash Burgers",
  description:
    "Smash burgers con poder Saiyajin en Carmen de Areco. Pedí online: delivery y take away.",
  icons: { icon: "/img/logo.webp" },
  openGraph: {
    title: "Smashing Buu — Smash Burgers",
    description: "Pedí tus smash burgers online. Delivery y take away en Carmen de Areco.",
    // La imagen de la vista previa la arma src/app/opengraph-image.tsx (1200 × 630).
    locale: "es_AR",
    type: "website",
  },
};

// Color de la barra de arriba del celular (el fondo de la marca), también con la tienda instalada.
// Sigue al modo del dispositivo: igual a --fondo de globals.css en cada modo.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05060f" },
    { media: "(prefers-color-scheme: light)", color: "#faf6ee" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${orbitron.variable} ${rajdhani.variable} ${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
