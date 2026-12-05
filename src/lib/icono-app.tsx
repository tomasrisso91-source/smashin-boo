import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Ícono de la tienda cuando el cliente la "instala" en el celular (Agregar a pantalla de inicio).
// Se dibuja con el logo sobre el fondo de la marca, en PNG, que es lo que piden Android e iPhone.
// El logo está en PNG en src/recursos/ porque el programa que dibuja no lee .webp.

// Las apps del personal llevan una etiqueta y su color: "REPARTO" en amarillo y "COCINA"
// en rosa (lib/manifiesto-personal.ts). Así no se confunden con el de la tienda.

const FONDO = "#05060f";
const ROSA = "#fa71ab";
const KI = "#ffc531";

const COLORES = {
  ki: { solido: KI, suave: "rgba(255,197,49,0.35)" },
  rosa: { solido: ROSA, suave: "rgba(250,113,171,0.35)" },
} as const;

export async function dibujarIconoApp(
  lado: number,
  opciones: { etiqueta?: string; color?: keyof typeof COLORES } = {},
): Promise<ImageResponse> {
  const logo = await readFile(join(process.cwd(), "src/recursos/logo-vista-previa.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  const { etiqueta } = opciones;
  const color = COLORES[opciones.color ?? "rosa"];
  // El logo ocupa el 80 % del cuadrado: Android recorta los bordes en círculo ("maskable").
  // Con etiqueta, logo y texto entran juntos en ese mismo círculo del medio.
  const tamañoLogo = Math.round(lado * (etiqueta ? 0.5 : 0.8));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          flexDirection: "column",
          justifyContent: "center",
          gap: Math.round(lado * 0.03),
          background: `radial-gradient(circle at 50% 40%, ${color.suave}, transparent 65%), ${FONDO}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- dentro de ImageResponse no existe next/image */}
        <img
          src={logoSrc}
          width={tamañoLogo}
          height={tamañoLogo}
          alt=""
          style={{ borderRadius: "50%", boxShadow: `0 0 ${Math.round(lado / 12)}px ${color.solido}` }}
        />
        {etiqueta && (
          <div
            style={{
              color: FONDO,
              background: color.solido,
              fontSize: Math.round(lado * 0.1),
              fontWeight: 700,
              letterSpacing: Math.round(lado * 0.008),
              padding: `${Math.round(lado * 0.015)}px ${Math.round(lado * 0.05)}px`,
              borderRadius: lado,
            }}
          >
            {etiqueta}
          </div>
        )}
      </div>
    ),
    { width: lado, height: lado },
  );
}
