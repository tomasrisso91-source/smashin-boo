"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PuertaPersonal } from "@/components/personal/PuertaPersonal";
import { contarAlertasSinVer } from "@/lib/alertas-datos";
import { AdminAlertas } from "./AdminAlertas";
import { AdminCierre } from "./AdminCierre";
import { AdminCostos } from "./AdminCostos";
import { AdminExtras } from "./AdminExtras";
import { AdminGastos } from "./AdminGastos";
import { AdminInsumos } from "./AdminInsumos";
import { AdminLocal } from "./AdminLocal";
import { AdminMetricas } from "./AdminMetricas";
import { AdminProductos } from "./AdminProductos";
import { AdminRecetas } from "./AdminRecetas";
import { AdminStock } from "./AdminStock";

// Administración (/admin): solo para usuarios con rol "admin".
// Pestañas: alertas (la primera: lo que hay que mirar hoy); métricas de ventas; gastos y ganancia; cierre de caja de cada noche; stock; costos, recetas e insumos; productos, extras y datos del local.

const PESTANAS = [
  { id: "alertas", titulo: "🔔 Alertas" },
  { id: "metricas", titulo: "📊 Métricas" },
  { id: "gastos", titulo: "💵 Gastos" },
  { id: "cierre", titulo: "🧾 Cierre" },
  { id: "stock", titulo: "📦 Stock" },
  { id: "costos", titulo: "💰 Costos" },
  { id: "recetas", titulo: "📋 Recetas" },
  { id: "insumos", titulo: "🥩 Insumos" },
  { id: "productos", titulo: "🍔 Productos" },
  { id: "extras", titulo: "➕ Extras" },
  { id: "local", titulo: "🏪 Local" },
] as const;

type Pestana = (typeof PESTANAS)[number]["id"];

export function PanelAdmin() {
  const [pestana, setPestana] = useState<Pestana>("alertas");
  // Avisos abiertos sin ver (el numerito de la pestaña). null = todavía no se corrió el SQL.
  const [sinVer, setSinVer] = useState<number | null>(null);

  useEffect(() => {
    const actualizar = async () => setSinVer(await contarAlertasSinVer());
    const primera = window.setTimeout(() => void actualizar(), 0);
    const intervalo = window.setInterval(() => void actualizar(), 60_000);
    return () => {
      window.clearTimeout(primera);
      window.clearInterval(intervalo);
    };
  }, []);

  return (
    <PuertaPersonal titulo="Administración" soloAdmin>
      {(sesion) => (
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ki/25 bg-fondo/90 px-4 py-3 backdrop-blur">
            <h1 className="font-titulos text-lg font-black text-ki">Administración</h1>
            <nav className="flex flex-wrap gap-1" aria-label="Secciones">
              {PESTANAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPestana(p.id)}
                  aria-current={pestana === p.id ? "page" : undefined}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                    pestana === p.id ? "bg-ki text-fondo" : "border border-ki/30 hover:bg-ki/10"
                  }`}
                >
                  {p.titulo}
                  {p.id === "alertas" && !!sinVer && (
                    <span className="ml-1.5 rounded-full bg-rosa px-1.5 text-xs font-bold text-white" aria-label={`${sinVer} sin ver`}>
                      {sinVer}
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <Link href="/cocina" className="ml-auto rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10">
              🍳 Cocina
            </Link>
            <span className="text-texto-suave">{sesion.nombre}</span>
            <button
              type="button"
              onClick={sesion.salir}
              className="rounded-lg border border-ki/30 px-3 py-1 hover:bg-ki/10"
            >
              Salir
            </button>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 p-4">
            {pestana === "alertas" && <AdminAlertas onCambioSinVer={setSinVer} />}
            {pestana === "metricas" && <AdminMetricas />}
            {pestana === "gastos" && <AdminGastos />}
            {pestana === "cierre" && <AdminCierre />}
            {pestana === "stock" && <AdminStock />}
            {pestana === "costos" && <AdminCostos />}
            {pestana === "recetas" && <AdminRecetas />}
            {pestana === "insumos" && <AdminInsumos />}
            {pestana === "local" && <AdminLocal />}
            {pestana === "productos" && <AdminProductos />}
            {pestana === "extras" && <AdminExtras />}
          </main>
        </div>
      )}
    </PuertaPersonal>
  );
}
