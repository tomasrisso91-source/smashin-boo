"use client";

import { useState } from "react";
import { CircleCheck, Copy, ListChecks, ShoppingCart } from "lucide-react";
import { formatearPrecio } from "@/lib/formato";
import { listaDeCompras, textoListaCompras, textoPaquetes, textoStock, type GrupoListaCompras } from "@/lib/stock";
import type { DatosStock } from "@/lib/stock-datos";
import { Aviso } from "../campos";
import { nuevaLineaCompra, type LineaCompraEditable } from "./CargarCompra";
import { claseBotonSecundario, Encabezado } from "./comun";

// Lista de compras automática: lo que hace falta para cubrir los próximos días
// (según lo que se consumió en las últimas 4 semanas) y terminar con el stock mínimo.

const OPCIONES_DIAS = [3, 7, 14];

export function ListaCompras({
  datos,
  onCargarCompra,
  onVolver,
}: {
  datos: DatosStock;
  onCargarCompra: (lineas: LineaCompraEditable[], proveedor: string) => void;
  onVolver: () => void;
}) {
  const [dias, setDias] = useState(7);
  const [copiado, setCopiado] = useState<"ok" | "error" | null>(null);

  const grupos = listaDeCompras(datos.insumos, datos.consumo, dias);
  const total = grupos.reduce((suma, g) => suma + g.total, 0);
  const sinControl = datos.insumos.filter((i) => i.tipo === "compra" && i.activo && !i.controlaStock).length;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoListaCompras(grupos, dias));
      setCopiado("ok");
    } catch {
      setCopiado("error");
    }
  }

  function cargar(grupo: GrupoListaCompras) {
    onCargarCompra(
      grupo.filas.map((f) => nuevaLineaCompra(f.insumo.id, String(f.paquetes), "")),
      grupo.proveedor === "Sin proveedor" ? "" : grupo.proveedor,
    );
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Lista de compras" icono={ListChecks} onVolver={onVolver} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-texto-suave">Comprar para:</span>
        {OPCIONES_DIAS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setDias(d);
              setCopiado(null);
            }}
            aria-pressed={dias === d}
            className={`boton boton-chico rounded-full ${dias === d ? "boton-principal" : "boton-borde"}`}
          >
            {d} días
          </button>
        ))}
      </div>
      <p className="text-sm text-texto-suave">
        Se calcula con lo que se consumió en las últimas 4 semanas, más el stock mínimo de cada insumo, menos lo que ya hay. Se
        redondea a compras enteras (cajas, kg, docenas…).
        {sinControl > 0 &&
          ` No entran ${sinControl === 1 ? "1 insumo que todavía no se contó" : `${sinControl} insumos que todavía no se contaron`}.`}
      </p>

      {grupos.length === 0 ? (
        <Aviso tipo="ok">
          {datos.insumos.some((i) => i.controlaStock)
            ? `Con lo que hay alcanza para ${dias} días. No hace falta comprar nada.`
            : "Todavía no hay insumos contados. Hacé el primer conteo para que la lista sepa cuánto hay."}
        </Aviso>
      ) : (
        <>
          {grupos.map((grupo) => (
            <section key={grupo.proveedor} className="flex flex-col gap-2 rounded-lg border border-tinta/5 bg-hundido/20 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-titulos font-bold">{grupo.proveedor}</h3>
                {datos.verCostos && (
                  <span className="text-sm text-texto-suave tabular-nums">aprox. {formatearPrecio(Math.round(grupo.total))}</span>
                )}
                <button
                  type="button"
                  onClick={() => cargar(grupo)}
                  className="boton boton-borde boton-chico ml-auto"
                  title="Abre la carga de compra con esta lista; ajustás cantidades y precios reales"
                >
                  <ShoppingCart size={16} aria-hidden /> Ya lo compré: cargar
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-texto-suave">
                    <tr>
                      <th className="py-1 pr-3 font-normal">Insumo</th>
                      <th className="py-1 pr-3 text-right font-normal">Hay</th>
                      <th className="py-1 pr-3 text-right font-normal">Se usa en {dias} días</th>
                      <th className="py-1 pr-3 text-right font-normal">Comprar</th>
                      {datos.verCostos && <th className="py-1 text-right font-normal">Aprox.</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ki/10 tabular-nums">
                    {grupo.filas.map((f) => (
                      <tr key={f.insumo.id}>
                        <td className="py-1.5 pr-3">{f.insumo.nombre}</td>
                        <td className={`py-1.5 pr-3 text-right ${f.insumo.stock <= 0 ? "text-rosa" : ""}`}>
                          {textoStock(Math.max(0, f.insumo.stock), f.insumo.unidad)}
                        </td>
                        <td className="py-1.5 pr-3 text-right">{textoStock(f.necesario, f.insumo.unidad)}</td>
                        <td className="py-1.5 pr-3 text-right font-semibold">{textoPaquetes(f.paquetes, f.insumo)}</td>
                        {datos.verCostos && <td className="py-1.5 text-right">{formatearPrecio(Math.round(f.costoEstimado))}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          {datos.verCostos && (
            <p className="font-titulos text-lg font-bold tabular-nums">Total aprox.: {formatearPrecio(Math.round(total))}</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void copiar()} className={claseBotonSecundario}>
              <Copy size={18} aria-hidden /> Copiar para WhatsApp
            </button>
            {copiado === "ok" && <span className="flex items-center gap-1.5 text-sm text-green-300">
                <CircleCheck size={16} aria-hidden /> Copiada. Pegala en el chat del proveedor.
              </span>}
            {copiado === "error" && <span className="text-sm text-rosa">No se pudo copiar en este navegador.</span>}
          </div>
        </>
      )}
    </div>
  );
}
