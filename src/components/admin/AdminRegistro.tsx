"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { detalleCambio, NOMBRE_TABLA, tituloCambio, verboCambio, type CambioRegistro } from "@/lib/registro";
import { POR_PAGINA, traerNombresPersonal, traerRegistro } from "@/lib/registro-datos";
import { Aviso, claseCampo } from "./campos";

// Registro de cambios (/admin → Registro, solo el admin):
// quién cambió un precio, marcó un agotado, canceló un pedido, ajustó el stock… y cuándo.
// Lo anota solo la base (0016_roles_auditoria.sql); nadie lo puede editar.

const formatoDia = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Argentina/Buenos_Aires",
});
const formatoHora = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23", // "17:56" en vez de "05:56 p. m." (entra en un renglón)
  timeZone: "America/Argentina/Buenos_Aires",
});

const COLOR_ACCION: Record<CambioRegistro["accion"], string> = {
  crear: "text-green-300",
  cambiar: "text-ki",
  borrar: "text-rosa",
};

export function AdminRegistro() {
  const [cambios, setCambios] = useState<CambioRegistro[] | null>(null);
  const [personas, setPersonas] = useState<string[]>([]);
  const [tabla, setTabla] = useState("");
  const [quien, setQuien] = useState("");
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ultimaConsulta = useRef(0);

  const cargar = useCallback(async (filtros: { tabla: string; quien: string }, antesDe?: number) => {
    const consulta = ++ultimaConsulta.current;
    try {
      const pagina = await traerRegistro({ tabla: filtros.tabla || undefined, quien: filtros.quien || undefined, antesDe });
      if (consulta !== ultimaConsulta.current) return;
      setCambios((actuales) => (antesDe && actuales ? [...actuales, ...pagina] : pagina));
      setHayMas(pagina.length === POR_PAGINA);
      setError(null);
    } catch (e) {
      if (consulta === ultimaConsulta.current) setError(e instanceof Error ? e.message : "No se pudo cargar el registro.");
    }
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => {
      void cargar({ tabla, quien });
      void traerNombresPersonal().then(setPersonas);
    }, 0);
    return () => window.clearTimeout(espera);
  }, [cargar, tabla, quien]);

  if (error) return <Aviso tipo="error">{error}</Aviso>;

  // Agrupado por día (en hora argentina).
  const dias: { dia: string; cambios: CambioRegistro[] }[] = [];
  for (const c of cambios ?? []) {
    const dia = formatoDia.format(new Date(c.creadoEn));
    if (dias.at(-1)?.dia !== dia) dias.push({ dia, cambios: [] });
    dias.at(-1)!.cambios.push(c);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-texto-suave">
        Todo lo que cambia alguien del local queda anotado acá: precios, agotados, pedidos cancelados o marcados como
        pagados, insumos, gastos, cierres de caja… Los pedidos que hacen los clientes y el stock de cada venta no se anotan
        (el stock tiene su propio historial en Stock → Movimientos).
      </p>

      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          ¿Qué?
          <select value={tabla} onChange={(e) => setTabla(e.target.value)} className={`${claseCampo} w-auto`}>
            <option value="">Todo</option>
            {Object.entries(NOMBRE_TABLA).map(([id, nombre]) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          ¿Quién?
          <select value={quien} onChange={(e) => setQuien(e.target.value)} className={`${claseCampo} w-auto`}>
            <option value="">Todos</option>
            {personas.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      {cambios === null ? (
        <p className="text-texto-suave">Cargando…</p>
      ) : cambios.length === 0 ? (
        <p className="panel p-4 text-texto-suave">Todavía no hay cambios anotados{tabla || quien ? " con ese filtro" : ""}.</p>
      ) : (
        dias.map(({ dia, cambios: delDia }) => (
          <section key={dia} className="panel p-4 md:p-5">
            <h2 className="mb-2 flex items-center gap-2 font-titulos font-bold capitalize">
              <CalendarDays size={18} className="text-ki" /> {dia}
            </h2>
            <ul className="divide-y divide-ki/10">
              {delDia.map((c) => {
                const detalle = detalleCambio(c);
                return (
                  <li key={c.id} className="flex flex-wrap gap-x-3 gap-y-1 py-2">
                    <span className="w-12 shrink-0 text-sm text-texto-suave tabular-nums">{formatoHora.format(new Date(c.creadoEn))}</span>
                    <div className="min-w-0 flex-1">
                      <p>
                        <strong>{c.quien}</strong> <span className={COLOR_ACCION[c.accion]}>{verboCambio(c)}</span>{" "}
                        {tituloCambio(c)}
                      </p>
                      {detalle.length > 0 && (
                        <ul className="mt-0.5 text-sm text-texto-suave">
                          {detalle.map((l) => (
                            <li key={l.campo}>
                              {l.campo}: <span className="text-texto">{l.texto}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {hayMas && cambios && (
        <button
          type="button"
          onClick={() => void cargar({ tabla, quien }, cambios.at(-1)?.id)}
          className="boton boton-borde self-center"
        >
          <ChevronDown size={18} /> Ver más
        </button>
      )}
    </div>
  );
}
