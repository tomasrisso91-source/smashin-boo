"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { costosUnitarios, leerNumero } from "@/lib/costos";
import { formatearPrecio } from "@/lib/formato";
import { desdeVisible, MOTIVOS_MERMA, textoStock, unidadVisible, type Movimiento } from "@/lib/stock";
import { mensajeErrorStock, registrarMerma, traerMovimientos, type DatosStock } from "@/lib/stock-datos";
import { Aviso, claseCampo } from "../campos";
import { claseBotonPrincipal, Encabezado, SelectorInsumo, textoFechaHora } from "./comun";

// Mermas: lo que se tira (se quemó, se cayó, venció…). Se puede cargar un insumo
// de compra o una preparación (ej.: "2 medallones"): la base descuenta lo que lleva.

export function CargarMerma({
  datos,
  onCambio,
  onVolver,
}: {
  datos: DatosStock;
  /** Se guardó una merma: hay que volver a leer el stock. */
  onCambio: () => void;
  onVolver: () => void;
}) {
  const [insumoId, setInsumoId] = useState<number | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState<string>(MOTIVOS_MERMA[0]);
  const [detalle, setDetalle] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ultimas, setUltimas] = useState<Movimiento[] | null>(null);

  const cargarUltimas = useCallback(async () => {
    try {
      setUltimas(await traerMovimientos({ verCostos: datos.verCostos, tipo: "merma", limite: 30 }));
    } catch {
      setUltimas([]);
    }
  }, [datos.verCostos]);

  useEffect(() => {
    const espera = window.setTimeout(() => void cargarUltimas(), 0);
    return () => window.clearTimeout(espera);
  }, [cargarUltimas]);

  const porId = new Map(datos.insumos.map((i) => [i.id, i]));
  const opciones = datos.insumos.filter(
    (i) => i.activo && (i.tipo === "compra" || datos.preparacionesConReceta.has(i.id)),
  );
  const insumo = insumoId === null ? undefined : porId.get(insumoId);
  const valor = leerNumero(cantidad);
  const enUnidad = insumo && valor !== null ? desdeVisible(valor, insumo.unidad) : null;
  const costos = costosUnitarios(datos.insumos, datos.items);
  const costoEstimado = insumo && enUnidad !== null ? enUnidad * (costos.get(insumo.id)?.costo ?? 0) : null;

  async function guardar() {
    setAviso(null);
    if (!insumo) return setAviso({ tipo: "error", texto: "Elegí qué se tiró." });
    if (enUnidad === null || enUnidad <= 0) return setAviso({ tipo: "error", texto: "Escribí la cantidad (mayor a 0)." });
    const textoMotivo = motivo === "Otro" ? detalle.trim() || "Otro" : detalle.trim() ? `${motivo}: ${detalle.trim()}` : motivo;
    setGuardando(true);
    try {
      await registrarMerma(insumo.id, enUnidad, textoMotivo.slice(0, 60));
      setAviso({ tipo: "ok", texto: `Merma guardada: ${textoStock(enUnidad, insumo.unidad)} de ${insumo.nombre}.` });
      setCantidad("");
      setDetalle("");
      onCambio();
      void cargarUltimas();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeErrorStock(e, "No se pudo guardar la merma. Revisá la conexión.") });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Cargar merma" icono={Trash2} onVolver={onVolver} />
      <p className="text-sm text-texto-suave">
        Lo que se tira y no se vendió. Si elegís una preparación (ej.: medallón), se descuentan los insumos que lleva.
      </p>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <SelectorInsumo valor={insumoId} opciones={opciones} onCambiar={setInsumoId} textoVacio="¿Qué se tiró?" />
        <label className="flex items-center gap-1.5">
          <input
            inputMode="decimal"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            aria-label={`Cantidad${insumo ? ` en ${unidadVisible(insumo.unidad)}` : ""}`}
            placeholder="Cantidad"
            className={`${claseCampo} w-full min-w-0 text-right`}
          />
          <span className="w-5 text-sm text-texto-suave">{insumo ? unidadVisible(insumo.unidad) : ""}</span>
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">Motivo</legend>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS_MERMA.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMotivo(m)}
              aria-pressed={motivo === m}
              className={`boton boton-chico rounded-full ${motivo === m ? "boton-principal" : "boton-borde"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <input
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          maxLength={40}
          placeholder={motivo === "Otro" ? "¿Qué pasó?" : "Detalle (opcional)"}
          aria-label="Detalle del motivo"
          className={claseCampo}
        />
      </fieldset>

      {datos.verCostos && costoEstimado !== null && costoEstimado > 0 && (
        <p className="text-sm text-texto-suave">Se pierden aprox. {formatearPrecio(Math.round(costoEstimado))} de mercadería.</p>
      )}

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <button type="button" onClick={() => void guardar()} disabled={guardando} className={`${claseBotonPrincipal} self-start`}>
        {guardando ? "Guardando…" : "Guardar merma"}
      </button>

      <section className="flex flex-col gap-2">
        <h3 className="font-titulos font-bold">Últimas mermas</h3>
        {ultimas === null && <p className="text-sm text-texto-suave">Cargando…</p>}
        {ultimas?.length === 0 && <p className="text-sm text-texto-suave">Todavía no hay mermas cargadas.</p>}
        {ultimas && ultimas.length > 0 && (
          <ul className="divide-y divide-ki/10 text-sm">
            {ultimas.map((m) => {
              const del = porId.get(m.insumoId);
              return (
                <li key={m.id} className="flex flex-wrap gap-x-3 py-1.5">
                  <span className="w-28 text-texto-suave">{textoFechaHora(m.creadoEn)}</span>
                  <span className="min-w-32 flex-1">
                    {del?.nombre ?? "Insumo borrado"} · {del ? textoStock(Math.abs(m.cantidad), del.unidad) : ""}
                  </span>
                  <span className="text-texto-suave">{m.motivo}</span>
                  {datos.verCostos && (
                    <span className="w-20 text-right tabular-nums">
                      {formatearPrecio(Math.round(Math.abs(m.cantidad) * (m.costoUnitario ?? 0)))}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
