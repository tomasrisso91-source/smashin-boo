"use client";

import {
  Beef,
  Bell,
  BookOpenText,
  ChartColumn,
  ChefHat,
  Coins,
  Gift,
  Hamburger,
  History,
  MessageCircle,
  LogOut,
  Package,
  ReceiptText,
  SquarePlus,
  Store,
  UsersRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PuertaPersonal } from "@/components/personal/PuertaPersonal";
import { contarAlertasSinVer } from "@/lib/alertas-datos";
import { AdminAlertas } from "./AdminAlertas";
import { AdminCierre } from "./AdminCierre";
import { AdminCostos } from "./AdminCostos";
import { AdminEquipo } from "./AdminEquipo";
import { AdminExtras } from "./AdminExtras";
import { AdminFidelizacion } from "./AdminFidelizacion";
import { AdminGastos } from "./AdminGastos";
import { AdminInsumos } from "./AdminInsumos";
import { AdminLocal } from "./AdminLocal";
import { AdminMetricas } from "./AdminMetricas";
import { AdminProductos } from "./AdminProductos";
import { AdminRecetas } from "./AdminRecetas";
import { AdminRegistro } from "./AdminRegistro";
import { AdminWhatsapp } from "./AdminWhatsapp";
import { AdminStock } from "./AdminStock";

// Administración (/admin): para el admin (dueño) y el encargado.
// Pestañas: alertas (la primera: lo que hay que mirar hoy); métricas de ventas; gastos y ganancia; cierre de caja de cada noche; stock; costos, recetas e insumos; productos, extras y datos del local; equipo (quién entra y con qué rol); registro de cambios; bot de WhatsApp.
// soloAdmin = el encargado no la ve (la plata del negocio y quién cambió qué). La base tampoco se lo muestra.
// En la computadora las pestañas van en una columna a la izquierda, agrupadas; en el celular, en una fila que se desliza.

const PESTANAS = [
  { id: "alertas", titulo: "Alertas", icono: Bell, grupo: "Hoy", soloAdmin: false },
  { id: "cierre", titulo: "Cierre de caja", icono: ReceiptText, grupo: "Hoy", soloAdmin: false },
  { id: "metricas", titulo: "Métricas", icono: ChartColumn, grupo: "Negocio", soloAdmin: true },
  { id: "gastos", titulo: "Gastos", icono: Wallet, grupo: "Negocio", soloAdmin: true },
  { id: "costos", titulo: "Costos", icono: Coins, grupo: "Negocio", soloAdmin: true },
  { id: "fidelizacion", titulo: "Fidelización", icono: Gift, grupo: "Negocio", soloAdmin: true },
  { id: "stock", titulo: "Stock", icono: Package, grupo: "Cocina y stock", soloAdmin: false },
  { id: "recetas", titulo: "Recetas", icono: BookOpenText, grupo: "Cocina y stock", soloAdmin: true },
  { id: "insumos", titulo: "Insumos", icono: Beef, grupo: "Cocina y stock", soloAdmin: true },
  { id: "productos", titulo: "Productos", icono: Hamburger, grupo: "Menú", soloAdmin: false },
  { id: "extras", titulo: "Extras", icono: SquarePlus, grupo: "Menú", soloAdmin: false },
  { id: "local", titulo: "Local", icono: Store, grupo: "Ajustes", soloAdmin: false },
  { id: "equipo", titulo: "Equipo", icono: UsersRound, grupo: "Ajustes", soloAdmin: true },
  { id: "registro", titulo: "Registro de cambios", icono: History, grupo: "Ajustes", soloAdmin: true },
  { id: "whatsapp", titulo: "WhatsApp", icono: MessageCircle, grupo: "Ajustes", soloAdmin: true },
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
      {(sesion) => {
        const visibles = PESTANAS.filter((p) => sesion.esAdmin || !p.soloAdmin);
        // Grupos en el orden en que aparecen: "Hoy", "Negocio", "Cocina y stock"…
        const grupos = [...new Set(visibles.map((p) => p.grupo))];
        const contador =
          !!sinVer && (
            <span className="ml-auto rounded-full bg-rosa px-1.5 text-xs font-bold text-white" aria-label={`${sinVer} sin ver`}>
              {sinVer}
            </span>
          );
        const clasePestana = (activa: boolean) =>
          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
            activa ? "bg-ki/12 text-ki" : "text-texto-suave hover:bg-tinta/5 hover:text-texto"
          }`;

        return (
          <div className="flex min-h-screen flex-col lg:flex-row">
            {/* ---------- Columna lateral (computadora) ---------- */}
            <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-tinta/8 bg-fondo/80 backdrop-blur lg:flex">
              <div className="px-5 pt-5 pb-4">
                <p className="font-titulos text-base font-black tracking-wide text-ki">Smashing Buu</p>
                <h1 className="text-xs tracking-widest text-texto-suave uppercase">Administración</h1>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Secciones">
                {grupos.map((grupo) => (
                  <div key={grupo} className="mt-3 first:mt-0">
                    <p className="px-3 pb-1 text-[0.7rem] font-bold tracking-widest text-texto-suave/70 uppercase">{grupo}</p>
                    <ul className="flex flex-col gap-0.5">
                      {visibles
                        .filter((p) => p.grupo === grupo)
                        .map((p) => (
                          <li key={p.id}>
                            <button
                              type="button"
                              onClick={() => setPestana(p.id)}
                              aria-current={pestana === p.id ? "page" : undefined}
                              className={`w-full ${clasePestana(pestana === p.id)}`}
                            >
                              <p.icono size={18} />
                              {p.titulo}
                              {p.id === "alertas" && contador}
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </nav>
              <div className="flex flex-col gap-2 border-t border-tinta/8 p-3">
                <Link href="/cocina" className="boton boton-borde w-full justify-start">
                  <ChefHat size={18} /> Ir a la cocina
                </Link>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="truncate text-sm text-texto-suave">{sesion.nombre}</span>
                  <button type="button" onClick={sesion.salir} className="boton boton-fantasma boton-chico">
                    <LogOut size={16} /> Salir
                  </button>
                </div>
              </div>
            </aside>

            {/* ---------- Barra de arriba (celular y tablet) ---------- */}
            <header className="sticky top-0 z-10 border-b border-tinta/8 bg-fondo/90 backdrop-blur lg:hidden">
              <div className="flex items-center gap-2 px-4 pt-3">
                <h1 className="font-titulos text-base font-black text-ki">Administración</h1>
                <Link href="/cocina" className="boton boton-borde boton-chico ml-auto">
                  <ChefHat size={16} /> Cocina
                </Link>
                <button type="button" onClick={sesion.salir} className="boton boton-fantasma boton-chico" aria-label="Salir">
                  <LogOut size={16} />
                </button>
              </div>
              <nav className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]" aria-label="Secciones">
                {visibles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPestana(p.id)}
                    aria-current={pestana === p.id ? "page" : undefined}
                    className={`shrink-0 whitespace-nowrap ${clasePestana(pestana === p.id)}`}
                  >
                    <p.icono size={16} />
                    {p.titulo}
                    {p.id === "alertas" && contador}
                  </button>
                ))}
              </nav>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 p-4 lg:p-8">
              {pestana === "alertas" && <AdminAlertas onCambioSinVer={setSinVer} verCostos={sesion.esAdmin} />}
              {pestana === "metricas" && <AdminMetricas />}
              {pestana === "gastos" && <AdminGastos />}
              {pestana === "cierre" && <AdminCierre esAdmin={sesion.esAdmin} />}
              {pestana === "stock" && <AdminStock verCostos={sesion.esAdmin} />}
              {pestana === "costos" && <AdminCostos />}
              {pestana === "fidelizacion" && sesion.esAdmin && <AdminFidelizacion />}
              {pestana === "recetas" && <AdminRecetas />}
              {pestana === "insumos" && <AdminInsumos />}
              {pestana === "local" && <AdminLocal esAdmin={sesion.esAdmin} />}
              {pestana === "productos" && <AdminProductos esAdmin={sesion.esAdmin} />}
              {pestana === "extras" && <AdminExtras esAdmin={sesion.esAdmin} />}
              {pestana === "equipo" && sesion.esAdmin && <AdminEquipo />}
              {pestana === "registro" && sesion.esAdmin && <AdminRegistro />}
              {pestana === "whatsapp" && sesion.esAdmin && <AdminWhatsapp />}
            </main>
          </div>
        );
      }}
    </PuertaPersonal>
  );
}
