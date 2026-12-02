import type { Metadata } from "next";
import { Orbitron, Rajdhani } from "next/font/google";
import { BarraPedidoMovil } from "@/components/carrito/BarraPedidoMovil";
import { PanelCarrito } from "@/components/carrito/PanelCarrito";
import { ProveedorPanelCarrito } from "@/components/carrito/PanelCarritoContexto";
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

export const metadata: Metadata = {
  // Dirección pública del sitio: se usa para armar los links de las vistas previas
  // (cuando se comparte la tienda por WhatsApp o Instagram).
  metadataBase: new URL(process.env.NEXT_PUBLIC_URL_SITIO ?? "http://localhost:3000"),
  title: "Smashing Buu — Smash Burgers",
  description:
    "Smash burgers con poder Saiyajin en Carmen de Areco. Pedí online: delivery y take away de 20 a 00 hs.",
  icons: { icon: "/img/logo.webp" },
  openGraph: {
    title: "Smashing Buu — Smash Burgers",
    description: "Pedí tus smash burgers online. Delivery y take away en Carmen de Areco.",
    images: ["/img/logo.webp"],
    locale: "es_AR",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${orbitron.variable} ${rajdhani.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* El panel "Mi pedido" está disponible en todas las páginas */}
        <ProveedorPanelCarrito>
          {children}
          <PanelCarrito />
          <BarraPedidoMovil />
        </ProveedorPanelCarrito>
      </body>
    </html>
  );
}
