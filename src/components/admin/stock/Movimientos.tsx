"use client";

import { useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import { ICONO_MOVIMIENTO } from "@/components/ui/iconos";
import { formatearPrecio } from "@/lib/formato";
import { NOMBRE_MOVIMIENTO, textoCambio, textoStock, type Movimiento, type TipoMovimiento } from "@/lib/stock";
import { mensajeErrorStock, proveedoresDeCompras, traerMovimientos, type DatosStock } from "@/lib/stock-datos";
import { Aviso, claseCampo } from "../campos";
import { Encabezado, SelectorInsumo, textoFechaHora } from "./comun";

// Historial de movimientos de stock: qué entró, qué salió y por qué.

type FiltroTipo = TipoMovimiento | "todos" | "sin-ventas";

const LIMITE = 300;

export function Movimientos({
  datos,
  insumoInicial = null,
  onVolver,
}: {
  datos: DatosStock;
  insumoInicial?: number | null;
  onVolver: () => void;
}) {
  const [tipo, setTipo] = useState<FiltroTipo>(insumoInicial ? "todos" : "sin-ventas");
  const [insumoId, setInsumoId] = useState<number | null>(insumoInicial);
  const [lista, setLista] = useState<Movimiento[] | null>(null);
  const [proveedores, setProveedores] = useState<Map<number, string>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const ultimaConsulta = useRef(0);

  useEffect(() => {
    const consulta = ++ultimaConsulta.current;
    const espera = window.setTimeout(async () => {
      try {
        const movimientos = await traerMovimientos({
          verCostos: datos.verCostos,
          insumoId: insumoId ?? undefined,
          tipo: tipo === "todos" || tipo === "sin-ventas" ? undefined : tipo,
          sinVentas: tipo === "sin-ventas",
          limite: LIMITE,
        });
        const compras = [...new Set(movimientos.map((m) => m.compraId).filter((id): id is number => id !== null))];
        const nombres = await proveedoresDeCompras(compras, datos.verCostos);
        if (consulta !== ultimaConsulta.current) return; // llegó tarde: hay una consulta más nueva
        setLista(movimientos);
        setProveedores(nombres);
        setError(null);
      } catch (e) {
        if (consulta === ultimaConsulta.current) setError(mensajeErrorStock(e));
      }
    }, 0);
    return () => window.clearTimeout(espera);
  }, [tipo, insumoId, datos.verCostos]);

  const porId = new Map(datos.insumos.map((i) => [i.id, i]));

  function detalle(m: Movimiento): string {
    if (m.pedidoId) return `Pedido #${m.pedidoId}`;
    if (m.compraId) return proveedores.get(m.compraId) ?? "";
    if (m.tipo === "conteo" && m.stockDespues !== null) return `Había ${textoStock(m.stockDespues - m.cantidad, porId.get(m.insumoId)?.unidad ?? "u")}`;
    return m.motivo ?? "";
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Movimientos de stock" icono={History} onVolver={onVolver} />
      <div className="grid gap-2 sm:grid-cols-2">
        <select value={tipo} onChange={(e) => setTipo(e.target.value as FiltroTipo)} aria-label="Tipo de movimiento" className={claseCampo}>
          <option value="sin-ventas">Todo menos ventas</option>
          <option value="todos">Todo (con ventas)</option>
          {(Object.keys(NOMBRE_MOVIMIENTO) as TipoMovimiento[]).map((t) => (
            <option key={t} value={t}>
              Solo {NOMBRE_MOVIMIENTO[t]}
            </option>
          ))}
        </select>
        <SelectorInsumo
          valor={insumoId}
          opciones={datos.insumos.filter((i) => i.tipo === "compra")}
          onCambiar={setInsumoId}
          etiqueta="Insumo"
          textoVacio="Todos los insumos"
        />
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}
      {!error && lista === null && <p className="text-texto-suave">Cargando…</p>}
      {lista?.length === 0 && <p className="text-texto-suave">No hay movimientos con ese filtro.</p>}
      {lista && lista.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-texto-suave">
              <tr>
                <th className="py-1 pr-3 font-normal">Cuándo</th>
                <th className="py-1 pr-3 font-normal">Qué</th>
                <th className="py-1 pr-3 font-normal">Insumo</th>
                <th className="py-1 pr-3 text-right font-normal">Cantidad</th>
                <th className="py-1 pr-3 text-right font-normal">Quedó</th>
                {datos.verCostos && <th className="py-1 pr-3 text-right font-normal">$</th>}
                <th className="py-1 font-normal">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ki/10 tabular-nums">
              {lista.map((m) => {
                const insumo = porId.get(m.insumoId);
                const unidad = insumo?.unidad ?? "u";
                const IconoTipo = ICONO_MOVIMIENTO[m.tipo];
                return (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-texto-suave">{textoFechaHora(m.creadoEn)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-3">
                      <span className="inline-flex items-center gap-1.5">
                        <IconoTipo size={16} className="text-texto-suave" aria-hidden />
                        {NOMBRE_MOVIMIENTO[m.tipo]}
                      </span>
                    </td>
                    <td className="py-1.5 pr-3">{insumo?.nombre ?? "—"}</td>
                    <td className={`whitespace-nowrap py-1.5 pr-3 text-right ${m.cantidad < 0 ? "text-rosa" : "text-green-300"}`}>
                      {m.tipo === "inicial" ? textoStock(m.stockDespues ?? 0, unidad) : textoCambio(m.cantidad, unidad)}
                    </td>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-right">
                      {m.stockDespues === null ? <span className="text-texto-suave">sin contar</span> : textoStock(m.stockDespues, unidad)}
                    </td>
                    {datos.verCostos && (
                      <td className="whitespace-nowrap py-1.5 pr-3 text-right text-texto-suave">
                        {m.tipo === "inicial" ? "" : formatearPrecio(Math.round(Math.abs(m.cantidad) * (m.costoUnitario ?? 0)))}
                      </td>
                    )}
                    <td className="py-1.5 text-texto-suave">{detalle(m)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {lista.length === LIMITE && <p className="mt-2 text-sm text-texto-suave">Se muestran los últimos {LIMITE}. Filtrá por insumo para ver más atrás.</p>}
        </div>
      )}
    </div>
  );
}
