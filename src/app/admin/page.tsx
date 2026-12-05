import type { Metadata } from "next";
import { PanelAdmin } from "@/components/admin/PanelAdmin";

export const metadata: Metadata = {
  title: "Administración — Smashing Buu",
  robots: { index: false, follow: false },
  // Desde acá también se instala el acceso directo "Cocina" (abre la cocina; de ahí se pasa a /admin).
  manifest: "/cocina/app.webmanifest",
  appleWebApp: { capable: true, title: "Cocina" },
  icons: { icon: "/img/logo.webp", apple: "/cocina/icono-192.png" },
};

// Administración (/admin): datos del local, productos y extras. Solo usuarios admin.
// Todo pasa en el navegador (ver components/admin/PanelAdmin.tsx); los permisos
// los controla la base de datos (RLS, función es_admin()).
export default function PaginaAdmin() {
  return <PanelAdmin />;
}
