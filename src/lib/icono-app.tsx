import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Ícono de la tienda cuando el cliente la "instala" en el celular (Agregar a pantalla de inicio).
// Se dibuja con el logo sobre el fondo de la marca, en PNG, que es lo que piden Android e iPhone.
// El logo está en PNG en src/recursos/ porque el programa que dibuja no lee .webp.

const FONDO = "#05060f";
const ROSA = "#fa71ab";

export async function dibujarIconoApp(lado: number): Promise<ImageResponse> {
  const logo = await readFile(join(process.cwd(), "src/recursos/logo-vista-previa.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  // El logo ocupa el 80 % del cuadrado: Android recorta los bordes en círculo ("maskable").
  const tamañoLogo = Math.round(lado * 0.8);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `radial-gradient(circle at 50% 40%, rgba(250,113,171,0.35), transparent 65%), ${FONDO}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- dentro de ImageResponse no existe next/image */}
        <img
          src={logoSrc}
          width={tamañoLogo}
          height={tamañoLogo}
          alt=""
          style={{ borderRadius: "50%", boxShadow: `0 0 ${Math.round(lado / 12)}px ${ROSA}` }}
        />
      </div>
    ),
    { width: lado, height: lado },
  );
}
