"use client";

import { useState } from "react";
import { ShoppingCart, TrendingDown, TrendingUp, X } from "lucide-react";
import { IconoAgregar } from "@/components/ui/iconos";
import { leerNumero, textoPesos } from "@/lib/costos";
import { formatearPrecio } from "@/lib/formato";
import { textoStock, type InsumoStock } from "@/lib/stock";
import { mensajeErrorStock, registrarCompra, type DatosStock } from "@/lib/stock-datos";
import { Aviso, Campo, claseCampo } from "../campos";
import { claseBotonPrincipal, Encabezado, hoyArgentina, SelectorInsumo } from "./comun";

// Cargar una compra: suma al stock y, si cambió el precio, actualiza el costo del insumo
// (y con eso los costos de todas las recetas que lo usan).

export interface LineaCompraEditable {
  clave: number;
  insumoId: number | null;
  /** Texto del campo: cuántas "compras" del insumo (cajas, kg, docenas…). */
  paquetes: string;
  /** Texto del campo: lo que se pagó por la línea. Vacío = al precio actual. */
  total: string;
  actualizarPrecio: boolean;
}

let ultimaClave = 0;
export function nuevaLineaCompra(insumoId: number | null = null, paquetes = "", total = ""): LineaCompraEditable {
  ultimaClave += 1;
  return { clave: ultimaClave, insumoId, paquetes, total, actualizarPrecio: true };
}

export function CargarCompra({
  datos,
  lineasIniciales,
  proveedorInicial = "",
  onTerminar,
}: {
  datos: DatosStock;
  lineasIniciales?: LineaCompraEditable[];
  proveedorInicial?: string;
  onTerminar: (texto: string | null) => void;
}) {
  const [proveedor, setProveedor] = useState(proveedorInicial);
  const [fecha, setFecha] = useState(hoyArgentina);
  const [nota, setNota] = useState("");
  const [lineas, setLineas] = useState<LineaCompraEditable[]>(() =>
    lineasIniciales && lineasIniciales.length > 0 ? lineasIniciales : [nuevaLineaCompra()],
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const porId = new Map(datos.insumos.map((i) => [i.id, i]));
  const opciones = datos.insumos.filter((i) => i.tipo === "compra" && (i.activo || lineas.some((l) => l.insumoId === i.id)));

  function cambiar(clave: number, cambios: Partial<LineaCompraEditable>) {
    setLineas((lista) => lista.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)));
  }

  /**
   * Total de una línea: lo escrito o, si está vacío, al precio actual.
   * El encargado no ve los costos (no le llegan de la base), así que tiene que escribir el precio.
   */
  function totalDe(linea: LineaCompraEditable, insumo: InsumoStock | undefined): number | null {
    const paquetes = leerNumero(linea.paquetes);
    if (linea.total.trim() !== "") return leerNumero(linea.total);
    if (!datos.verCostos || !insumo || paquetes === null) return null;
    return paquetes * (insumo.costoCompra ?? 0);
  }

  const totalCompra = lineas.reduce((suma, l) => {
    const t = l.insumoId === null ? null : totalDe(l, porId.get(l.insumoId));
    return suma + (t ?? 0);
  }, 0);

  async function guardar() {
    setError(null);
    const usadas = lineas.filter((l) => l.insumoId !== null || l.paquetes.trim() !== "" || l.total.trim() !== "");
    if (usadas.length === 0) return setError("Agregá al menos un producto a la compra.");
    const vistos = new Set<number>();
    const listas = [];
    for (const linea of usadas) {
      const insumo = linea.insumoId === null ? undefined : porId.get(linea.insumoId);
      if (!insumo) return setError("Elegí el insumo en cada fila (o quitá la fila vacía).");
      if (vistos.has(insumo.id)) return setError(`"${insumo.nombre}" está dos veces. Juntalo en una sola fila.`);
      vistos.add(insumo.id);
      const paquetes = leerNumero(linea.paquetes);
      if (paquetes === null || paquetes <= 0) return setError(`Escribí cuántas compraste de "${insumo.nombre}".`);
      const total = totalDe(linea, insumo);
      if (total === null || total < 0) return setError(`Revisá el precio de "${insumo.nombre}".`);
      // El encargado no cambia costos: si el precio es otro, la base le deja un aviso al admin (0037).
      listas.push({ insumoId: insumo.id, paquetes, total, actualizarPrecio: datos.verCostos && linea.actualizarPrecio });
    }

    setGuardando(true);
    try {
      await registrarCompra({ proveedor: proveedor.trim(), fecha, nota: nota.trim(), lineas: listas });
      const sinControl = listas.filter((l) => !porId.get(l.insumoId)?.controlaStock).length;
      onTerminar(
        `Compra guardada: ${listas.length} ${listas.length === 1 ? "producto" : "productos"} por ${formatearPrecio(Math.round(totalCompra))}.` +
          (sinControl > 0
            ? ` ${sinControl === 1 ? "Un insumo todavía no se contó" : `${sinControl} insumos todavía no se contaron`}: su stock empieza a llevarse con el primer conteo.`
            : ""),
      );
    } catch (e) {
      setError(mensajeErrorStock(e, "No se pudo guardar la compra. Revisá la conexión."));
      setGuardando(false);
    }
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Cargar compra" icono={ShoppingCart} onVolver={() => onTerminar(null)} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Campo etiqueta="Proveedor">
          <input
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
            list="proveedores-compra"
            maxLength={60}
            placeholder="Ej.: Carnicería Don José"
            className={claseCampo}
          />
          <datalist id="proveedores-compra">
            {datos.proveedores.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Campo>
        <Campo etiqueta="Fecha">
          <input type="date" value={fecha} max={hoyArgentina()} onChange={(e) => setFecha(e.target.value)} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Nota (opcional)">
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Ej.: factura 0001-2345" className={claseCampo} />
        </Campo>
      </div>

      <div className="flex flex-col gap-3">
        {lineas.map((linea) => {
          const insumo = linea.insumoId === null ? undefined : porId.get(linea.insumoId);
          const paquetes = leerNumero(linea.paquetes);
          const total = totalDe(linea, insumo);
          const precioNuevo = paquetes && total !== null && linea.total.trim() !== "" ? total / paquetes : null;
          const cambioPrecio =
            precioNuevo !== null && insumo?.costoCompra ? (precioNuevo - insumo.costoCompra) / insumo.costoCompra : null;
          return (
            <div key={linea.clave} className="flex flex-col gap-2 rounded-lg bg-hundido/20 p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <SelectorInsumo valor={linea.insumoId} opciones={opciones} onCambiar={(id) => cambiar(linea.clave, { insumoId: id })} />
                <button
                  type="button"
                  onClick={() => setLineas((lista) => lista.filter((l) => l.clave !== linea.clave))}
                  aria-label="Quitar fila"
                  className="boton boton-peligro boton-icono"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-sm text-texto-suave">
                    Cantidad{insumo ? ` (cada una: ${insumo.presentacion?.trim() || textoStock(insumo.cantidadCompra ?? 0, insumo.unidad)})` : ""}
                  </span>
                  <input
                    inputMode="decimal"
                    value={linea.paquetes}
                    onChange={(e) => cambiar(linea.clave, { paquetes: e.target.value })}
                    placeholder="Ej.: 2"
                    className={`${claseCampo} text-right`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-sm text-texto-suave">Pagaste en total por esto ($)</span>
                  <input
                    inputMode="decimal"
                    value={linea.total}
                    onChange={(e) => cambiar(linea.clave, { total: e.target.value })}
                    placeholder={datos.verCostos && insumo && paquetes ? `${formatearPrecio((insumo.costoCompra ?? 0) * paquetes)} (precio actual)` : "Ej.: 19000"}
                    className={`${claseCampo} text-right`}
                  />
                </label>
              </div>
              {insumo && paquetes !== null && paquetes > 0 && (
                <p className="text-sm text-texto-suave">
                  Entran {textoStock(paquetes * (insumo.cantidadCompra ?? 0), insumo.unidad)}.
                  {datos.verCostos && precioNuevo !== null && insumo.costoCompra !== null && (
                    <>
                      {" "}
                      Cada una sale {textoPesos(precioNuevo)} (antes {textoPesos(insumo.costoCompra)}
                      {cambioPrecio !== null && Math.abs(cambioPrecio) >= 0.005 && (
                        <strong className={cambioPrecio > 0 ? "text-rosa" : "text-green-300"}>
                          {" "}
                          ·{" "}
                          {cambioPrecio > 0 ? (
                            <TrendingUp size={14} className="inline align-[-2px]" aria-label="subió" />
                          ) : (
                            <TrendingDown size={14} className="inline align-[-2px]" aria-label="bajó" />
                          )}{" "}
                          {cambioPrecio > 0 ? "+" : ""}
                          {Math.round(cambioPrecio * 100)}%
                        </strong>
                      )}
                      ).
                    </>
                  )}
                </p>
              )}
              {datos.verCostos && cambioPrecio !== null && Math.abs(cambioPrecio) >= 0.005 && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={linea.actualizarPrecio}
                    onChange={(e) => cambiar(linea.clave, { actualizarPrecio: e.target.checked })}
                  />
                  Actualizar el precio del insumo (se recalculan los costos de las recetas)
                </label>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setLineas((lista) => [...lista, nuevaLineaCompra()])}
          className="boton boton-borde boton-chico self-start border-dashed"
        >
          <IconoAgregar size={16} aria-hidden /> Agregar producto
        </button>
      </div>

      <p className="font-titulos text-lg font-bold tabular-nums">Total: {formatearPrecio(Math.round(totalCompra))}</p>
      <p className="text-sm text-texto-suave">
        {datos.verCostos
          ? "Si dejás el precio vacío, se toma el precio actual del insumo."
          : "Escribí lo que pagaste por cada producto (sale de la factura o el ticket). Si cambió el precio, el admin lo revisa."}
      </p>

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="flex gap-3">
        <button type="button" onClick={() => void guardar()} disabled={guardando} className={claseBotonPrincipal}>
          {guardando ? "Guardando…" : "Guardar compra"}
        </button>
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma">
          Cancelar
        </button>
      </div>
    </div>
  );
}
