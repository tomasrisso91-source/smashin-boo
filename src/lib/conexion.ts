// Desde qué conexión (IP) llega un pedido o un intento de PIN. Corre SOLO en el servidor.
// Sirve para frenar a quien prueba PIN al azar o manda pedidos falsos en masa.
//
// Ojo: el dato sale del encabezado "x-forwarded-for". En Vercel es confiable
// porque Vercel lo pisa con la IP real. Si algún día se cambia de hosting,
// revisar cuál es el encabezado confiable ahí (en Cloudflare: "cf-connecting-ip").
import "server-only";
import { headers } from "next/headers";

export async function ipDeLaConexion(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";
}
