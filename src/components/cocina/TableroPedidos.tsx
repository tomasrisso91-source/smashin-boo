"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { activarSonido, sonarAviso } from "@/lib/aviso-sonoro";
import { formatearPrecio } from "@/lib/formato";
import { FORMATOS_IMPRESION, tamanoPagina } from "@/lib/formatos-impresion";
import {
  COLUMNAS,
  desdeFila,
  ESTADOS_ACTIVOS,
  estadoAnterior,
  NOMBRE_ESTADO,
  type CambiosPedido,
  type FilaPedido,
  type PedidoCocina,
  type RepartidorCocina,
} from "@/lib/pedidos-cocina";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { ComandaImpresion } from "./ComandaImpresion";
import { GestionRepartidores } from "./GestionRepartidores";
import { TarjetaPedido } from "./TarjetaPedido";
import { useFormatoImpresion } from "./useFormatoImpresion";
import { useMinutoActual } from "./useMinutoActual";

// Tablero de la cocina: pedidos en columnas, actualizados en tiempo real.
//
// Cómo se mantiene al día:
//   1. Al abrir, carga los pedidos activos y los terminados de las últimas 12 h.
//   2. Supabase Realtime avisa cada vez que se crea o cambia un pedido → recargamos.
//   3. Por las dudas (wifi que se corta), también recarga cada 30 segundos
//      y cada vez que se vuelve a la pestaña.

type Conexion = "conectando" | "en-vivo" | "sin-conexion";

const HORAS_TERMINADOS = 12;
const SEGUNDOS_RECORDATORIO = 20;

interface Props {
  nombre: string;
  esAdmin: boolean;
  onSalir: () => void;
}

export function TableroPedidos({ nombre, esAdmin, onSalir }: Props) {
  const [pedidos, setPedidos] = useState<PedidoCocina[]>([]);
  const [cargado, setCargado] = useState(false);
  const [conexion, setConexion] = useState<Conexion>("conectando");
  const [error, setError] = useState<string | null>(null);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  const [aImprimir, setAImprimir] = useState<PedidoCocina | null>(null);
  const minutoActual = useMinutoActual();
  const [formato, elegirFormato] = useFormatoImpresion();
  const [repartidores, setRepartidores] = useState<RepartidorCocina[]>([]);
  const [verRepartidores, setVerRepartidores] = useState(false);

  /** Ids de los pedidos ya vistos: para saber cuáles son nuevos y hacer sonar el aviso. */
  const conocidos = useRef<Set<number> | null>(null);
  const recargarRef = useRef<() => void>(() => {});

  // ---------- carga + tiempo real ----------
  useEffect(() => {
    const supabase = supabaseNavegador();
    let activo = true;
    let temporizador: number | undefined;

    const programarRecarga = (ms: number) => {
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => void recargar(), ms);
    };

    async function recargar() {
      const desde = new Date(Date.now() - HORAS_TERMINADOS * 3_600_000).toISOString();
      const { data, error } = await supabase
        .from("pedidos")
        .select("*, pedido_items(*)")
        .or(`estado.in.(${ESTADOS_ACTIVOS.join(",")}),creado_en.gte.${desde}`)
        .order("creado_en", { ascending: true })
        .limit(300);
      if (!activo) return;

      if (error) {
        setError("No se pudieron cargar los pedidos. Reintentando…");
        programarRecarga(5_000);
        return;
      }

      const lista = (data as FilaPedido[]).map(desdeFila);
      const previos = conocidos.current;
      if (previos && lista.some((p) => p.estado === "nuevo" && !previos.has(p.id))) {
        sonarAviso();
      }
      conocidos.current = new Set(lista.map((p) => p.id));
      setError(null);
      setPedidos(lista);
      setCargado(true);

      // Un pedido recién creado puede llegar un instante antes que sus productos.
      if (lista.some((p) => p.items.length === 0)) programarRecarga(2_000);
    }

    recargarRef.current = () => programarRecarga(0);

    const canal = supabase
      .channel("cocina-pedidos")
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, () => programarRecarga(800))
      .subscribe((estado) => {
        if (!activo) return;
        if (estado === "SUBSCRIBED") {
          setConexion("en-vivo");
          programarRecarga(0);
        } else if (estado === "CHANNEL_ERROR" || estado === "TIMED_OUT" || estado === "CLOSED") {
          setConexion("sin-conexion");
        }
      });

    const respaldo = window.setInterval(() => programarRecarga(0), 30_000);
    const alVolver = () => {
      if (document.visibilityState === "visible") programarRecarga(0);
    };
    document.addEventListener("visibilitychange", alVolver);
    programarRecarga(0);

    return () => {
      activo = false;
      window.clearTimeout(temporizador);
      window.clearInterval(respaldo);
      document.removeEventListener("visibilitychange", alVolver);
      void supabase.removeChannel(canal);
    };
  }, []);

  // ---------- repartidores (para asignarlos a los pedidos) ----------
  const cargarRepartidoresRef = useRef<() => void>(() => {});
  useEffect(() => {
    let activo = true;
    async function cargar() {
      const { data } = await supabaseNavegador()
        .from("repartidores")
        .select("id, nombre, telefono, activo")
        .order("nombre");
      if (activo && data) setRepartidores(data as RepartidorCocina[]);
    }
    cargarRepartidoresRef.current = () => void cargar();
    void cargar();
    return () => {
      activo = false;
    };
  }, []);

  // ---------- latido: cada minuto avisa "la cocina está prendida" ----------
  // Si el local está abierto y deja de llegar, /admin → Alertas avisa "la cocina se desconectó".
  // Si todavía no se corrió 0008_alertas.sql, la función no existe y el error se ignora.
  useEffect(() => {
    // Ojo: una consulta de Supabase recién se envía cuando se la espera (.then o await).
    const latir = () => void supabaseNavegador().rpc("latido_cocina").then(() => {});
    const primera = window.setTimeout(latir, 0);
    const intervalo = window.setInterval(latir, 60_000);
    return () => {
      window.clearTimeout(primera);
      window.clearInterval(intervalo);
    };
  }, []);

  // ---------- recordatorio: suena cada 20 s mientras haya pedidos sin aceptar ----------
  const hayNuevos = pedidos.some((p) => p.estado === "nuevo");
  useEffect(() => {
    if (!sonidoActivo || !hayNuevos) return;
    const intervalo = window.setInterval(sonarAviso, SEGUNDOS_RECORDATORIO * 1000);
    return () => window.clearInterval(intervalo);
  }, [sonidoActivo, hayNuevos]);

  // ---------- pantalla siempre encendida (si el navegador lo permite) ----------
  useEffect(() => {
    if (!sonidoActivo || !("wakeLock" in navigator)) return;
    let bloqueo: WakeLockSentinel | null = null;
    const pedir = async () => {
      try {
        bloqueo = await navigator.wakeLock.request("screen");
      } catch {
        // Sin permiso o sin batería suficiente: no es grave.
      }
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") void pedir();
    };
    void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      void bloqueo?.release();
    };
  }, [sonidoActivo]);

  // ---------- impresión de la comanda ----------
  // Medimos cuánto ocupa la comanda y armamos el tamaño de página:
  // en rollo térmico el ticket sale con el largo justo, sin papel en blanco.
  useEffect(() => {
    if (!aImprimir) return;
    const estiloPagina = document.createElement("style");
    const terminar = () => setAImprimir(null);
    window.addEventListener("afterprint", terminar, { once: true });

    const espera = window.setTimeout(() => {
      const comanda = document.querySelector<HTMLElement>(".comanda-impresion");
      const altoMm = comanda ? (comanda.offsetHeight * 25.4) / 96 : 150; // 96 px = 1 pulgada = 25,4 mm
      estiloPagina.textContent = `@page { size: ${tamanoPagina(formato, altoMm)}; margin: 0; }`;
      document.head.appendChild(estiloPagina);
      window.print();
    }, 50);

    return () => {
      window.clearTimeout(espera);
      window.removeEventListener("afterprint", terminar);
      estiloPagina.remove();
    };
  }, [aImprimir, formato]);

  // ---------- acciones ----------
  async function cambiar(pedido: PedidoCocina, cambios: CambiosPedido) {
    // Lo mostramos al instante; si falla, recargamos y vuelve a como estaba.
    setPedidos((lista) => lista.map((p) => (p.id === pedido.id ? { ...p, ...cambios } : p)));
    // En la base los nombres van con guion bajo.
    const fila: Record<string, unknown> = {};
    if (cambios.estado !== undefined) fila.estado = cambios.estado;
    if (cambios.pagado !== undefined) fila.pagado = cambios.pagado;
    if (cambios.repartidorId !== undefined) fila.repartidor_id = cambios.repartidorId;
    const { data, error } = await supabaseNavegador()
      .from("pedidos")
      .update(fila)
      .eq("id", pedido.id)
      .select("id");
    if (error || !data || data.length === 0) {
      setError(`No se pudo guardar el cambio del pedido #${pedido.id}. Revisá la conexión.`);
    } else if (cambios.motivoCancelacion !== undefined) {
      // El motivo va aparte: si falla (ej.: falta el SQL de métricas), la cancelación igual queda hecha.
      await supabaseNavegador()
        .from("pedidos")
        .update({ motivo_cancelacion: cambios.motivoCancelacion })
        .eq("id", pedido.id);
    }
    recargarRef.current();
  }

  function activar() {
    activarSonido();
    sonarAviso();
    setSonidoActivo(true);
  }

  const activos = pedidos.filter((p) => ESTADOS_ACTIVOS.includes(p.estado));
  const terminados = pedidos.filter((p) => !ESTADOS_ACTIVOS.includes(p.estado)).reverse();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-ki/25 bg-fondo/90 px-4 py-3 backdrop-blur">
        <h1 className="font-titulos text-lg font-black text-ki">Cocina</h1>
        <IndicadorConexion conexion={conexion} />
        <label className="ml-auto flex items-center gap-2 text-sm text-texto-suave">
          Papel:
          <select
            value={formato.id}
            onChange={(e) => elegirFormato(e.target.value)}
            className="rounded-lg border border-ki/30 bg-fondo-2 px-2 py-1 text-texto"
          >
            {FORMATOS_IMPRESION.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nombre}
              </option>
            ))}
          </select>
        </label>
        {esAdmin && (
          <Link href="/admin" className="rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10">
            ⚙ Admin
          </Link>
        )}
        {esAdmin && (
          <button
            type="button"
            onClick={() => setVerRepartidores((v) => !v)}
            className="rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10"
          >
            🛵 Repartidores
          </button>
        )}
        <span className="text-texto-suave">{nombre}</span>
        <button type="button" onClick={onSalir} className="rounded-lg border border-ki/30 px-3 py-1 hover:bg-ki/10">
          Salir
        </button>
      </header>

      {!sonidoActivo && (
        <button
          type="button"
          onClick={activar}
          className="mx-4 mt-4 rounded-xl border-2 border-dashed border-ki bg-ki/10 px-4 py-4 text-lg font-bold text-ki"
        >
          🔔 Tocá acá para activar el sonido de pedidos nuevos (y mantener la pantalla encendida)
        </button>
      )}

      {esAdmin && verRepartidores && (
        <GestionRepartidores
          repartidores={repartidores}
          onCambio={() => cargarRepartidoresRef.current()}
          onCerrar={() => setVerRepartidores(false)}
        />
      )}

      {error && (
        <p role="alert" className="mx-4 mt-4 rounded-lg border border-rosa/60 bg-rosa/10 px-4 py-3 text-rosa">
          {error}
        </p>
      )}

      {!cargado ? (
        <p className="p-10 text-center text-texto-suave">Cargando pedidos…</p>
      ) : (
        <main className="grid flex-1 gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNAS.map((columna) => {
            const deLaColumna = activos.filter((p) => p.estado === columna.estado);
            return (
              <section key={columna.estado} className="flex flex-col gap-3 rounded-xl bg-fondo-2/60 p-3">
                <h2 className="flex items-center justify-between font-titulos font-bold">
                  {columna.titulo}
                  <span className="rounded-full bg-ki/15 px-2.5 py-0.5 text-sm text-ki">{deLaColumna.length}</span>
                </h2>
                {deLaColumna.length === 0 && <p className="py-6 text-center text-sm text-texto-suave">Nada por acá</p>}
                {deLaColumna.map((pedido) => (
                  <TarjetaPedido
                    key={pedido.id}
                    pedido={pedido}
                    minutoActual={minutoActual}
                    repartidores={repartidores}
                    onCambiar={(cambios) => void cambiar(pedido, cambios)}
                    onImprimir={() => setAImprimir(pedido)}
                  />
                ))}
              </section>
            );
          })}
        </main>
      )}

      {terminados.length > 0 && (
        <details className="mx-4 mb-6 rounded-xl bg-fondo-2/60 p-3">
          <summary className="cursor-pointer font-titulos font-bold">
            Terminados (últimas {HORAS_TERMINADOS} h): {terminados.length}
          </summary>
          <ul className="mt-3 divide-y divide-ki/10">
            {terminados.map((pedido) => {
              const anterior = estadoAnterior(pedido);
              return (
                <li key={pedido.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <strong>#{pedido.id}</strong>
                  <span>{pedido.clienteNombre}</span>
                  <span className={pedido.estado === "cancelado" ? "text-rosa" : "text-texto-suave"}>
                    {NOMBRE_ESTADO[pedido.estado]}
                  </span>
                  <span className="text-texto-suave">{formatearPrecio(pedido.total)}</span>
                  {anterior && (
                    <button
                      type="button"
                      onClick={() =>
                        void cambiar(pedido, {
                          estado: anterior,
                          ...(pedido.estado === "cancelado" ? { motivoCancelacion: null } : {}),
                        })
                      }
                      className="ml-auto rounded-lg border border-ki/30 px-3 py-1 text-sm hover:bg-ki/10"
                    >
                      ↩ Reabrir
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {aImprimir && createPortal(<ComandaImpresion pedido={aImprimir} formato={formato} />, document.body)}
    </div>
  );
}

function IndicadorConexion({ conexion }: { conexion: Conexion }) {
  const textos: Record<Conexion, { texto: string; color: string }> = {
    conectando: { texto: "Conectando…", color: "bg-ki" },
    "en-vivo": { texto: "En vivo", color: "bg-green-400" },
    "sin-conexion": { texto: "Sin conexión en vivo (se actualiza cada 30 s)", color: "bg-rosa" },
  };
  const { texto, color } = textos[conexion];
  return (
    <span className="flex items-center gap-2 text-sm text-texto-suave">
      <span className={`inline-block size-2.5 rounded-full ${color}`} aria-hidden />
      {texto}
    </span>
  );
}
