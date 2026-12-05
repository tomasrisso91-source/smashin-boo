"use client";

import { Check, Copy } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

// Texto para el "Destino" del acceso directo de la cocina (impresión sin cartel).
// Se arma con la dirección del sitio que se está usando (localhost hoy, el dominio
// real cuando se publique), así nadie tiene que escribirla a mano.
//   --user-data-dir   perfil de Chrome propio: la opción de imprimir directo solo vale
//                     si Chrome arranca con ella, y así no choca con el Chrome de siempre
//   --kiosk-printing  imprime directo en la impresora predeterminada de Windows
//   --app             abre la cocina en su propia ventana, sin barra de direcciones

const CHROME = String.raw`"C:\Program Files\Google\Chrome\Application\chrome.exe"`;
const PERFIL = String.raw`--user-data-dir="C:\SmashingBuuCocina"`;

function destino(origen: string): string {
  return `${CHROME} ${PERFIL} --kiosk-printing --app=${origen}/cocina`;
}

const sinCambios = () => () => {};

export function DestinoAccesoDirecto() {
  // En el servidor no se sabe la dirección: se muestra cuando carga en el navegador.
  const origen = useSyncExternalStore(
    sinCambios,
    () => window.location.origin,
    () => null,
  );
  const [copiado, setCopiado] = useState(false);
  if (origen === null) return null;
  const texto = destino(origen);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar: el texto igual está a la vista para seleccionarlo.
    }
  }

  return (
    <div className="panel flex flex-col gap-2 p-3">
      <p className="text-sm font-bold">Destino del acceso directo</p>
      <code className="select-all break-all rounded-lg bg-fondo-2 p-2 text-sm text-ki print:bg-white print:text-black">
        {texto}
      </code>
      <button type="button" onClick={() => void copiar()} className="boton boton-borde self-start print:hidden">
        {copiado ? <Check size={18} /> : <Copy size={18} />} {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
