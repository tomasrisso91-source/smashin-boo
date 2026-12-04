import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Imagen que aparece al compartir el link de la tienda (WhatsApp, Instagram, Facebook).
// Next.js la arma al compilar, con el tamaño que esperan esas apps (1200 × 630, PNG).
// El logo está en PNG en src/recursos/ porque el programa que dibuja la imagen no lee .webp.

export const alt = "Smashing Buu: smash burgers en Carmen de Areco. Pedí online.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Colores de la marca (los mismos de globals.css). Acá van escritos porque esta imagen
// no usa las hojas de estilo del sitio.
const FONDO = "#05060f";
const KI = "#ffc531";
const ROSA = "#fa71ab";
const VIOLETA = "#8b5cf6";
const TEXTO = "#e6f1ff";

export default async function ImagenVistaPrevia() {
  const logo = await readFile(join(process.cwd(), "src/recursos/logo-vista-previa.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 50,
          padding: "0 70px",
          background: `radial-gradient(circle at 20% 30%, rgba(250,113,171,0.25), transparent 55%), radial-gradient(circle at 85% 80%, rgba(255,197,49,0.18), transparent 50%), ${FONDO}`,
          color: TEXTO,
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- dentro de ImageResponse no existe next/image */}
        <img
          src={logoSrc}
          width={300}
          height={300}
          alt=""
          style={{ borderRadius: "50%", border: `6px solid ${ROSA}`, boxShadow: `0 0 60px ${ROSA}` }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 900, letterSpacing: 2 }}>
            <span style={{ color: TEXTO }}>Smashing</span>
            <span style={{ color: ROSA }}>Buu</span>
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, color: KI }}>Smash burgers en Carmen de Areco</div>
          <div
            style={{
              display: "flex",
              marginTop: 24,
              padding: "16px 32px",
              borderRadius: 18,
              background: `linear-gradient(90deg, ${KI}, ${VIOLETA})`,
              color: FONDO,
              fontSize: 34,
              fontWeight: 800,
              alignSelf: "flex-start",
            }}
          >
            Pedí online · Delivery y retiro
          </div>
        </div>
      </div>
    ),
    size,
  );
}
