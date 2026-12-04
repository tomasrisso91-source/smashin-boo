// Piezas chicas reutilizadas en las pantallas de administración.
import type { ReactNode } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

export const claseCampo =
  "rounded-lg border border-ki/30 bg-fondo-2 px-3 py-2 outline-none focus:border-ki disabled:opacity-60";

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-sm text-texto-suave">{ayuda}</span>}
    </label>
  );
}

/** Mensaje de resultado: verde con tilde si salió bien, rosa con triángulo si hubo un problema. */
export function Aviso({ tipo, children }: { tipo: "ok" | "error"; children: ReactNode }) {
  const Icono = tipo === "ok" ? CircleCheck : TriangleAlert;
  return (
    <p
      role={tipo === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-lg px-4 py-3 ${
        tipo === "ok" ? "border border-green-500/40 bg-green-500/10 text-green-300" : "border border-rosa/60 bg-rosa/10 text-rosa"
      }`}
    >
      {/* mt-0.5: alinea el ícono con la primera línea del texto */}
      <Icono size={18} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** "20:30" → 1230. Devuelve null si no es una hora válida. */
export function minutosDesdeTexto(texto: string): number | null {
  const partes = /^(\d{1,2}):(\d{2})$/.exec(texto);
  if (!partes) return null;
  const hora = Number(partes[1]);
  const minuto = Number(partes[2]);
  if (hora > 23 || minuto > 59) return null;
  return hora * 60 + minuto;
}

