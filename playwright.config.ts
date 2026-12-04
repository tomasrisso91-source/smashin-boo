import { defineConfig, devices } from "@playwright/test";

// Recorrido en el navegador (Playwright): un pedido de punta a punta.
// Se corre con `npm run test:recorrido` y el sitio prendido (`npm run dev`).
// Las pruebas están en e2e/. Detalle en docs/cambios-comunes.md → "Recorrido en el navegador".

// Las llaves de Supabase (para preparar y borrar los datos temporales) salen del .env.
process.loadEnvFile?.(".env");

export default defineConfig({
  testDir: "e2e",
  // Un pedido por vez: así no se pisan en la misma base.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: process.env.URL_RECORRIDO ?? "http://localhost:3000",
    // Pantalla de celular, como la usan los clientes y los repartidores.
    ...devices["Pixel 7"],
    // Usa el Chrome instalado en la compu: no hace falta bajar otro navegador.
    channel: "chrome",
    // Si algo falla, guarda una captura y el paso a paso en test-results/ para ver qué pasó.
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
