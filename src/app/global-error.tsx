"use client"; // Las páginas de error tienen que ser componentes del navegador (regla de Next.js).

// Último recurso: se muestra solo si falla el layout principal (layout.tsx), algo muy raro.
// Reemplaza a TODA la página, por eso trae su propio <html> y <body> y estilos
// escritos acá mismo (las hojas de estilo y las fuentes del sitio podrían no estar).
export default function ErrorGeneral({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "2rem",
          textAlign: "center",
          background: "#05060f",
          color: "#e6f1ff",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1 style={{ color: "#ffc531", margin: 0 }}>Smashing Buu</h1>
        <p style={{ margin: 0 }}>Algo no cargó bien. Probá de nuevo en un momento.</p>
        <button
          type="button"
          onClick={retry}
          style={{
            padding: "0.8rem 1.6rem",
            border: 0,
            borderRadius: "0.75rem",
            background: "#ffc531",
            color: "#05060f",
            fontWeight: 700,
            fontSize: "1rem",
            cursor: "pointer",
          }}
        >
          Probar de nuevo
        </button>
      </body>
    </html>
  );
}
