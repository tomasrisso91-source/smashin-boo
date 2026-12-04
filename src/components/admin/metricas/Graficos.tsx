// Gráficos simples hechos con HTML y Tailwind (sin librerías).
// Reglas: un solo color (el amarillo ki), barras finas con la punta redondeada,
// el detalle aparece al pasar el mouse y siempre se puede ver como tabla.

import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface Barra {
  clave: string;
  /** Nombre de la barra en el detalle (ej.: "Mar 01/12", "21 h"). */
  etiqueta: string;
  /** Texto debajo de la barra, si tiene que ser más corto (ej.: "01/12"). */
  etiquetaEje?: string;
  valor: number;
  /** Lo que se muestra al pasar el mouse (ej.: "$ 45.000 · 4 pedidos"). */
  detalle: string;
}

/** Barras verticales (ventas por noche, por horario, por día de la semana). */
export function BarrasVerticales({
  titulo,
  barras,
  textoMaximo,
}: {
  titulo: string;
  barras: Barra[];
  /** Cómo escribir el valor más alto (referencia de la escala). */
  textoMaximo: (valor: number) => string;
}) {
  const maximo = Math.max(0, ...barras.map((b) => b.valor));
  // Si hay muchas barras, se escribe una etiqueta cada tanto para que no se pisen.
  const cadaCuantas = Math.ceil(barras.length / 8);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="font-titulos font-bold">{titulo}</span>
        {maximo > 0 && <span className="text-xs text-texto-suave">máx. {textoMaximo(maximo)}</span>}
      </figcaption>
      <div role="img" aria-label={`${titulo}. Valor más alto: ${textoMaximo(maximo)}. Detalle en la tabla de abajo.`}>
        <div className="flex h-40 items-end gap-0.5 border-b border-white/15">
          {barras.map((barra) => (
            <div key={barra.clave} className="group relative flex h-full min-w-0 flex-1 items-end">
              <div
                className="mx-auto w-full max-w-14 rounded-t-[4px] bg-ki transition group-hover:brightness-125"
                style={{
                  height: maximo === 0 ? 0 : `${(barra.valor / maximo) * 100}%`,
                  minHeight: barra.valor > 0 ? 2 : 0,
                }}
              />
              {/* Zona de mouse más grande que la barra: toda la columna. Detalle arriba. */}
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg border border-white/15 bg-fondo px-2 py-1 text-xs whitespace-nowrap shadow-lg group-hover:block">
                <strong>{barra.etiqueta}</strong> · {barra.detalle}
              </span>
            </div>
          ))}
        </div>
        {/* Etiquetas centradas debajo de su barra (pueden ser más anchas que la barra). */}
        <div className="mt-1 flex h-4 gap-0.5" aria-hidden="true">
          {barras.map((barra, i) => (
            <span key={barra.clave} className="relative min-w-0 flex-1">
              {i % cadaCuantas === 0 && (
                <span className="absolute left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap text-texto-suave">
                  {barra.etiquetaEje ?? barra.etiqueta}
                </span>
              )}
            </span>
          ))}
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
}

/** Barras horizontales con el valor escrito al lado (productos, extras, pagos…). */
export function BarrasHorizontales({ filas, vacio }: { filas: FilaHorizontal[]; vacio: string }) {
  if (filas.length === 0) return <p className="text-sm text-texto-suave">{vacio}</p>;
  const maximo = Math.max(...filas.map((f) => f.valor));
  return (
    <ul className="flex flex-col gap-2">
      {filas.map((fila) => (
        <li key={fila.clave} className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate">{fila.etiqueta}</span>
          <span className="h-2.5 rounded-full bg-white/5" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-ki"
              style={{ width: maximo === 0 || fila.valor === 0 ? 0 : `${Math.max(2, (fila.valor / maximo) * 100)}%` }}
            />
          </span>
          <span className="text-right whitespace-nowrap tabular-nums text-texto-suave">{fila.texto}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tabla plegable con los mismos datos del gráfico (accesible y fácil de copiar). */
export function VerComoTabla({ columnas, filas }: { columnas: string[]; filas: (string | number)[][] }) {
  if (filas.length === 0) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-texto-suave hover:text-texto">Ver como tabla</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-white/10">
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
              <tr key={i} className="border-t border-white/5">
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
