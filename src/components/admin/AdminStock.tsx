"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, History, ListChecks, Rocket, RotateCw, ShoppingCart, Trash2 } from "lucide-react";
import { CATEGORIAS_INSUMO, leerNumero } from "@/lib/costos";
import { formatearPrecio } from "@/lib/formato";
import {
  consumoDiario,
  desdeVisible,
  diasQueAlcanza,
  DIAS_MINIMO_SUGERIDO,
  estadoStock,
  minimoSugerido,
  textoCampo,
  textoStock,
  unidadVisible,
  valorDelStock,
  type EstadoStock,
  type InsumoStock,
} from "@/lib/stock";
import { guardarAjustesStock, mensajeErrorStock, traerDatosStock, type DatosStock } from "@/lib/stock-datos";
import { Aviso, Campo, claseCampo } from "./campos";
import { Indicador } from "./metricas/Graficos";
import { CargarCompra, type LineaCompraEditable } from "./stock/CargarCompra";
import { CargarMerma } from "./stock/CargarMerma";
import { claseBotonPrincipal, claseBotonSecundario, diasDesde, Encabezado, EtiquetaEstado } from "./stock/comun";
import { Conteo } from "./stock/Conteo";
import { ListaCompras } from "./stock/ListaCompras";
import { Movimientos } from "./stock/Movimientos";

// Stock (/admin → Stock): cuánto hay de cada insumo, compras, conteos, mermas,
// lista de compras y movimientos. Cada pedido que pasa a "En preparación"
// descuenta solo los insumos de su receta (lo hace la base de datos).

type Vista =
  | { tipo: "resumen" }
  | { tipo: "compra"; lineas?: LineaCompraEditable[]; proveedor?: string }
  | { tipo: "conteo" }
  | { tipo: "merma" }
  | { tipo: "lista" }
  | { tipo: "movimientos"; insumoId?: number }
  | { tipo: "insumo"; id: number };

type Filtro = "todos" | "problemas" | "sin-control";

/** verCostos = false (encargado): la pantalla no muestra plata y la base tampoco se la da (0033). */
export function AdminStock({ verCostos = true }: { verCostos?: boolean }) {
  const [datos, setDatos] = useState<DatosStock | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>({ tipo: "resumen" });
  const [aviso, setAviso] = useState<string | null>(null);
  const [reintentando, setReintentando] = useState(false);

  const recargar = useCallback(async () => {
    try {
      setDatos(await traerDatosStock(verCostos));
      setError(null);
    } catch (e) {
      setError(mensajeErrorStock(e));
    }
  }, [verCostos]);

  useEffect(() => {
    // La primera carga arranca acá; los datos llegan después.
    const espera = window.setTimeout(() => void recargar(), 0);
    return () => window.clearTimeout(espera);
  }, [recargar]);

  async function reintentar() {
    setReintentando(true);
    await recargar();
    setReintentando(false);
  }

  // Aviso de error con su botón para volver a probar.
  const avisoError = error && (
    <div className="flex flex-col gap-2">
      <Aviso tipo="error">{error}</Aviso>
      <button type="button" onClick={() => void reintentar()} disabled={reintentando} className="boton boton-borde boton-chico self-start">
        <RotateCw size={16} aria-hidden /> {reintentando ? "Reintentando…" : "Reintentar"}
      </button>
    </div>
  );

  // Sin datos todavía: el error (si falló la primera carga) o "Cargando".
  if (!datos) return avisoError || <p className="text-texto-suave">Cargando stock…</p>;

  /** Vuelve al resumen (con un aviso si se guardó algo) y relee el stock. */
  function terminar(texto: string | null) {
    setVista({ tipo: "resumen" });
    setAviso(texto);
    window.scrollTo({ top: 0 });
    if (texto) void recargar();
  }

  const irA = (v: Vista) => {
    setAviso(null);
    setVista(v);
    window.scrollTo({ top: 0 });
  };

  /** La vista elegida (resumen, compra, conteo…). */
  const pantalla = () => {
    switch (vista.tipo) {
      case "compra":
        return <CargarCompra datos={datos} lineasIniciales={vista.lineas} proveedorInicial={vista.proveedor} onTerminar={terminar} />;
      case "conteo":
        return <Conteo datos={datos} onTerminar={terminar} />;
      case "merma":
        return <CargarMerma datos={datos} onCambio={() => void recargar()} onVolver={() => terminar(null)} />;
      case "lista":
        return (
          <ListaCompras
            datos={datos}
            onCargarCompra={(lineas, proveedor) => irA({ tipo: "compra", lineas, proveedor })}
            onVolver={() => terminar(null)}
          />
        );
      case "movimientos":
        return <Movimientos datos={datos} insumoInicial={vista.insumoId ?? null} onVolver={() => terminar(null)} />;
      case "insumo": {
        const insumo = datos.insumos.find((i) => i.id === vista.id);
        if (!insumo) return null;
        return (
          <AjustesInsumo
            key={insumo.id}
            insumo={insumo}
            consumo={datos.consumo.get(insumo.id)}
            proveedores={datos.proveedores}
            onVerMovimientos={() => irA({ tipo: "movimientos", insumoId: insumo.id })}
            onTerminar={terminar}
          />
        );
      }
      default:
        return <Resumen datos={datos} aviso={aviso} irA={irA} />;
    }
  };

  // Si falla una recarga cuando ya había datos, el aviso va arriba y la pantalla sigue como estaba
  // (no se pierde lo que se estaba haciendo, ej.: el resultado de un conteo).
  // El contenedor está siempre, con o sin error: así React no vuelve a armar la vista de abajo.
  return (
    <div className="flex flex-col gap-4">
      {avisoError}
      {pantalla()}
    </div>
  );
}

function Resumen({ datos, aviso, irA }: { datos: DatosStock; aviso: string | null; irA: (v: Vista) => void }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const deCompra = datos.insumos.filter((i) => i.tipo === "compra" && (i.activo || i.controlaStock));
  const estados = new Map<number, EstadoStock>(deCompra.map((i) => [i.id, estadoStock(i)]));
  const contados = deCompra.filter((i) => i.controlaStock).length;
  const bajos = deCompra.filter((i) => estados.get(i.id) === "bajo").length;
  const agotados = deCompra.filter((i) => estados.get(i.id) === "agotado").length;
  const visibles = deCompra.filter((i) => {
    const estado = estados.get(i.id);
    if (filtro === "problemas") return estado === "bajo" || estado === "agotado";
    if (filtro === "sin-control") return estado === "sin-control";
    return true;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => irA({ tipo: "compra" })} className={claseBotonPrincipal}>
          <ShoppingCart size={18} aria-hidden /> Cargar compra
        </button>
        <button type="button" onClick={() => irA({ tipo: "conteo" })} className={claseBotonSecundario}>
          <ClipboardList size={18} aria-hidden /> Contar stock
        </button>
        <button type="button" onClick={() => irA({ tipo: "merma" })} className={claseBotonSecundario}>
          <Trash2 size={18} aria-hidden /> Cargar merma
        </button>
        <button type="button" onClick={() => irA({ tipo: "lista" })} className={claseBotonSecundario}>
          <ListChecks size={18} aria-hidden /> Lista de compras
        </button>
        <button type="button" onClick={() => irA({ tipo: "movimientos" })} className={claseBotonSecundario}>
          <History size={18} aria-hidden /> Movimientos
        </button>
      </div>

      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}

      {contados === 0 && (
        <section className="panel flex flex-col gap-2 border-ki/40 bg-ki/5 p-4">
          <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
            <Rocket size={20} className="text-ki" aria-hidden /> Cómo empezar a controlar el stock
          </h2>
          <ol className="list-decimal pl-5 text-sm leading-relaxed">
            <li>Revisá que los insumos y sus precios estén bien (pestaña Insumos) y que cada producto tenga su receta.</li>
            <li>
              Tocá <strong>Contar stock</strong> y anotá cuánto hay de cada cosa. Ese es el punto de partida.
            </li>
            <li>
              Desde ahí, cada pedido que la cocina pasa a <strong>En preparación</strong> descuenta solo lo que lleva, y si se
              cancela, lo devuelve.
            </li>
            <li>Cargá cada compra y cada merma. Una vez por semana, volvé a contar para ver si cierra.</li>
          </ol>
        </section>
      )}

      {datos.agotados.length > 0 && (
        <Aviso tipo="error">
          Agotados en la tienda por falta de stock: {datos.agotados.join(", ")}. Vuelven solos cuando cargás una compra o un
          conteo.
        </Aviso>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Indicador titulo="Insumos contados" valor={`${contados} de ${deCompra.length}`} />
        <Indicador titulo="Bajo el mínimo" valor={String(bajos)} />
        <Indicador titulo="Sin stock" valor={String(agotados)} />
        {datos.verCostos && <Indicador titulo="Valor del stock" valor={formatearPrecio(Math.round(valorDelStock(deCompra)))} />}
        <Indicador
          titulo="Último conteo"
          valor={
            datos.ultimoConteo === null
              ? "Nunca"
              : diasDesde(datos.ultimoConteo) === 0
                ? "Hoy"
                : `Hace ${diasDesde(datos.ultimoConteo)} ${diasDesde(datos.ultimoConteo) === 1 ? "día" : "días"}`
          }
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar insumos">
        {(
          [
            ["todos", "Todos"],
            ["problemas", `Para reponer (${bajos + agotados})`],
            ["sin-control", `Sin contar (${deCompra.length - contados})`],
          ] as [Filtro, string][]
        ).map(([id, texto]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFiltro(id)}
            aria-pressed={filtro === id}
            className={`boton boton-chico rounded-full ${filtro === id ? "boton-principal" : "boton-borde"}`}
          >
            {texto}
          </button>
        ))}
      </div>

      {visibles.length === 0 && <p className="text-texto-suave">No hay insumos con ese filtro.</p>}

      {CATEGORIAS_INSUMO.map((cat) => {
        const lista = visibles.filter((i) => i.categoria === cat.id);
        if (lista.length === 0) return null;
        return (
          <section key={cat.id} className="panel flex flex-col gap-1 p-4">
            <h2 className="font-titulos font-bold">{cat.titulo}</h2>
            <div className="overflow-x-auto">
              {/* Anchos fijos: así las columnas quedan alineadas entre una categoría y otra. */}
              <table className="w-full min-w-[40rem] table-fixed text-sm">
                <colgroup>
                  <col className="w-[30%]" />
                  <col className="w-[13%]" />
                  <col className="w-[11%]" />
                  <col className="w-[15%]" />
                  <col className="w-[12%]" />
                  <col className="w-[19%]" />
                </colgroup>
                <thead className="text-left text-texto-suave">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Insumo</th>
                    <th className="py-1 pr-3 text-right font-normal">Hay</th>
                    <th className="py-1 pr-3 text-right font-normal">Mínimo</th>
                    <th className="py-1 pr-3 text-right font-normal">Se usa por semana</th>
                    <th className="py-1 pr-3 text-right font-normal">Alcanza para</th>
                    <th className="py-1 font-normal">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ki/10 tabular-nums">
                  {lista.map((insumo) => {
                    const porDia = consumoDiario(datos.consumo.get(insumo.id));
                    const dias = diasQueAlcanza(insumo, porDia);
                    return (
                      <tr
                        key={insumo.id}
                        onClick={() => irA({ tipo: "insumo", id: insumo.id })}
                        className="cursor-pointer hover:bg-ki/5"
                      >
                        <td className="py-2 pr-3">
                          <button type="button" className="text-left font-semibold hover:underline">
                            {insumo.nombre}
                          </button>
                          {insumo.proveedor && <span className="block text-xs text-texto-suave">{insumo.proveedor}</span>}
                        </td>
                        <td className={`py-2 pr-3 text-right ${insumo.controlaStock && insumo.stock <= 0 ? "text-rosa" : ""}`}>
                          {insumo.controlaStock ? textoStock(insumo.stock, insumo.unidad) : "—"}
                        </td>
                        <td className="py-2 pr-3 text-right text-texto-suave">
                          {insumo.stockMinimo === null ? "—" : textoStock(insumo.stockMinimo, insumo.unidad)}
                        </td>
                        <td className="py-2 pr-3 text-right text-texto-suave">
                          {porDia > 0 ? textoStock(porDia * 7, insumo.unidad) : "—"}
                        </td>
                        <td className="py-2 pr-3 text-right">
                          {dias === null ? "—" : dias >= 60 ? "+60 días" : `${Math.floor(dias)} ${Math.floor(dias) === 1 ? "día" : "días"}`}
                        </td>
                        <td className="py-2">
                          <EtiquetaEstado estado={estados.get(insumo.id) ?? "sin-control"} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AjustesInsumo({
  insumo,
  consumo,
  proveedores,
  onVerMovimientos,
  onTerminar,
}: {
  insumo: InsumoStock;
  consumo: number | undefined;
  proveedores: string[];
  onVerMovimientos: () => void;
  onTerminar: (texto: string | null) => void;
}) {
  const [minimo, setMinimo] = useState(insumo.stockMinimo === null ? "" : textoCampo(insumo.stockMinimo, insumo.unidad));
  const [proveedor, setProveedor] = useState(insumo.proveedor ?? "");
  const [conteoDiario, setConteoDiario] = useState(insumo.conteoDiario);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const porDia = consumoDiario(consumo);
  const sugerido = minimoSugerido(porDia, insumo.unidad);
  const dias = diasQueAlcanza(insumo, porDia);

  async function guardar() {
    setError(null);
    let stockMinimo: number | null = null;
    if (minimo.trim() !== "") {
      const valor = leerNumero(minimo);
      if (valor === null || valor < 0) return setError("Revisá el stock mínimo.");
      stockMinimo = desdeVisible(valor, insumo.unidad);
    }
    setGuardando(true);
    try {
      await guardarAjustesStock(insumo.id, { stockMinimo, proveedor: proveedor.trim() || null, conteoDiario });
      onTerminar(`"${insumo.nombre}" guardado.`);
    } catch (e) {
      setError(mensajeErrorStock(e, "No se pudo guardar. Revisá la conexión."));
      setGuardando(false);
    }
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo={insumo.nombre} onVolver={() => onTerminar(null)}>
        <EtiquetaEstado estado={estadoStock(insumo)} />
      </Encabezado>

      {insumo.sinStockConfirmado && (
        <Aviso tipo="error">
          Confirmaron que no hay: los productos que lo llevan están agotados en la tienda. Vuelven solos cuando cargás una
          compra o un conteo.
        </Aviso>
      )}
      {insumo.hayConfirmadoEn && (
        <Aviso tipo="ok">
          El sistema lo da en cero, pero confirmaron que hay: se sigue vendiendo. Contalo para que el número vuelva a ser
          real.
        </Aviso>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Indicador titulo="Hay" valor={insumo.controlaStock ? textoStock(insumo.stock, insumo.unidad) : "Sin contar"} />
        <Indicador titulo="Se usa por semana" valor={porDia > 0 ? textoStock(porDia * 7, insumo.unidad) : "—"} />
        <Indicador titulo="Alcanza para" valor={dias === null ? "—" : `${Math.floor(dias)} ${Math.floor(dias) === 1 ? "día" : "días"}`} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Campo
          etiqueta={`Stock mínimo (${unidadVisible(insumo.unidad)})`}
          ayuda="Cuando baja de acá, aparece como “Bajo el mínimo” y entra en la lista de compras. Vacío = sin mínimo."
        >
          <div className="flex gap-2">
            <input
              inputMode="decimal"
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              placeholder="—"
              className={`${claseCampo} w-full min-w-0 text-right`}
            />
            {sugerido !== null && (
              <button
                type="button"
                onClick={() => setMinimo(textoCampo(sugerido, insumo.unidad))}
                className="boton boton-borde boton-chico"
                title={`Lo que se usa en ${DIAS_MINIMO_SUGERIDO} días`}
              >
                Sugerido: {textoStock(sugerido, insumo.unidad)}
              </button>
            )}
          </div>
        </Campo>
        <Campo etiqueta="Proveedor" ayuda="Sirve para separar la lista de compras.">
          <input
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
            list="proveedores-insumo"
            maxLength={60}
            placeholder="Ej.: Carnicería Don José"
            className={claseCampo}
          />
          <datalist id="proveedores-insumo">
            {proveedores.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Campo>
      </div>

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={conteoDiario}
          onChange={(e) => setConteoDiario(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-ki"
        />
        <span>
          <span className="font-semibold">Contarlo todos los días</span>
          <span className="block text-sm text-texto-suave">
            Para los insumos clave (carne, pan, bacon…): aparecen primero en «Contar stock» y Alertas avisa si un día no se
            contaron.
          </span>
        </span>
      </label>

      {sugerido !== null && (
        <p className="text-sm text-texto-suave">
          El sugerido es lo que se usa en {DIAS_MINIMO_SUGERIDO} días (entre una compra y otra, más un margen), según las
          últimas 4 semanas.
        </p>
      )}

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => void guardar()} disabled={guardando} className={claseBotonPrincipal}>
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" onClick={onVerMovimientos} className={claseBotonSecundario}>
          <History size={18} aria-hidden /> Ver sus movimientos
        </button>
        <button type="button" onClick={() => onTerminar(null)} className="boton boton-fantasma">
          Cancelar
        </button>
      </div>
    </div>
  );
}
