"use client";

import { useEffect, useState } from "react";
import { CircleCheck, ClipboardList, Search, TrendingUp } from "lucide-react";
import { CATEGORIAS_INSUMO, leerNumero } from "@/lib/costos";
import { formatearPrecio } from "@/lib/formato";
import {
  brechaInventario,
  desdeVisible,
  resultadoConteo,
  textoCambio,
  textoStock,
  unidadVisible,
  type ResultadoConteo,
} from "@/lib/stock";
import { conteoAnterior, mensajeErrorStock, registrarConteo, traerMovimientos, ventasEntre, type DatosStock } from "@/lib/stock-datos";
import { Aviso, claseCampo } from "../campos";
import { claseBotonPrincipal, Encabezado } from "./comun";

// Conteo físico (inventario), pensado para hacerlo con el celular recorriendo el depósito.
// No hace falta contar todo: se guardan solo los insumos que tienen un número.
// Lo escrito se guarda en el celular mientras tanto, por si se cierra la pantalla.

const CLAVE_BORRADOR = "smashing-conteo-borrador";

interface Borrador {
  valores: Record<number, string>;
  nota: string;
}

function leerBorrador(): Borrador {
  if (typeof window === "undefined") return { valores: {}, nota: "" };
  try {
    const guardado = JSON.parse(window.localStorage.getItem(CLAVE_BORRADOR) ?? "null") as Borrador | null;
    if (guardado && typeof guardado.valores === "object") return { valores: guardado.valores, nota: guardado.nota ?? "" };
  } catch {
    // borrador roto: se empieza de cero
  }
  return { valores: {}, nota: "" };
}

export function Conteo({ datos, onTerminar }: { datos: DatosStock; onTerminar: (texto: string | null) => void }) {
  const [borrador, setBorrador] = useState<Borrador>(leerBorrador);
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ datos: ResultadoConteo; brecha: number | null; ventas: number } | null>(null);

  useEffect(() => {
    window.localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(borrador));
  }, [borrador]);

  const insumos = datos.insumos.filter((i) => i.tipo === "compra" && (i.activo || i.controlaStock));
  // Conteo del día: los insumos clave y los que el sistema da en cero pero dijeron "No, hay".
  const delDia = insumos.filter((i) => i.activo && (i.conteoDiario || i.hayConfirmadoEn !== null));
  const [soloDelDia, setSoloDelDia] = useState(delDia.length > 0);
  const filtro = busqueda.trim().toLowerCase();
  const base = soloDelDia && delDia.length > 0 ? delDia : insumos;
  const visibles = filtro ? base.filter((i) => i.nombre.toLowerCase().includes(filtro)) : base;
  const cargados = insumos.filter((i) => (borrador.valores[i.id] ?? "").trim() !== "");

  async function guardar() {
    setError(null);
    const lineas = [];
    for (const insumo of cargados) {
      const valor = leerNumero(borrador.valores[insumo.id]);
      if (valor === null || valor < 0) return setError(`Revisá lo que escribiste en "${insumo.nombre}".`);
      lineas.push({ insumoId: insumo.id, contado: desdeVisible(valor, insumo.unidad) });
    }
    if (lineas.length === 0) return setError("Escribí cuánto hay de al menos un insumo.");

    setGuardando(true);

    // Paso 1: guardar el conteo. Si falla acá, no se guardó nada y se puede volver a intentar.
    let id: number;
    try {
      id = await registrarConteo(borrador.nota.trim(), lineas);
    } catch (e) {
      setError(
        mensajeErrorStock(e, "No se pudo guardar el conteo. Revisá la conexión.") +
          " Lo que escribiste quedó guardado en este celular.",
      );
      setGuardando(false);
      return;
    }
    // Ya está guardado: se borra el borrador (y se vacía la pantalla) para que nadie lo guarde dos veces.
    window.localStorage.removeItem(CLAVE_BORRADOR);
    setBorrador({ valores: {}, nota: "" });

    // Paso 2: traer el detalle para mostrar el resultado. Si esto falla, el conteo igual quedó guardado.
    try {
      const movimientos = await traerMovimientos({ verCostos: datos.verCostos, conteoId: id, limite: 1000 });
      const datosResultado = resultadoConteo(movimientos, datos.insumos);
      // La diferencia en pesos y la brecha sobre las ventas son solo para el admin.
      const anterior = datos.verCostos ? await conteoAnterior(id) : null;
      const ventas = anterior ? await ventasEntre(anterior, new Date().toISOString()) : 0;
      setResultado({ datos: datosResultado, ventas, brecha: anterior ? brechaInventario(datosResultado.diferenciaTotal, ventas) : null });
      setGuardando(false);
    } catch {
      onTerminar("Conteo guardado (no se pudo mostrar el detalle por un problema de conexión).");
    }
  }

  if (resultado) return <Resultado resultado={resultado} verCostos={datos.verCostos} onTerminar={onTerminar} />;

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Contar stock" icono={ClipboardList} onVolver={() => onTerminar(null)} />
      <p className="text-sm text-texto-suave">
        Escribí cuánto hay de cada cosa. Los que dejes vacíos no se tocan. Los gramos van en <strong className="text-texto">kg</strong>{" "}
        (ej.: 12,5) y los mililitros en <strong className="text-texto">litros</strong>. Lo que escribís queda guardado en este
        celular hasta que guardes.
      </p>
      {delDia.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Qué insumos contar">
          {(
            [
              [true, `Conteo del día (${delDia.length})`],
              [false, `Todos (${insumos.length})`],
            ] as [boolean, string][]
          ).map(([valor, texto]) => (
            <button
              key={texto}
              type="button"
              onClick={() => setSoloDelDia(valor)}
              aria-pressed={soloDelDia === valor}
              className={`boton boton-chico rounded-full ${soloDelDia === valor ? "boton-principal" : "boton-borde"}`}
            >
              {texto}
            </button>
          ))}
        </div>
      )}
      {/* Buscador con la lupa dibujada adentro del campo, a la izquierda */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-texto-suave" aria-hidden />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar insumo"
          aria-label="Buscar insumo"
          className={`${claseCampo} w-full pl-9`}
        />
      </div>

      {CATEGORIAS_INSUMO.map((cat) => {
        const lista = visibles.filter((i) => i.categoria === cat.id);
        if (lista.length === 0) return null;
        return (
          <section key={cat.id} className="flex flex-col gap-1">
            <h3 className="font-titulos font-bold">{cat.titulo}</h3>
            <ul className="divide-y divide-ki/10">
              {lista.map((insumo) => (
                <li key={insumo.id} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 py-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {insumo.nombre}
                      {insumo.hayConfirmadoEn && <span className="chip ml-2 bg-ki/15 align-middle text-ki">Dijeron que hay</span>}
                    </p>
                    <p className="text-sm text-texto-suave">
                      {insumo.controlaStock ? `Sistema: ${textoStock(insumo.stock, insumo.unidad)}` : "Primer conteo"}
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5">
                    <input
                      inputMode="decimal"
                      value={borrador.valores[insumo.id] ?? ""}
                      onChange={(e) =>
                        setBorrador((b) => ({ ...b, valores: { ...b.valores, [insumo.id]: e.target.value } }))
                      }
                      aria-label={`${insumo.nombre}, en ${unidadVisible(insumo.unidad)}`}
                      placeholder="—"
                      className={`${claseCampo} w-full min-w-0 text-right`}
                    />
                    <span className="w-5 text-sm text-texto-suave">{unidadVisible(insumo.unidad)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <input
        value={borrador.nota}
        onChange={(e) => setBorrador((b) => ({ ...b, nota: e.target.value }))}
        maxLength={200}
        placeholder="Nota (opcional). Ej.: conteo del lunes"
        aria-label="Nota del conteo"
        className={claseCampo}
      />

      {error && <Aviso tipo="error">{error}</Aviso>}

      <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center gap-3 rounded-b-xl border-t border-ki/20 bg-fondo/95 p-4 backdrop-blur">
        <button type="button" onClick={() => void guardar()} disabled={guardando} className={claseBotonPrincipal}>
          {guardando ? "Guardando…" : `Guardar conteo (${cargados.length})`}
        </button>
        <span className="text-sm text-texto-suave">
          {cargados.length} de {insumos.length} contados
        </span>
        {cargados.length > 0 && (
          <button
            type="button"
            onClick={() => window.confirm("¿Borrar todo lo escrito en este conteo?") && setBorrador({ valores: {}, nota: "" })}
            className="boton boton-fantasma boton-chico ml-auto"
          >
            Empezar de cero
          </button>
        )}
      </div>
    </div>
  );
}

function Resultado({
  resultado,
  verCostos,
  onTerminar,
}: {
  resultado: { datos: ResultadoConteo; brecha: number | null; ventas: number };
  /** false (encargado): solo las cantidades, sin pesos. */
  verCostos: boolean;
  onTerminar: (texto: string | null) => void;
}) {
  const { datos, brecha } = resultado;
  const conDiferencia = datos.filas.filter((f) => f.sistema !== null);
  const texto =
    `Conteo guardado (${datos.filas.length} ${datos.filas.length === 1 ? "insumo" : "insumos"}).` +
    (datos.iniciales > 0 ? ` ${datos.iniciales} empezaron a controlar stock.` : "");

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <Encabezado titulo="Resultado del conteo" icono={ClipboardList} onVolver={() => onTerminar(texto)} />
      <Aviso tipo="ok">{texto}</Aviso>

      {conDiferencia.length > 0 && (
        <>
          {verCostos && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="panel flex flex-col gap-1 p-4">
              <span className="text-sm text-texto-suave">Diferencia total</span>
              <span
                className={`font-titulos text-2xl font-black tabular-nums ${datos.diferenciaTotal < 0 ? "text-rosa" : "text-green-300"}`}
              >
                {datos.diferenciaTotal < 0 ? "−" : "+"}
                {formatearPrecio(Math.abs(Math.round(datos.diferenciaTotal)))}
              </span>
              <span className="text-xs text-texto-suave">
                {datos.diferenciaTotal < 0 ? "Falta mercadería contra lo que dice el sistema." : "Sobra mercadería contra lo que dice el sistema."}
              </span>
            </div>
            {brecha !== null && (
              <div className="panel flex flex-col gap-1 p-4">
                <span className="text-sm text-texto-suave">Brecha sobre lo vendido desde el conteo anterior</span>
                <span
                  className={`flex items-center gap-2 font-titulos text-2xl font-black tabular-nums ${brecha < 0.02 ? "text-green-300" : "text-ki"}`}
                >
                  {brecha < 0.02 ? <CircleCheck size={22} aria-hidden /> : <TrendingUp size={22} aria-hidden />}
                  {(brecha * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })} puntos
                </span>
                <span className="text-xs text-texto-suave">
                  Ventas del período: {formatearPrecio(resultado.ventas)}. Menos de 2 puntos es buen control.
                </span>
              </div>
            )}
          </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-texto-suave">
                <tr>
                  <th className="py-1 pr-3 font-normal">Insumo</th>
                  <th className="py-1 pr-3 text-right font-normal">Sistema</th>
                  <th className="py-1 pr-3 text-right font-normal">Contado</th>
                  <th className="py-1 pr-3 text-right font-normal">Diferencia</th>
                  {verCostos && <th className="py-1 text-right font-normal">En pesos</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-ki/10 tabular-nums">
                {conDiferencia.map((f) => (
                  <tr key={f.insumo.id}>
                    <td className="py-1.5 pr-3">{f.insumo.nombre}</td>
                    <td className="py-1.5 pr-3 text-right">{textoStock(f.sistema ?? 0, f.insumo.unidad)}</td>
                    <td className="py-1.5 pr-3 text-right">{textoStock(f.contado, f.insumo.unidad)}</td>
                    <td className={`py-1.5 pr-3 text-right ${f.diferencia < 0 ? "text-rosa" : ""}`}>
                      {textoCambio(f.diferencia, f.insumo.unidad)}
                    </td>
                    {verCostos && (
                      <td className={`py-1.5 text-right ${f.valor < 0 ? "text-rosa" : ""}`}>
                        {f.valor < 0 ? "−" : ""}
                        {formatearPrecio(Math.abs(Math.round(f.valor)))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <button type="button" onClick={() => onTerminar(texto)} className={`${claseBotonPrincipal} self-start`}>
        Listo
      </button>
    </div>
  );
}
