"use client";

// Gráficos simples hechos con HTML y Tailwind (sin librerías).
// Reglas: un solo color (el amarillo ki), barras finas con la punta redondeada,
// líneas de fondo tenues con su valor, el detalle se ve tocando o pasando el mouse
// por una barra (también con el teclado) y siempre se puede ver como tabla.

import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { escalaRedonda } from "@/lib/escala";

export interface Barra {
  clave: string;
  /** Nombre de la barra en el detalle (ej.: "Mar 01/12", "21 h"). */
  etiqueta: string;
  /** Texto debajo de la barra, si tiene que ser más corto (ej.: "01/12"). */
  etiquetaEje?: string;
  valor: number;
  /** Lo que se muestra al elegir la barra (ej.: "$ 45.000 · 4 pedidos"). */
  detalle: string;
}

/** Línea punteada de referencia (ej.: el promedio del período). */
export interface Referencia {
  valor: number;
  /** Rótulo de la línea (ej.: "promedio $ 38.000"). */
  texto: string;
}

/** Barras verticales (ventas por noche, por horario, por día de la semana). */
export function BarrasVerticales({
  titulo,
  barras,
  textoValor,
  referencia,
}: {
  titulo: string;
  barras: Barra[];
  /** Cómo escribir un valor de la escala (ej.: formatearPrecio). */
  textoValor: (valor: number) => string;
  referencia?: Referencia;
}) {
  /** Barra elegida (tocada, con el mouse encima o con el foco del teclado). */
  const [elegida, setElegida] = useState<string | null>(null);
  const maximo = Math.max(0, ...barras.map((b) => b.valor), referencia?.valor ?? 0);
  const techo = escalaRedonda(maximo);
  const alto = (valor: number) => (techo === 0 ? 0 : (valor / techo) * 100);
  // Si hay muchas barras, se escribe una etiqueta cada tanto para que no se pisen.
  const cadaCuantas = Math.ceil(barras.length / 8);
  const barraElegida = barras.find((b) => b.clave === elegida);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="font-titulos font-bold">{titulo}</figcaption>
      {/* Renglón fijo con el detalle: no tapa el gráfico y en el celular se ve al tocar. */}
      <p className="min-h-5 text-sm" aria-live="polite">
        {barraElegida ? (
          <>
            <strong>{barraElegida.etiqueta}</strong> · {barraElegida.detalle}
          </>
        ) : (
          <span className="text-texto-suave">Tocá una barra para ver el detalle.</span>
        )}
      </p>
      <div className="flex gap-2">
        {/* Valores de la escala, a la izquierda. */}
        {techo > 0 && (
          <div className="relative h-40 w-20 shrink-0 text-right text-xs text-texto-suave" aria-hidden="true">
            <span className="absolute right-0 top-0 -translate-y-1/2">{textoValor(techo)}</span>
            <span className="absolute right-0 top-1/2 -translate-y-1/2">{textoValor(techo / 2)}</span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div
            role="group"
            aria-label={`${titulo}. Usá Tab para recorrer las barras.`}
            onMouseLeave={() => setElegida(null)}
            className="relative flex h-40 items-end gap-0.5 border-b border-tinta/15"
          >
            {/* Líneas de fondo: techo y mitad. */}
            {techo > 0 && (
              <>
                <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-tinta/8" aria-hidden="true" />
                <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-tinta/8" aria-hidden="true" />
              </>
            )}
            {barras.map((barra) => (
              // Toda la columna es el botón: más fácil de tocar que la barra sola.
              <button
                key={barra.clave}
                type="button"
                aria-label={`${barra.etiqueta}: ${barra.detalle}`}
                aria-pressed={elegida === barra.clave}
                onClick={() => setElegida(barra.clave)}
                onMouseEnter={() => setElegida(barra.clave)}
                onFocus={() => setElegida(barra.clave)}
                className="group relative flex h-full min-w-0 flex-1 cursor-pointer items-end rounded-t-[4px] focus-visible:outline-offset-0"
              >
                <span
                  className={`mx-auto block w-full max-w-14 rounded-t-[4px] bg-ki transition ${
                    elegida === barra.clave ? "brightness-125" : elegida ? "opacity-60" : ""
                  }`}
                  style={{ height: `${alto(barra.valor)}%`, minHeight: barra.valor > 0 ? 2 : 0 }}
                />
              </button>
            ))}
            {/* Línea punteada de referencia (encima de las barras, sin tapar los toques). */}
            {referencia && techo > 0 && (
              <span
                className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-texto/70"
                style={{ bottom: `${alto(referencia.valor)}%` }}
                aria-hidden="true"
              >
                <span className="absolute -top-5 right-0 rounded bg-fondo/90 px-1 text-xs font-semibold text-texto">
                  {referencia.texto}
                </span>
              </span>
            )}
          </div>
          {/* Etiquetas centradas debajo de su barra (pueden ser más anchas que la barra). */}
          <div className="mt-1 flex h-4 gap-0.5" aria-hidden="true">
            {barras.map((barra, i) => (
              <span key={barra.clave} className="relative min-w-0 flex-1">
                {i % cadaCuantas === 0 && (
                  <span className="absolute left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-texto-suave">
                    {barra.etiquetaEje ?? barra.etiqueta}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      <VerComoTabla columnas={["", "Detalle"]} filas={barras.map((b) => [b.etiqueta, b.detalle])} />
    </figure>
  );
}

export interface FilaHorizontal {
  clave: string;
  etiqueta: ReactNode;
  valor: number;
  /** Valor escrito a la derecha (ej.: "18 u. · $ 216.000"). */
  texto: string;
  /** true = barra en rosa (ej.: food cost por encima del objetivo). El texto tiene que decirlo también. */
  destacada?: boolean;
}

/** Barras horizontales con el valor escrito al lado (productos, extras, pagos…). */
export function BarrasHorizontales({
  filas,
  vacio,
  referencia,
}: {
  filas: FilaHorizontal[];
  vacio: string;
  /** Línea vertical punteada (ej.: el food cost objetivo). */
  referencia?: Referencia;
}) {
  if (filas.length === 0) return <p className="text-sm text-texto-suave">{vacio}</p>;
  const maximo = Math.max(...filas.map((f) => f.valor), referencia?.valor ?? 0);
  const ancho = (valor: number) => (maximo === 0 ? 0 : (valor / maximo) * 100);
  return (
    <div className="flex flex-col gap-2">
      {referencia && (
        <p className="flex items-center gap-2 text-xs text-texto-suave">
          <span className="inline-block w-5 border-t-2 border-dashed border-texto/70" aria-hidden="true" />
          {referencia.texto}
        </p>
      )}
      {/* Una sola grilla para todas las filas: así las barras arrancan y terminan en el mismo
          lugar aunque el texto de la derecha tenga distinto largo (y la línea de referencia queda derecha). */}
      <ul className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-x-3 gap-y-2 text-sm">
        {filas.map((fila) => (
          <li key={fila.clave} className="contents">
            <span className="truncate">{fila.etiqueta}</span>
            <span className="relative h-2.5 rounded-full bg-tinta/5" aria-hidden="true">
              <span
                className={`block h-full rounded-full ${fila.destacada ? "bg-rosa" : "bg-ki"}`}
                style={{ width: fila.valor === 0 ? 0 : `${Math.max(2, ancho(fila.valor))}%` }}
              />
              {referencia && (
                <span
                  className="absolute -inset-y-1 border-l-2 border-dashed border-texto/70"
                  style={{ left: `${ancho(referencia.valor)}%` }}
                />
              )}
            </span>
            <span className="text-right whitespace-nowrap tabular-nums text-texto-suave">{fila.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tabla plegable con los mismos datos del gráfico (accesible y fácil de copiar). */
export function VerComoTabla({ columnas, filas }: { columnas: string[]; filas: (string | number)[][] }) {
  if (filas.length === 0) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-texto-suave hover:text-texto">Ver como tabla</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-tinta/10">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-fondo-2">
            <tr>
              {columnas.map((c, i) => (
                <th key={i} className="px-3 py-1.5 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila, i) => (
              <tr key={i} className="border-t border-tinta/5">
                {fila.map((celda, j) => (
                  <td key={j} className="px-3 py-1.5 tabular-nums">
                    {celda}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Número grande con su comparación (ventas, pedidos, ticket…). */
export function Indicador({
  titulo,
  icono: Icono,
  valor,
  cambio,
  textoComparacion,
}: {
  titulo: string;
  /** Ícono chico al lado del título (opcional). */
  icono?: LucideIcon;
  valor: string;
  /** 0.12 = +12%. null = no hay con qué comparar. undefined = no mostrar. */
  cambio?: number | null;
  textoComparacion?: string;
}) {
  return (
    <div className="panel flex flex-col gap-1 p-4">
      <span className="flex items-center gap-1.5 text-sm text-texto-suave">
        {Icono && <Icono size={16} className="shrink-0" />}
        {titulo}
      </span>
      <span className="font-titulos text-2xl font-black tabular-nums">{valor}</span>
      {cambio !== undefined && (
        <span className="text-xs text-texto-suave">
          {cambio === null ? (
            "Sin datos para comparar"
          ) : (
            <>
              {/* Flecha para arriba (verde) si subió, para abajo (rosa) si bajó. */}
              <span
                className={`inline-flex items-center gap-0.5 font-semibold ${cambio >= 0 ? "text-green-300" : "text-rosa"}`}
              >
                {cambio >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                {Math.abs(Math.round(cambio * 100))}%
              </span>{" "}
              {textoComparacion}
            </>
          )}
        </span>
      )}
    </div>
  );
}

/** Caja con título para cada sección. `icono` (opcional) va a la izquierda del título, en amarillo. */
export function Seccion({
  titulo,
  ayuda,
  icono: Icono,
  acciones,
  children,
}: {
  titulo: string;
  ayuda?: string;
  icono?: LucideIcon;
  /** Botones a la derecha del título (opcional). */
  acciones?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel flex flex-col gap-3 p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
            {Icono && <Icono size={20} className="shrink-0 text-ki" />}
            {titulo}
          </h2>
          {ayuda && <p className="text-sm text-texto-suave">{ayuda}</p>}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}
