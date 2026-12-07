"use client";

import { BellRing, Check, ClipboardCheck, Printer, Wifi, Ban, type LucideIcon } from "lucide-react";
import { useValorGuardado } from "@/components/personal/useValorGuardado";

// Lista "Antes de abrir": lo que hay que revisar al arrancar el turno.
// El sonido y la conexión se tildan solos; la impresora y los agotados los tilda
// quien está en la cocina. Se guarda en esta tablet y se reinicia cada noche de
// servicio (la noche termina a las 6 de la mañana, igual que en las métricas).
// Cuando está todo tildado, la lista desaparece.

interface Props {
  /** Noche de servicio ("2026-12-04"); null mientras carga la hora. */
  jornada: string | null;
  sonidoActivo: boolean;
  enVivo: boolean;
  onActivarSonido: () => void;
  onVerAgotados: () => void;
}

interface Tildes {
  impresora?: boolean;
  agotados?: boolean;
}

function leerTildes(texto: string | null | undefined): Tildes {
  if (!texto) return {};
  try {
    return JSON.parse(texto) as Tildes;
  } catch {
    return {};
  }
}

export function AntesDeAbrir({ jornada, sonidoActivo, enVivo, onActivarSonido, onVerAgotados }: Props) {
  const [guardado, guardar] = useValorGuardado(`smashingbuu:antes-de-abrir:${jornada ?? "-"}`);
  // Mientras no se sabe la hora o lo guardado, no se muestra nada (evita un parpadeo).
  if (jornada === null || guardado === undefined) return null;

  const tildes = leerTildes(guardado);
  const tildar = (cual: keyof Tildes) => guardar(JSON.stringify({ ...tildes, [cual]: true }));

  const items: { clave: string; icono: LucideIcon; texto: string; hecho: boolean; accion?: { texto: string; alTocar: () => void } }[] = [
    {
      clave: "sonido",
      icono: BellRing,
      texto: "Sonido activado",
      hecho: sonidoActivo,
      accion: { texto: "Activar", alTocar: onActivarSonido },
    },
    {
      clave: "conexion",
      icono: Wifi,
      texto: "Conexión en vivo (punto verde arriba a la izquierda)",
      hecho: enVivo,
    },
    {
      clave: "impresora",
      icono: Printer,
      texto: "Impresora probada: imprimí una comanda (sirve una Práctica) y salió bien",
      hecho: tildes.impresora === true,
      accion: { texto: "Ya la probé", alTocar: () => tildar("impresora") },
    },
    {
      clave: "agotados",
      icono: Ban,
      texto: "Agotados revisados: lo que no hay hoy está frenado",
      hecho: tildes.agotados === true,
      accion: {
        texto: "Revisar",
        alTocar: () => {
          onVerAgotados();
          tildar("agotados");
        },
      },
    },
  ];

  const hechos = items.filter((i) => i.hecho).length;
  if (hechos === items.length) return null;

  return (
    <section className="panel mx-4 mt-4 flex flex-col gap-3 p-4" aria-label="Antes de abrir">
      <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
        <ClipboardCheck size={20} className="text-ki" aria-hidden /> Antes de abrir
        <span className="chip bg-tinta/10 text-sm">
          {hechos} de {items.length}
        </span>
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.clave} className="flex min-h-12 flex-wrap items-center gap-3">
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${
                item.hecho ? "border-green-400 bg-green-400 text-oscuro" : "border-tinta/30"
              }`}
              aria-hidden
            >
              {item.hecho && <Check size={16} strokeWidth={3} />}
            </span>
            <item.icono size={18} className="shrink-0 text-texto-suave" aria-hidden />
            <span className={`flex-1 ${item.hecho ? "text-texto-suave line-through" : ""}`}>
              {item.texto}
              <span className="sr-only">{item.hecho ? " (hecho)" : " (falta)"}</span>
            </span>
            {!item.hecho && item.accion && (
              <button type="button" onClick={item.accion.alTocar} className="boton boton-borde min-h-11">
                {item.accion.texto}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
