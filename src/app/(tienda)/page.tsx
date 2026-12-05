import { Camera, Clock, MapPin, MessageCircle } from "lucide-react";
import Image from "next/image";
import { BotonSonido } from "@/components/menu/BotonSonido";
import { EstadoLocal } from "@/components/menu/EstadoLocal";
import { TiendaMenu } from "@/components/menu/TiendaMenu";
import { obtenerConfiguracion } from "@/lib/configuracion-db";
import { obtenerEtiquetas } from "@/lib/etiquetas-db";
import { horaCorta } from "@/lib/horarios";
import { obtenerMenu } from "@/lib/menu-db";

// Página principal (mismo diseño y animaciones que el sitio original, en legacy/).
// El menú viene de la base de datos (Supabase). El hero y el pie se arman en el servidor;
// el menú con filtros, el carrito y el dragón son componentes "use client".
export default async function PaginaMenu() {
  const [{ categorias, productos, extras }, config, etiquetas] = await Promise.all([
    obtenerMenu(),
    obtenerConfiguracion(),
    obtenerEtiquetas(),
  ]);

  return (
    <>
      <TiendaMenu categorias={categorias} productos={productos} extras={extras} etiquetas={etiquetas}>
        <section className="hero">
          <Image src="/img/logo.webp" alt="" width={170} height={170} priority className="hero__logo" />
          <h1 className="hero__titulo">Smash burgers con poder Saiyajin</h1>
          <p>Aumentá tu poder con cada mordida</p>
          <div className="hero__linea" />
          <div className="hero__datos">
            <span>
              <IconoCohete />
              {config.costoEnvio === 0 ? "Delivery gratis" : "Delivery"} &amp; Take Away
            </span>
            <span>
              <MapPin size={16} className="text-rosa" /> Carmen de Areco
            </span>
            <EstadoLocal
              apertura={config.apertura}
              cierre={config.cierre}
              demoraMinima={config.demoraMinima}
              estado={config.estado}
            />
          </div>
        </section>
      </TiendaMenu>

      <footer className="footer">
        <div className="footer__datos">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} /> {config.direccion}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={15} /> Todos los días de {horaCorta(config.apertura)} a {horaCorta(config.cierre)} hs
          </span>
          <a href={`https://wa.me/${config.whatsapp}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5">
            <MessageCircle size={15} /> WhatsApp {config.whatsapp.replace(/^54/, "")}
          </a>
          <a href="https://www.instagram.com/smashingbuu_/" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5">
            <Camera size={15} /> @smashingbuu_
          </a>
          <BotonSonido />
        </div>
        <p>© 2026 Smashing Buu — Smash Burgers</p>
      </footer>
    </>
  );
}

/** 1200 → "20", 1440 → "00", 1170 → "19:30" (como se escribe en los carteles). */

/** Cohete de reparto (dibujo propio), con la llama animada. */
function IconoCohete() {
  return (
    <svg className="icono-cohete" viewBox="0 0 40 48" aria-hidden="true">
      <path className="icono-cohete__llama" d="M15 36 C15 42 18 45 20 48 C22 45 25 42 25 36 Z" fill="#ffb300" />
      <path d="M17 36 C17 40 19 42 20 44 C21 42 23 40 23 36 Z" fill="#fff3c4" />
      <path d="M12 26 L4 34 L4 38 L13 34 Z" fill="#ffc531" stroke="#1a0b00" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M28 26 L36 34 L36 38 L27 34 Z" fill="#ffc531" stroke="#1a0b00" strokeWidth="1.5" strokeLinejoin="round" />
      <path
        d="M20 2 C29 8 31 20 28 36 L12 36 C9 20 11 8 20 2 Z"
        fill="#fa71ab"
        stroke="#1a0b00"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M20 2 C25 6 27 11 28 15 L12 15 C13 11 15 6 20 2 Z"
        fill="#ffc531"
        stroke="#1a0b00"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="23" r="5" fill="#9fd8ff" stroke="#1a0b00" strokeWidth="1.5" />
      <path d="M18 21 A3 3 0 0 1 21 20" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
