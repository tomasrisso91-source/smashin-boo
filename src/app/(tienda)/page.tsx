import { ArrowDown, ArrowUpRight, Bike, Camera, Clapperboard, Clock, MapPin, MessageCircle, Store } from "lucide-react";
import Image from "next/image";
import { BotonSonido } from "@/components/menu/BotonSonido";
import { EstadoLocal } from "@/components/menu/EstadoLocal";
import { TiendaMenu } from "@/components/menu/TiendaMenu";
import { GRAMOS_POR_MEDALLON } from "@/lib/armar-burger";
import { telefonoParaMostrar } from "@/lib/checkout";
import { obtenerConfiguracion } from "@/lib/configuracion-db";
import { obtenerEtiquetas } from "@/lib/etiquetas-db";
import { formatearPrecio } from "@/lib/formato";
import { resumenHorario } from "@/lib/horarios";
import { obtenerMenu } from "@/lib/menu-db";
import { elegirFotoPortada } from "@/lib/portada";

// Página principal (mismo diseño y animaciones que el sitio original, en legacy/).
// El menú viene de la base de datos (Supabase). El hero y el pie se arman en el servidor;
// el menú con filtros, el carrito y el dragón son componentes "use client".
export default async function PaginaMenu() {
  const [{ categorias, productos, extras }, config, etiquetas] = await Promise.all([
    obtenerMenu(),
    obtenerConfiguracion(),
    obtenerEtiquetas(),
  ]);
  const fotoPortada = elegirFotoPortada(productos);

  return (
    <>
      <TiendaMenu
        categorias={categorias}
        productos={productos}
        extras={extras}
        etiquetas={etiquetas}
        pieDelMenu={<BloqueVideo />}
      >
        {/* Portada: la comida primero. El logo ya está en la cabecera; acá van el título,
            una foto grande de una hamburguesa real y los datos del local (de /admin → Local). */}
        <section className="hero">
          <div className="hero__texto">
            <h1 className="hero__titulo">Smash burgers con poder saiyajin</h1>
            <p className="hero__bajada">Medallones de {GRAMOS_POR_MEDALLON} g. Elegí tu burger y subí de fase.</p>
            <a href="#menu" className="hero__accion">
              Elegí tu burger <ArrowDown size={18} strokeWidth={2.5} aria-hidden />
            </a>
            <div className="hero__datos">
              <span>
                <IconoCohete />
                {config.costoEnvio === 0 ? "Delivery gratis" : `Delivery · envío ${formatearPrecio(config.costoEnvio)}`}
              </span>
              <span>
                <Store size={16} className="text-ki" /> Retiro en el local
              </span>
              <span>
                <MapPin size={16} className="text-rosa" /> Carmen de Areco
              </span>
              <EstadoLocal
                apertura={config.apertura}
                cierre={config.cierre}
                demoraMinima={config.demoraMinima}
                estado={config.estado}
                semana={config.semana}
              />
            </div>
          </div>
          {fotoPortada && (
            <div className="hero__foto">
              {/* priority: es lo primero que se ve, se pide antes que el resto de las fotos. */}
              <Image
                src={fotoPortada.imagen}
                alt={`Hamburguesa ${fotoPortada.nombre}`}
                fill
                priority
                sizes="(min-width: 900px) 520px, 100vw"
                className="hero__imagen"
              />
            </div>
          )}
        </section>
      </TiendaMenu>

      {/* Pie: tres grupos (marca, dónde y cuándo, contacto) en columnas en la compu
          y uno debajo del otro en el celular; abajo, el copyright y el parlante.
          (.footer viene del sitio original: fondo, borde y letras en mayúscula;
          por eso los datos llevan normal-case.) */}
      <footer className="footer">
        <div className="mx-auto grid max-w-5xl gap-8 text-left normal-case tracking-normal sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <Image src="/img/logo.webp" alt="" width={48} height={48} className="rounded-full" />
            <div>
              <p className="font-titulos text-base font-black text-texto">Smashing Buu</p>
              <p className="text-sm text-texto-suave">Smash burgers con poder saiyajin</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold tracking-widest text-ki uppercase">Dónde y cuándo</p>
            <p className="flex items-start gap-2 text-texto-suave">
              <MapPin size={16} className="mt-0.5 shrink-0 text-ki" /> {config.direccion}
            </p>
            <p className="flex items-start gap-2 text-texto-suave">
              <Clock size={16} className="mt-0.5 shrink-0 text-ki" />
              {/* Una línea por grupo de días con el mismo horario (lo carga el dueño en /admin → Local). */}
              <span className="flex flex-col">
                {resumenHorario(config).map((linea) => (
                  <span key={linea}>{linea}</span>
                ))}
              </span>
            </p>
            {/* Cómo llega el pedido: el costo de envío sale de /admin → Local. */}
            <p className="flex items-start gap-2 text-texto-suave">
              <Bike size={16} className="mt-0.5 shrink-0 text-ki" />
              {config.costoEnvio === 0
                ? "Delivery gratis en Carmen de Areco"
                : `Delivery en Carmen de Areco: envío ${formatearPrecio(config.costoEnvio)}`}
            </p>
            <p className="flex items-start gap-2 text-texto-suave">
              <Store size={16} className="mt-0.5 shrink-0 text-ki" /> Retiro en el local
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold tracking-widest text-ki uppercase">Contacto</p>
            <a
              href={`https://wa.me/${config.whatsapp}`}
              target="_blank"
              rel="noopener"
              className="flex items-center gap-2 text-texto-suave hover:text-ki"
            >
              <MessageCircle size={16} className="shrink-0 text-ki" /> WhatsApp {telefonoParaMostrar(config.whatsapp)}
            </a>
            <a
              href="https://www.instagram.com/smashingbuu_/"
              target="_blank"
              rel="noopener"
              className="flex items-center gap-2 text-texto-suave hover:text-ki"
            >
              <Camera size={16} className="shrink-0 text-ki" /> @smashingbuu_
            </a>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-5xl flex-col-reverse items-center gap-3 border-t border-tinta/8 pt-4 text-xs sm:flex-row sm:justify-between">
          <p>© 2026 Smashing Buu — Smash Burgers</p>
          <span className="normal-case tracking-normal">
            <BotonSonido />
          </span>
        </div>
      </footer>
    </>
  );
}

/** 1200 → "20", 1440 → "00", 1170 → "19:30" (como se escribe en los carteles). */

/** Reel del local donde se ve la plancha (lo pasó el dueño). */
const URL_VIDEO_PREPARACION = "https://www.instagram.com/smashingbuu_/reel/DfC4TrdSXJn/";

/**
 * "Así hacemos nuestras smash": un enlace al video en Instagram.
 * No se incrusta el reproductor ni se copia el video: no tenemos el archivo original
 * (y la música del reel no es nuestra). Si algún día el dueño pasa el video propio,
 * acá iría un <video> con controles, sin sonido automático y con carga diferida.
 */
function BloqueVideo() {
  return (
    <section className="bloque-video" aria-labelledby="titulo-video">
      <Clapperboard size={28} className="shrink-0 text-ki" aria-hidden />
      <div className="flex-1">
        <h2 id="titulo-video" className="font-titulos text-base font-bold tracking-wide">
          Así hacemos nuestras smash
        </h2>
        <p className="mt-1 text-texto-suave">La carne a la plancha, en un video corto de nuestro Instagram.</p>
      </div>
      <a href={URL_VIDEO_PREPARACION} target="_blank" rel="noopener" className="boton boton-borde">
        Ver cómo las hacemos <ArrowUpRight size={18} aria-hidden />
        <span className="sr-only">(se abre Instagram en otra pestaña)</span>
      </a>
    </section>
  );
}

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
