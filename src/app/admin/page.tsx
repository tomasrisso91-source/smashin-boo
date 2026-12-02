import type { Metadata } from "next";
import { PanelAdmin } from "@/components/admin/PanelAdmin";

export const metadata: Metadata = {
  title: "Administración — Smashing Buu",
  robots: { index: false, follow: false },
};

// Administración (/admin): datos del local, productos y extras. Solo usuarios admin.
// Todo pasa en el navegador (ver components/admin/PanelAdmin.tsx); los permisos
// los controla la base de datos (RLS, función es_admin()).
export default function PaginaAdmin() {
  return <PanelAdmin />;
}
