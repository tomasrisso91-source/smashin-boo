"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Lightbulb, Target } from "lucide-react";
import { ICONO_CLASE_MENU } from "@/components/ui/iconos";
import {
  CLASES_MENU,
  costosDeProductos,
  costosUnitarios,
  estadoFoodCost,
  ingenieriaDeMenu,
  leerNumero,
  type ClaseMenu,
  type CostoProducto,
} from "@/lib/costos";
import { ventasUltimos30Dias } from "@/lib/costos-datos";
import { formatearPrecio } from "@/lib/formato";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, claseCampo } from "./campos";
import { EtiquetaFoodCost } from "./costos/EtiquetaFoodCost";
import { useDatosCostos } from "./costos/useDatosCostos";
import { BarrasHorizontales, Indicador, Seccion } from "./metricas/Graficos";

// Costos: food cost de cada producto contra el objetivo, simulador de subas de precios
// e ingeniería de menú (qué conviene destacar, subir de precio o sacar).

const porcentaje = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 0 });

export function AdminCostos() {
  const { datos, error, recargar } = useDatosCostos();
  const [ventas, setVentas] = useState<Map<string, number> | null>(null);

  useEffect(() => {
    let vigente = true;
    ventasUltimos30Dias()
      .then((v) => vigente && setVentas(v))
      .catch(() => vigente && setVentas(new Map()));
    return () => {
      vigente = false;
    };
  }, []);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <p className="text-texto-suave">Cargando costos…</p>;

  const costos = costosUnitarios(datos.insumos, datos.items);
  const productos = costosDeProductos(datos.productos, datos.items, costos, datos.objetivo);
  const conReceta = productos.filter((p) => p.tieneReceta && p.foodCost !== null);

  // Food cost "teórico" del período: lo que debería haberse gastado en mercadería según las recetas.
  let vendido = 0;
  let costoVendido = 0;
  for (const p of conReceta) {
    const unidades = ventas?.get(p.id) ?? 0;
    vendido += unidades * p.precio;
    costoVendido += unidades * p.costo;
  }
  const arriba = conReceta.filter((p) => estadoFoodCost(p.foodCost ?? 0, datos.objetivo) !== "bien");

  return (
    <div className="flex flex-col gap-4">
      <Objetivo objetivo={datos.objetivo} onGuardado={() => void recargar()} />

      {conReceta.length === 0 ? (
        <Aviso tipo="error">
          Todavía no hay recetas. Cargá los insumos y después las recetas para ver los costos.
        </Aviso>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Indicador titulo="Productos con receta" valor={`${conReceta.length} de ${productos.length}`} />
            <Indicador
              titulo="Food cost de lo vendido (30 días)"
              valor={vendido > 0 ? porcentaje.format(costoVendido / vendido) : "—"}
            />
            <Indicador titulo="Mercadería de lo vendido (30 días)" valor={formatearPrecio(Math.round(costoVendido))} />
            <Indicador titulo="Por encima del objetivo" valor={String(arriba.length)} />
          </div>

          <TablaCostos productos={conReceta} objetivo={datos.objetivo} />
          <Simulador datos={datos} />
          <IngenieriaMenu productos={conReceta} ventas={ventas} categorias={datos.categorias} />
        </>
      )}
    </div>
  );
}

function Objetivo({ objetivo, onGuardado }: { objetivo: number; onGuardado: () => void }) {
  const [texto, setTexto] = useState(String(Math.round(objetivo * 100)));
  const [estado, setEstado] = useState<"" | "guardando" | "ok" | "error">("");

  async function guardar() {
    const valor = leerNumero(texto);
    if (valor === null || valor < 10 || valor > 80) return setEstado("error");
    setEstado("guardando");
    const { error } = await supabaseNavegador()
      .from("ajustes_costos")
      .update({ food_cost_objetivo: Math.round(valor) })
      .eq("id", 1);
    setEstado(error ? "error" : "ok");
    if (!error) onGuardado();
  }

  return (
    <div className="panel flex flex-wrap items-end gap-3 p-4">
      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-2 font-semibold">
          <Target size={18} className="text-ki" aria-hidden /> Food cost objetivo (%)
        </span>
        <input
          inputMode="numeric"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setEstado("");
          }}
          className={`${claseCampo} w-24`}
        />
      </label>
      <button
        type="button"
        onClick={() => void guardar()}
        disabled={estado === "guardando"}
        className="boton boton-principal"
      >
        Guardar
      </button>
      <p className="flex-1 text-sm text-texto-suave">
        Qué parte del precio, como máximo, debería irse en mercadería. En el rubro se apunta a un 28–35%.
        {estado === "ok" && (
          <span className="ml-1 inline-flex items-center gap-1 text-green-300">
            <CircleCheck size={16} aria-hidden /> Guardado.
          </span>
        )}
        {estado === "error" && <span className="text-rosa"> Escribí un número entre 10 y 80.</span>}
      </p>
    </div>
  );
}

function TablaCostos({ productos, objetivo }: { productos: CostoProducto[]; objetivo: number }) {
  const ordenados = [...productos].sort((a, b) => (b.foodCost ?? 0) - (a.foodCost ?? 0));
  return (
    <Seccion titulo="Costo de cada producto" ayuda="Ordenados del food cost más alto al más bajo.">
      {/* Gráfico: de un vistazo, qué productos pasan la línea del objetivo (en rosa). */}
      <BarrasHorizontales
        vacio="Sin productos con receta."
        referencia={{ valor: objetivo, texto: `Objetivo: ${porcentaje.format(objetivo)}` }}
        filas={ordenados.map((p) => {
          const foodCost = p.foodCost ?? 0;
          const pasado = estadoFoodCost(foodCost, objetivo) !== "bien";
          return {
            clave: p.id,
            etiqueta: p.nombre,
            valor: foodCost,
            texto: `${porcentaje.format(foodCost)}${pasado ? " · arriba" : ""}`,
            destacada: pasado,
          };
        })}
      />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-texto-suave">
            <tr>
              <th className="py-1.5 pr-3 font-semibold">Producto</th>
              <th className="px-3 py-1.5 text-right font-semibold">Precio</th>
              <th className="px-3 py-1.5 text-right font-semibold">Costo</th>
              <th className="px-3 py-1.5 font-semibold">Food cost</th>
              <th className="px-3 py-1.5 text-right font-semibold">Margen</th>
              <th className="py-1.5 pl-3 text-right font-semibold">Precio para {Math.round(objetivo * 100)}%</th>
            </tr>
          </thead>
          <tbody>
            {ordenados.map((p) => (
              <tr key={p.id} className="border-t border-tinta/5">
                <td className="py-1.5 pr-3">{p.nombre}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{formatearPrecio(p.precio)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{formatearPrecio(Math.round(p.costo))}</td>
                <td className="px-3 py-1.5">
                  <EtiquetaFoodCost foodCost={p.foodCost ?? 0} objetivo={objetivo} incompleto={!p.completo} />
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{formatearPrecio(Math.round(p.margen))}</td>
                <td className="py-1.5 pl-3 text-right tabular-nums text-texto-suave">
                  {p.precioSugerido === null ? "—" : formatearPrecio(p.precioSugerido)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Seccion>
  );
}

function Simulador({ datos }: { datos: NonNullable<ReturnType<typeof useDatosCostos>["datos"]> }) {
  const compras = datos.insumos.filter((i) => i.tipo === "compra");
  const [insumoId, setInsumoId] = useState<string>("todos");
  const [suba, setSuba] = useState("15");

  const porcentajeSuba = leerNumero(suba) ?? 0;
  const factor = 1 + porcentajeSuba / 100;
  const factores = new Map(
    compras.filter((i) => insumoId === "todos" || String(i.id) === insumoId).map((i) => [i.id, factor]),
  );

  const antes = costosDeProductos(datos.productos, datos.items, costosUnitarios(datos.insumos, datos.items), datos.objetivo);
  const despues = costosDeProductos(
    datos.productos,
    datos.items,
    costosUnitarios(datos.insumos, datos.items, factores),
    datos.objetivo,
  );
  const afectados = despues
    .map((d, i) => ({ despues: d, antes: antes[i] }))
    .filter(({ antes, despues }) => despues.tieneReceta && Math.abs(despues.costo - antes.costo) >= 0.5)
    .sort((a, b) => (b.despues.foodCost ?? 0) - (a.despues.foodCost ?? 0));

  return (
    <Seccion titulo="Simulador de subas" ayuda="¿Qué pasa con los márgenes si sube un insumo? No cambia nada guardado.">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Si sube
          <select value={insumoId} onChange={(e) => setInsumoId(e.target.value)} className={claseCampo}>
            <option value="todos">Todos los insumos (inflación general)</option>
            {compras.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          un (%)
          <input inputMode="decimal" value={suba} onChange={(e) => setSuba(e.target.value)} className={`${claseCampo} w-24`} />
        </label>
      </div>
      {afectados.length === 0 ? (
        <p className="text-sm text-texto-suave">Ningún producto cambia de costo con esta suba.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-texto-suave">
              <tr>
                <th className="py-1.5 pr-3 font-semibold">Producto</th>
                <th className="px-3 py-1.5 text-right font-semibold">Costo hoy → con la suba</th>
                <th className="px-3 py-1.5 font-semibold">Food cost con la suba</th>
                <th className="py-1.5 pl-3 text-right font-semibold">Precio para {Math.round(datos.objetivo * 100)}%</th>
              </tr>
            </thead>
            <tbody>
              {afectados.map(({ antes, despues }) => (
                <tr key={despues.id} className="border-t border-tinta/5">
                  <td className="py-1.5 pr-3">{despues.nombre}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    {formatearPrecio(Math.round(antes.costo))} → {formatearPrecio(Math.round(despues.costo))}
                  </td>
                  <td className="px-3 py-1.5">
                    <span className="text-texto-suave">{porcentaje.format(antes.foodCost ?? 0)} → </span>
                    <EtiquetaFoodCost foodCost={despues.foodCost ?? 0} objetivo={datos.objetivo} />
                  </td>
                  <td className="py-1.5 pl-3 text-right tabular-nums text-texto-suave">
                    {despues.precioSugerido === null ? "—" : formatearPrecio(despues.precioSugerido)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}

function IngenieriaMenu({
  productos,
  ventas,
  categorias,
}: {
  productos: CostoProducto[];
  ventas: Map<string, number> | null;
  categorias: { id: string; nombre: string }[];
}) {
  // Conviene comparar productos parecidos: por defecto todo menos las bebidas.
  const [elegidas, setElegidas] = useState<string[]>(() =>
    categorias.filter((c) => !/bebida/i.test(c.id) && !/bebida/i.test(c.nombre)).map((c) => c.id),
  );

  if (ventas === null) return <Seccion titulo="Ingeniería de menú">Cargando ventas…</Seccion>;

  const filas = productos
    .filter((p) => elegidas.includes(p.categoriaId))
    .map((p) => ({ id: p.id, nombre: p.nombre, unidades: ventas.get(p.id) ?? 0, margen: p.margen }));
  const resultado = ingenieriaDeMenu(filas);
  const clases: ClaseMenu[] = ["estrella", "caballo", "rompecabezas", "perro"];

  return (
    <Seccion
      titulo="Ingeniería de menú (últimos 30 días)"
      ayuda={`Cruza cuánto se vende con cuánto deja cada producto. "Popular" = más del ${porcentaje.format(resultado.umbralPopularidad)} de las ventas del grupo; "buen margen" = deja más de ${formatearPrecio(Math.round(resultado.umbralMargen))} por unidad (el promedio).`}
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías a comparar">
        {categorias.map((c) => {
          const activa = elegidas.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={activa}
              onClick={() => setElegidas(activa ? elegidas.filter((x) => x !== c.id) : [...elegidas, c.id])}
              className={`boton boton-chico rounded-full ${activa ? "boton-principal" : "boton-borde"}`}
            >
              {c.nombre}
            </button>
          );
        })}
      </div>
      {filas.length < 2 ? (
        <p className="text-sm text-texto-suave">Elegí categorías con al menos 2 productos con receta.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {clases.map((clase) => {
            const lista = resultado.filas.filter((f) => f.clase === clase).sort((a, b) => b.unidades - a.unidades);
            const IconoClase = ICONO_CLASE_MENU[clase];
            return (
              <div key={clase} className="flex flex-col gap-2 rounded-lg border border-tinta/10 bg-hundido/20 p-3">
                <div>
                  <h3 className="flex items-center gap-2 font-titulos font-bold">
                    <IconoClase size={18} className="text-ki" aria-hidden />
                    {CLASES_MENU[clase].titulo}
                  </h3>
                  <p className="text-sm text-texto-suave">{CLASES_MENU[clase].descripcion}</p>
                </div>
                {lista.length === 0 ? (
                  <p className="text-sm text-texto-suave">Ninguno.</p>
                ) : (
                  <ul className="flex flex-col gap-1 text-sm">
                    {lista.map((f) => (
                      <li key={f.id} className="flex justify-between gap-2">
                        <span>{f.nombre}</span>
                        <span className="text-texto-suave tabular-nums">
                          {f.unidades} u. · {formatearPrecio(Math.round(f.margen))}/u
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="flex items-start gap-1.5 text-xs text-texto-suave">
                  <Lightbulb size={14} className="mt-px shrink-0 text-ki" aria-hidden />
                  {CLASES_MENU[clase].consejo}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </Seccion>
  );
}
