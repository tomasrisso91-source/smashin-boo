import type { PasoGuia } from "./guias";

// Pasos de la guía como tarjetas numeradas. Se usa en el panel "¿Cómo se usa?"
// (cocina y reparto), en la bienvenida del repartidor y en la hoja para imprimir (/guia).
// Sin "use client": sirve tanto en pantallas del navegador como en páginas del servidor.

export function PasosGuia({ pasos }: { pasos: PasoGuia[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {pasos.map((paso, i) => (
        <li key={paso.titulo} className="flex gap-3 rounded-xl border border-tinta/10 bg-fondo p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ki font-titulos font-black text-oscuro">
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-bold">
              <paso.icono size={16} className="shrink-0 text-ki" aria-hidden /> {paso.titulo}
            </p>
            <p className="text-sm text-texto-suave">{paso.texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
