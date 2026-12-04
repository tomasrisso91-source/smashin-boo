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
import { AdminRegistro } from "./AdminRegistro";
import { AdminStock } from "./AdminStock";

// Administración (/admin): para el admin (dueño) y el encargado.
// Pestañas: alertas (la primera: lo que hay que mirar hoy); métricas de ventas; gastos y ganancia; cierre de caja de cada noche; stock; costos, recetas e insumos; productos, extras y datos del local; registro de cambios.
// soloAdmin = el encargado no la ve (la plata del negocio y quién cambió qué). La base tampoco se lo muestra.

const PESTANAS = [
  { id: "alertas", titulo: "🔔 Alertas", soloAdmin: false },
  { id: "metricas", titulo: "📊 Métricas", soloAdmin: true },
  { id: "gastos", titulo: "💵 Gastos", soloAdmin: true },
  { id: "cierre", titulo: "🧾 Cierre", soloAdmin: false },
  { id: "stock", titulo: "📦 Stock", soloAdmin: false },
  { id: "costos", titulo: "💰 Costos", soloAdmin: true },
  { id: "recetas", titulo: "📋 Recetas", soloAdmin: true },
  { id: "insumos", titulo: "🥩 Insumos", soloAdmin: true },
  { id: "productos", titulo: "🍔 Productos", soloAdmin: false },
  { id: "extras", titulo: "➕ Extras", soloAdmin: false },
  { id: "local", titulo: "🏪 Local", soloAdmin: false },
  { id: "registro", titulo: "🕵 Registro", soloAdmin: true },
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
    <PuertaPersonal titulo="Administración" soloGestion>
      {(sesion) => (
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ki/25 bg-fondo/90 px-4 py-3 backdrop-blur">
            <h1 className="font-titulos text-lg font-black text-ki">Administración</h1>
            <nav className="flex flex-wrap gap-1" aria-label="Secciones">
              {PESTANAS.filter((p) => sesion.esAdmin || !p.soloAdmin).map((p) => (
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
            {pestana === "alertas" && <AdminAlertas onCambioSinVer={setSinVer} verCostos={sesion.esAdmin} />}
            {pestana === "metricas" && <AdminMetricas />}
            {pestana === "gastos" && <AdminGastos />}
            {pestana === "cierre" && <AdminCierre />}
            {pestana === "stock" && <AdminStock />}
            {pestana === "costos" && <AdminCostos />}
            {pestana === "recetas" && <AdminRecetas />}
            {pestana === "insumos" && <AdminInsumos />}
            {pestana === "local" && <AdminLocal />}
            {pestana === "productos" && <AdminProductos esAdmin={sesion.esAdmin} />}
            {pestana === "extras" && <AdminExtras esAdmin={sesion.esAdmin} />}
            {pestana === "registro" && sesion.esAdmin && <AdminRegistro />}
          </main>
        </div>
      )}
    </PuertaPersonal>
  );
}
