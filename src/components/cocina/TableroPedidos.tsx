"use client";

import {
  Ban,
  BellRing,
  Motorbike,
  ChefHat,
  CircleHelp,
  Eraser,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Plus,
  Printer,
  Settings,
  Sparkles,
  Undo2,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEnLinea } from "@/components/ui/useEnLinea";
import { GuiaUso } from "@/components/personal/GuiaUso";
import { GUIA_COCINA } from "@/components/personal/guias";
import { useValorGuardado } from "@/components/personal/useValorGuardado";
import { jornadaDe } from "@/lib/metricas";
import { AntesDeAbrir } from "./AntesDeAbrir";
import { activarSonido, sonarAviso } from "@/lib/aviso-sonoro";
import {
  baseGuardaTachados,
  claveItem,
  ESTACIONES,
  estacionPorDefecto,
  hechosDesdePedidos,
  limpiarHechos,
  resumenProduccion,
  semaforo,
  type Estacion,
  type LineaProduccion,
} from "@/lib/cocina";
import { minutosDelDiaEnElLocal } from "@/lib/horarios";
import { formatearPrecio } from "@/lib/formato";
import { FORMATOS_IMPRESION, tamanoPagina } from "@/lib/formatos-impresion";
import {
  COLUMNAS,
  desdeFila,
  cambiosAlVolverAtras,
  ESTADOS_ACTIVOS,
  minutosDesde,
  NOMBRE_ESTADO,
  type CambiosPedido,
  type FilaPedido,
  type PedidoCocina,
  type RepartidorCocina,
} from "@/lib/pedidos-cocina";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { ICONO_ESTACION } from "@/components/ui/iconos";
import { ComandaImpresion } from "./ComandaImpresion";
import { avisarRepartidorAsignado } from "@/app/cocina/acciones-push";
import { refrescarTienda } from "@/app/admin/acciones-tienda";
import { StickerImpresion } from "./StickerImpresion";
import { elegirSticker, type Sticker } from "@/lib/stickers";
import { GestionRepartidores } from "./GestionRepartidores";
import { PanelAgotados } from "./PanelAgotados";
import { PanelMostrador } from "./PanelMostrador";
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
/** Cuántos pedidos terminados (entregados o cancelados) se muestran como máximo. */
const MAXIMO_TERMINADOS = 200;
const SEGUNDOS_RECORDATORIO = 20;
/** Dos cambios de estado más seguidos que esto (de cualquier pedido) = doble toque: se ignora el segundo. */
const MS_ENTRE_CAMBIOS = 1000;
/** Claves del navegador: productos tachados y estación elegida en esta tablet. */
const CLAVE_HECHOS = "smashing-cocina-hechos";
const CLAVE_ESTACION = "smashing-cocina-estacion";

/** true si hubo un cambio de estado hace menos de MS_ENTRE_CAMBIOS (y si no, anota este). */
function esDobleToque(ultimo: { cuando: number }): boolean {
  const ahora = Date.now();
  if (ahora - ultimo.cuando < MS_ENTRE_CAMBIOS) return true;
  ultimo.cuando = ahora;
  return false;
}

interface Props {
  nombre: string;
  esAdmin: boolean;
  /** Admin o encargado: ve el botón para ir a /admin. */
  esEncargado: boolean;
  onSalir: () => void;
}

export function TableroPedidos({ nombre, esAdmin, esEncargado, onSalir }: Props) {
  const [pedidos, setPedidos] = useState<PedidoCocina[]>([]);
  const [cargado, setCargado] = useState(false);
  const [conexion, setConexion] = useState<Conexion>("conectando");
  const [error, setError] = useState<string | null>(null);
  /** Cuándo se cargaron bien los pedidos por última vez (para decir "lo que ves es de hace X min"). */
  const [ultimaCarga, setUltimaCarga] = useState<number | null>(null);
  const enLinea = useEnLinea();
  /** Error al guardar un cambio: queda a la vista hasta que la cocina lo cierra o el siguiente cambio sale bien. */
  const [errorCambio, setErrorCambio] = useState<string | null>(null);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  const [aImprimir, setAImprimir] = useState<PedidoCocina | null>(null);
  // Sticker sorpresa: se imprime por el mismo camino que la comanda.
  const [stickerAImprimir, setStickerAImprimir] = useState<Sticker | null>(null);
  const stickersRecientes = useRef<string[]>([]); // para no repetir los últimos 10
  const minutoActual = useMinutoActual();
  const [formato, elegirFormato] = useFormatoImpresion();
  const [repartidores, setRepartidores] = useState<RepartidorCocina[]>([]);
  const [verRepartidores, setVerRepartidores] = useState(false);
  /** Panel "Agotados": cualquiera del personal frena la venta de un producto. */
  const [verAgotados, setVerAgotados] = useState(false);
  /** Panel para cargar un pedido de mostrador o teléfono. */
  const [verMostrador, setVerMostrador] = useState(false);
  /** Panel "¿Cómo se usa?". */
  const [verGuia, setVerGuia] = useState(false);
  /** Botones "Retiro / Delivery" del modo práctica. */
  const [elegirPractica, setElegirPractica] = useState(false);
  /** "1" si en esta tablet ya se hizo una práctica o se cerró el aviso de primera vez. */
  const [yaPractico, marcarYaPractico] = useValorGuardado("smashingbuu:cocina-practica-hecha");

  /** Productos tachados ("ya está hecho"), como "pedido-línea". */
  const [hechos, setHechos] = useState<Set<string>>(new Set());
  /** true si la base guarda los tachados (0017): se comparten entre tablets. Si no, quedan en esta tablet. */
  const [tachadosEnBase, setTachadosEnBase] = useState(false);
  /** Tachados que se están guardando ("pedido-línea" → hecho o no). */
  const tachadosPendientes = useRef<Map<string, boolean>>(new Map());
  /** Estación que mira esta tablet ("todas" = todo). */
  const [estacionVista, setEstacionVista] = useState<Estacion | "todas">("todas");
  /** producto → estación (sale de la categoría del producto). */
  const [estacionPorProducto, setEstacionPorProducto] = useState<Map<string, Estacion>>(new Map());

  /** Ids de los pedidos ya vistos: para saber cuáles son nuevos y hacer sonar el aviso. */
  const conocidos = useRef<Set<number> | null>(null);
  const recargarRef = useRef<() => void>(() => {});
  /**
   * Contador contra recargas desordenadas. Sube con cada recarga que arranca y con cada cambio
   * que hace esta pantalla. Una recarga anota el número con el que salió: si al volver el
   * contador ya es otro, su respuesta es vieja (empezó otra recarga o hubo un cambio después)
   * y se descarta, así no pisa lo más nuevo. Siempre hay una recarga posterior que sí se usa.
   */
  const versionPedidos = useRef(0);
  /** Cuándo fue el último cambio de estado (anti doble toque). */
  const ultimoCambioEstado = useRef({ cuando: 0 });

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
      const miVersion = ++versionPedidos.current;
      const desde = new Date(Date.now() - HORAS_TERMINADOS * 3_600_000).toISOString();
      const pedidosConProductos = () => supabase.from("pedidos").select("*, pedido_items(*)");
      // Dos consultas: los activos van TODOS (son los que importan y nunca son muchos);
      // de los terminados, los más recientes. Así, en una noche enorme no queda afuera
      // justo un pedido nuevo (antes había un tope de 300 contando desde el más viejo).
      const [activos, terminados] = await Promise.all([
        pedidosConProductos().in("estado", ESTADOS_ACTIVOS),
        pedidosConProductos()
          .not("estado", "in", `(${ESTADOS_ACTIVOS.join(",")})`)
          .gte("creado_en", desde)
          .order("creado_en", { ascending: false })
          .limit(MAXIMO_TERMINADOS),
      ]);
      if (!activo) return;
      // Mientras esperaba arrancó otra recarga o la cocina cambió algo: esta respuesta ya es vieja.
      if (miVersion !== versionPedidos.current) return;

      if (activos.error || terminados.error) {
        setError("No se pudieron cargar los pedidos. Reintentando…");
        programarRecarga(5_000);
        return;
      }

      // Juntos y en orden de llegada (el número de pedido crece con cada pedido).
      const filas = [...activos.data, ...terminados.data] as FilaPedido[];
      filas.sort((a, b) => a.id - b.id);
      const lista = filas.map(desdeFila);
      const previos = conocidos.current;
      if (previos && lista.some((p) => p.estado === "nuevo" && !previos.has(p.id))) {
        sonarAviso();
      }
      conocidos.current = new Set(lista.map((p) => p.id));
      setError(null);
      setUltimaCarga(Date.now());
      setPedidos(lista);
      setCargado(true);
      // Si la base ya guarda los tachados, mandan los de la base (son los de todas las tablets).
      if (baseGuardaTachados(lista)) {
        setTachadosEnBase(true);
        setHechos(hechosDesdePedidos(lista, tachadosPendientes.current));
      }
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
    // Al volver internet, recarga enseguida (sin esperar los 30 s).
    const alVolverInternet = () => programarRecarga(0);
    window.addEventListener("online", alVolverInternet);
    programarRecarga(0);

    return () => {
      activo = false;
      window.clearTimeout(temporizador);
      window.clearInterval(respaldo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("online", alVolverInternet);
      void supabase.removeChannel(canal);
    };
  }, []);

  // ---------- estaciones: en qué puesto se prepara cada producto ----------
  useEffect(() => {
    let activo = true;
    async function cargar() {
      const supabase = supabaseNavegador();
      // "*" en categorías: funciona antes y después de correr 0011b_estaciones.sql.
      const [productos, categorias] = await Promise.all([
        supabase.from("productos").select("id, categoria_id"),
        supabase.from("categorias").select("*"),
      ]);
      if (!activo || !productos.data || !categorias.data) return;
      const porCategoria = new Map(
        (categorias.data as { id: string; estacion?: Estacion }[]).map((c) => [c.id, c.estacion ?? estacionPorDefecto(c.id)]),
      );
      setEstacionPorProducto(
        new Map(
          (productos.data as { id: string; categoria_id: string }[]).map((p) => [
            p.id,
            porCategoria.get(p.categoria_id) ?? estacionPorDefecto(p.categoria_id),
          ]),
        ),
      );
    }
    void cargar();
    return () => {
      activo = false;
    };
  }, []);

  // ---------- tachados y estación: se recuerdan en esta tablet ----------
  useEffect(() => {
    const espera = window.setTimeout(() => {
      try {
        const guardados = JSON.parse(localStorage.getItem(CLAVE_HECHOS) ?? "[]") as string[];
        setHechos(new Set(guardados));
        const estacion = localStorage.getItem(CLAVE_ESTACION);
        if (estacion && (estacion === "todas" || ESTACIONES.some((e) => e.id === estacion))) {
          setEstacionVista(estacion as Estacion | "todas");
        }
      } catch {
        // Si el navegador no deja leer lo guardado, se empieza de cero.
      }
    }, 0);
    return () => window.clearTimeout(espera);
  }, []);

  // ---------- tachados compartidos: avisan cuando otra tablet tacha algo ----------
  // Canal aparte y solo si la base ya guarda los tachados: si falla, no afecta el aviso de pedidos.
  useEffect(() => {
    if (!tachadosEnBase) return;
    const supabase = supabaseNavegador();
    const canal = supabase
      .channel("cocina-tachados")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pedido_items" }, () => recargarRef.current())
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [tachadosEnBase]);

  function tacharItem(pedidoId: number, itemId: number) {
    const clave = claveItem(pedidoId, itemId);
    if (tachadosEnBase) {
      const hecho = !hechos.has(clave);
      // Se ve al instante; se guarda en la base y les llega a las otras tablets.
      tachadosPendientes.current.set(clave, hecho);
      setHechos((previos) => {
        const nuevos = new Set(previos);
        if (hecho) nuevos.add(clave);
        else nuevos.delete(clave);
        return nuevos;
      });
      void supabaseNavegador()
        .from("pedido_items")
        .update({ hecho })
        .eq("id", itemId)
        .select("id")
        .then(({ data, error }) => {
          tachadosPendientes.current.delete(clave);
          if (error || !data || data.length === 0) {
            setErrorCambio("No se pudo guardar el producto tachado: volvió a como estaba. Revisá la conexión.");
          }
          recargarRef.current();
        });
      return;
    }
    // Sin la columna en la base (falta 0017): se guarda solo en esta tablet, como antes.
    setHechos((previos) => {
      const nuevos = new Set(previos);
      if (nuevos.has(clave)) nuevos.delete(clave);
      else nuevos.add(clave);
      // Se guardan solo los de pedidos que siguen en el tablero.
      const limpios = limpiarHechos(
        nuevos,
        pedidos.filter((p) => ESTADOS_ACTIVOS.includes(p.estado)).map((p) => p.id),
      );
      localStorage.setItem(CLAVE_HECHOS, JSON.stringify([...limpios]));
      return limpios;
    });
  }

  function elegirEstacion(estacion: Estacion | "todas") {
    setEstacionVista(estacion);
    localStorage.setItem(CLAVE_ESTACION, estacion);
  }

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
    if (!aImprimir && !stickerAImprimir) return;
    const estiloPagina = document.createElement("style");
    const terminar = () => {
      setAImprimir(null);
      setStickerAImprimir(null);
    };
    window.addEventListener("afterprint", terminar, { once: true });
    let cancelado = false;

    const espera = window.setTimeout(async () => {
      const comanda = document.querySelector<HTMLElement>(".comanda-impresion");
      // Si tiene imágenes (el dibujo del sticker), esperar a que carguen: si no, saldría en blanco.
      const imagenes = Array.from(comanda?.querySelectorAll("img") ?? []);
      await Promise.all(imagenes.map((img) => img.decode().catch(() => undefined)));
      if (cancelado) return;
      const altoMm = comanda ? (comanda.offsetHeight * 25.4) / 96 : 150; // 96 px = 1 pulgada = 25,4 mm
      estiloPagina.textContent = `@page { size: ${tamanoPagina(formato, altoMm)}; margin: 0; }`;
      document.head.appendChild(estiloPagina);
      window.print();
    }, 50);

    return () => {
      cancelado = true;
      window.clearTimeout(espera);
      window.removeEventListener("afterprint", terminar);
      estiloPagina.remove();
    };
  }, [aImprimir, stickerAImprimir, formato]);

  // ---------- acciones ----------
  function imprimirSticker() {
    const sticker = elegirSticker(Math.random, stickersRecientes.current);
    stickersRecientes.current = [sticker.personaje, ...stickersRecientes.current].slice(0, 10);
    setStickerAImprimir(sticker);
  }

  /** Guarda un cambio del pedido. Devuelve true si quedó guardado (la tarjeta lo usa para imprimir la comanda). */
  async function cambiar(pedido: PedidoCocina, cambios: CambiosPedido): Promise<boolean> {
    // Anti doble toque: la tarjeta salta a la columna siguiente al instante y la de abajo
    // sube a su lugar, así que un segundo toque sin querer caería sobre OTRO pedido.
    // Por eso se ignora cualquier cambio de estado durante 1 segundo después de otro.
    if (cambios.estado !== undefined && esDobleToque(ultimoCambioEstado.current)) return false;
    // Lo mostramos al instante; si falla, recargamos y vuelve a como estaba.
    // Subir el contador descarta las recargas en curso (traerían el pedido como estaba antes).
    versionPedidos.current++;
    setPedidos((lista) => lista.map((p) => (p.id === pedido.id ? { ...p, ...cambios } : p)));
    // En la base los nombres van con guion bajo.
    const fila: Record<string, unknown> = {};
    if (cambios.estado !== undefined) fila.estado = cambios.estado;
    if (cambios.pagado !== undefined) fila.pagado = cambios.pagado;
    if (cambios.repartidorId !== undefined) fila.repartidor_id = cambios.repartidorId;
    let consulta = supabaseNavegador().from("pedidos").update(fila).eq("id", pedido.id);
    // Un cambio de estado solo se guarda si el pedido sigue como lo ve esta pantalla. Si mientras
    // tanto el repartidor lo marcó "Entregado" (u otra tablet lo movió), no se pisa ese cambio:
    // volverlo atrás le borraría los puntos al cliente y lo sacaría de la rendición del repartidor.
    if (cambios.estado !== undefined) consulta = consulta.eq("estado", pedido.estado);
    const { data, error } = await consulta.select("id");
    // Las recargas que salieron mientras se guardaba pueden traer el dato de antes: se descartan
    // (la recarga de abajo, que sale con el cambio ya guardado, es la que vale).
    versionPedidos.current++;
    // Si RLS no deja cambiar el pedido (o cambió de estado), no hay error pero tampoco vuelve ninguna fila.
    const guardado = !error && data !== null && data.length > 0;
    setErrorCambio(
      guardado
        ? null
        : error || cambios.estado === undefined
          ? `No se pudo guardar el cambio del pedido #${pedido.id}: volvió a como estaba. Revisá la conexión y probá de nuevo.`
          : `El pedido #${pedido.id} cambió mientras tanto (quizás el repartidor lo actualizó). Ya se muestra como está ahora: revisalo y probá de nuevo si hace falta.`,
    );
    if (guardado && cambios.repartidorId) {
      // Notificación al celular del repartidor. No se espera: si tarda o falla, la cocina sigue.
      void supabaseNavegador()
        .auth.getSession()
        .then(({ data: sesion }) => avisarRepartidorAsignado(sesion.session?.access_token, pedido.id));
    }
    if (guardado && cambios.motivoCancelacion !== undefined) {
      // El motivo va aparte: si falla (ej.: falta el SQL de métricas), la cancelación igual queda hecha.
      await supabaseNavegador()
        .from("pedidos")
        .update({ motivo_cancelacion: cambios.motivoCancelacion })
        .eq("id", pedido.id);
    }
    if (guardado && cambios.estado !== undefined) {
      // Al pasar a "en preparación" (o cancelar / volver atrás) la base descuenta o devuelve
      // stock y puede marcar productos agotados: que la tienda lo muestre ya, sin esperar
      // los minutos de su caché. No se espera la respuesta.
      void refrescarTienda();
    }
    recargarRef.current();
    return guardado;
  }

  function activar() {
    activarSonido();
    sonarAviso();
    setSonidoActivo(true);
  }

  // ---------- modo práctica ----------
  // Pedidos de mentira para capacitar: no tocan el stock ni las ventas (0014).
  async function crearPractica(entrega: "take-away" | "delivery") {
    setElegirPractica(false);
    const supabase = supabaseNavegador();
    let { error } = await supabase.rpc("crear_pedido_practica", { p_entrega: entrega });
    const faltaFuncion = (mensaje: string) => /crear_pedido_practica|Could not find|PGRST202/.test(mensaje);
    // Sin 0019 la función no acepta la entrega: el de retiro se puede crear igual a la manera vieja.
    if (error && faltaFuncion(error.message) && entrega === "take-away") {
      ({ error } = await supabase.rpc("crear_pedido_practica"));
    }
    if (error) {
      setErrorCambio(
        !faltaFuncion(error.message)
          ? "No se pudo crear el pedido de práctica. Revisá la conexión."
          : entrega === "delivery"
            ? "Falta correr 0019_practica_delivery.sql en Supabase para practicar un delivery."
            : "Falta correr 0014_seguimiento_mostrador_practica.sql en Supabase para usar el modo práctica.",
      );
      return;
    }
    setErrorCambio(null);
    marcarYaPractico("1");
    recargarRef.current();
  }

  async function terminarPractica() {
    const { error } = await supabaseNavegador().rpc("borrar_pedidos_practica");
    if (error) setErrorCambio("No se pudieron borrar los pedidos de práctica. Revisá la conexión.");
    recargarRef.current();
  }

  const hayPractica = pedidos.some((p) => p.practica);
  const activos = pedidos.filter((p) => ESTADOS_ACTIVOS.includes(p.estado));
  const terminados = pedidos.filter((p) => !ESTADOS_ACTIVOS.includes(p.estado)).reverse();

  // Semáforo de cada pedido (verde / amarillo / rojo) según la hora actual.
  const minutosDelDia = minutoActual === null ? null : minutosDelDiaEnElLocal(new Date(minutoActual * 60_000));
  const semaforos = new Map(
    activos.map((p) => [
      p.id,
      minutoActual === null || minutosDelDia === null ? null : semaforo(p, minutosDesde(p.creadoEn, minutoActual), minutosDelDia),
    ]),
  );
  // Dentro de cada columna, primero lo más urgente (el que está más cerca del rojo).
  const porUrgencia = (a: PedidoCocina, b: PedidoCocina) =>
    (semaforos.get(a.id)?.margen ?? 0) - (semaforos.get(b.id)?.margen ?? 0) || a.id - b.id;
  // Las prácticas no se suman: en pleno servicio, alguien podría cocinarlas de verdad.
  const produccion = resumenProduccion(
    activos.filter((p) => !p.practica),
    estacionPorProducto,
    hechos,
    estacionVista,
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="z-10 sm:sticky sm:top-0 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-tinta/8 bg-fondo/90 px-4 py-2.5 backdrop-blur">
        <h1 className="flex items-center gap-2 font-titulos text-lg font-black text-ki">
          <ChefHat size={22} /> Cocina
        </h1>
        <IndicadorConexion conexion={conexion} />

        {/* Acciones del servicio: la principal (cargar un pedido) resaltada. */}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerMostrador((v) => !v)}
            aria-expanded={verMostrador}
            className="boton boton-principal"
          >
            <Plus size={18} /> Nuevo pedido
          </button>
          <button
            type="button"
            onClick={() => setVerAgotados((v) => !v)}
            aria-expanded={verAgotados}
            className="boton boton-borde"
          >
            <Ban size={18} className="text-rosa" /> Agotados
          </button>
          {elegirPractica ? (
            // Práctica: retiro (recorrido corto) o delivery (también lo practica el repartidor).
            <span className="flex items-center gap-1 rounded-xl border border-tinta/14 p-1">
              <span className="px-1 text-sm text-texto-suave">Práctica:</span>
              <button type="button" onClick={() => void crearPractica("take-away")} className="boton boton-borde">
                Retiro
              </button>
              <button type="button" onClick={() => void crearPractica("delivery")} className="boton boton-borde">
                Delivery
              </button>
              <button
                type="button"
                onClick={() => setElegirPractica(false)}
                className="boton boton-fantasma boton-icono"
                aria-label="No hacer práctica"
              >
                <X size={18} />
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setElegirPractica(true)}
              className="boton boton-fantasma"
              title="Crea un pedido de mentira para practicar (no toca stock ni ventas)"
            >
              <GraduationCap size={18} /> Práctica
            </button>
          )}
          <button
            type="button"
            onClick={() => setVerGuia((v) => !v)}
            aria-expanded={verGuia}
            className="boton boton-fantasma"
          >
            <CircleHelp size={18} /> ¿Cómo se usa?
          </button>
          <button
            type="button"
            onClick={imprimirSticker}
            disabled={aImprimir !== null || stickerAImprimir !== null}
            className="boton boton-fantasma"
            title="Imprime un sticker de un personaje al azar, para regalar con el pedido"
          >
            <Sparkles size={18} /> Sticker sorpresa
          </button>
          {hayPractica && (
            <button type="button" onClick={() => void terminarPractica()} className="boton boton-fantasma">
              <Eraser size={18} /> Terminar práctica
            </button>
          )}
        </div>

        {/* Ajustes y cuenta: más discretos, separados por una línea. */}
        <div className="flex flex-wrap items-center gap-2 border-tinta/10 sm:border-l sm:pl-3">
          <label className="flex items-center gap-1.5 text-sm text-texto-suave" title="Tamaño del papel de la impresora">
            <Printer size={18} />
            <span className="sr-only">Papel</span>
            <select
              value={formato.id}
              onChange={(e) => elegirFormato(e.target.value)}
              className="min-h-10 rounded-lg border border-tinta/14 bg-fondo-2 px-2 text-sm text-texto"
            >
              {FORMATOS_IMPRESION.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </select>
          </label>
          {esAdmin && (
            <button
              type="button"
              onClick={() => setVerRepartidores((v) => !v)}
              aria-expanded={verRepartidores}
              className="boton boton-borde"
            >
              <Motorbike size={18} /> Repartidores
            </button>
          )}
          {esEncargado && (
            <Link href="/admin" className="boton boton-borde">
              <Settings size={18} /> Admin
            </Link>
          )}
          <span className="hidden text-sm text-texto-suave md:inline">{nombre}</span>
          <button type="button" onClick={onSalir} className="boton boton-fantasma boton-icono" aria-label="Salir" title="Salir">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {!sonidoActivo && (
        <button
          type="button"
          onClick={activar}
          className="mx-4 mt-4 flex items-center justify-center gap-3 rounded-xl border-2 border-dashed border-ki bg-ki/10 px-4 py-4 text-lg font-bold text-ki"
        >
          <BellRing size={24} className="shrink-0" /> Tocá acá para activar el sonido de pedidos nuevos (y mantener la pantalla encendida)
        </button>
      )}

      {/* Primera vez en esta tablet: invitar a mirar la guía y hacer una práctica. */}
      {yaPractico === null && !verGuia && (
        <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-violeta/50 bg-violeta/15 px-4 py-3">
          <GraduationCap size={24} className="shrink-0 text-ki" aria-hidden />
          <p className="flex-1">
            <strong>¿Primera vez en la cocina?</strong> Mirá cómo se usa y hacé un pedido de práctica: no toca el stock ni
            las ventas.
          </p>
          <button type="button" onClick={() => setVerGuia(true)} className="boton boton-principal">
            Ver cómo se usa
          </button>
          <button type="button" onClick={() => marcarYaPractico("1")} className="boton boton-fantasma">
            Ya sé usarlo
          </button>
        </div>
      )}

      {verGuia && <GuiaUso titulo="Cómo se usa la cocina" pasos={GUIA_COCINA} onCerrar={() => setVerGuia(false)} />}

      <AntesDeAbrir
        jornada={minutoActual === null ? null : jornadaDe(new Date(minutoActual * 60_000))}
        sonidoActivo={sonidoActivo}
        enVivo={conexion === "en-vivo"}
        onActivarSonido={activar}
        onVerAgotados={() => setVerAgotados(true)}
      />

      {verMostrador && (
        <PanelMostrador
          onCreado={() => {
            setVerMostrador(false);
            recargarRef.current();
          }}
          onCerrar={() => setVerMostrador(false)}
        />
      )}

      {verAgotados && <PanelAgotados onCerrar={() => setVerAgotados(false)} />}

      {esAdmin && verRepartidores && (
        <GestionRepartidores
          repartidores={repartidores}
          onCambio={() => cargarRepartidoresRef.current()}
          onCerrar={() => setVerRepartidores(false)}
        />
      )}

      {(!enLinea || error) && (
        <AvisoSinConexion enLinea={enLinea} ultimaCarga={ultimaCarga} minutoActual={minutoActual} />
      )}
      {errorCambio && (
        <div role="alert" className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-rosa/60 bg-rosa/10 px-4 py-3 text-rosa">
          <span className="flex-1">{errorCambio}</span>
          <button type="button" onClick={() => setErrorCambio(null)} className="boton boton-peligro boton-chico">
            Entendido
          </button>
        </div>
      )}

      {cargado && (
        <ResumenProduccion
          lineas={produccion}
          estacion={estacionVista}
          onElegirEstacion={elegirEstacion}
        />
      )}

      {!cargado ? (
        <p className="p-10 text-center text-texto-suave">Cargando pedidos…</p>
      ) : (
        <main className="grid flex-1 gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNAS.map((columna) => {
            const deLaColumna = activos.filter((p) => p.estado === columna.estado).sort(porUrgencia);
            return (
              <section key={columna.estado} className="panel flex flex-col gap-3 p-3">
                <h2 className="flex items-center justify-between px-1 font-titulos font-bold">
                  {columna.titulo}
                  <span className="rounded-full bg-ki/15 px-2.5 py-0.5 text-sm text-ki">{deLaColumna.length}</span>
                </h2>
                {deLaColumna.length === 0 && <p className="py-6 text-center text-sm text-texto-suave">Nada por acá</p>}
                {deLaColumna.map((pedido) => (
                  <TarjetaPedido
                    key={pedido.id}
                    pedido={pedido}
                    semaforo={semaforos.get(pedido.id) ?? null}
                    repartidores={repartidores}
                    hechos={hechos}
                    onTachar={(itemId) => tacharItem(pedido.id, itemId)}
                    estacionVista={estacionVista}
                    estacionPorProducto={estacionPorProducto}
                    onCambiar={(cambios) => cambiar(pedido, cambios)}
                    onImprimir={() => setAImprimir(pedido)}
                  />
                ))}
              </section>
            );
          })}
        </main>
      )}

      {terminados.length > 0 && (
        <details className="panel mx-4 mb-6 p-3">
          <summary className="cursor-pointer font-titulos font-bold">
            Terminados (últimas {HORAS_TERMINADOS} h): {terminados.length}
          </summary>
          <ul className="mt-3 divide-y divide-ki/10">
            {terminados.map((pedido) => {
              const volverAtras = cambiosAlVolverAtras(pedido);
              return (
                <li key={pedido.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <strong>#{pedido.id}</strong>
                  <span>{pedido.clienteNombre}</span>
                  <span className={pedido.estado === "cancelado" ? "text-rosa" : "text-texto-suave"}>
                    {NOMBRE_ESTADO[pedido.estado]}
                  </span>
                  <span className="text-texto-suave">{formatearPrecio(pedido.total)}</span>
                  {volverAtras && (
                    <button
                      type="button"
                      // Un cancelado borra el motivo; un entregado en efectivo vuelve a "sin pagar".
                      onClick={() => void cambiar(pedido, volverAtras)}
                      className="boton boton-borde boton-chico ml-auto"
                    >
                      <Undo2 size={16} /> Reabrir
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {aImprimir && createPortal(<ComandaImpresion pedido={aImprimir} formato={formato} />, document.body)}
      {!aImprimir && stickerAImprimir &&
        createPortal(<StickerImpresion sticker={stickerAImprimir} formato={formato} />, document.body)}
    </div>
  );
}

/** "Qué hay que preparar ahora": unidades de los pedidos nuevos y en preparación, por estación. */
function ResumenProduccion({
  lineas,
  estacion,
  onElegirEstacion,
}: {
  lineas: LineaProduccion[];
  estacion: Estacion | "todas";
  onElegirEstacion: (estacion: Estacion | "todas") => void;
}) {
  const opciones: { id: Estacion | "todas"; texto: string; Icono: LucideIcon }[] = [
    { id: "todas", texto: "Todo", Icono: LayoutGrid },
    ...ESTACIONES.filter((e) => e.id !== "otros").map((e) => ({ id: e.id, texto: e.titulo, Icono: ICONO_ESTACION[e.id] })),
  ];
  const total = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  return (
    <section className="panel mx-4 mt-4 flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-titulos font-bold">A preparar ahora{total > 0 ? ` (${total})` : ""}</h2>
        <div className="ml-auto flex flex-wrap gap-1" role="group" aria-label="Estación">
          {opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onElegirEstacion(o.id)}
              aria-pressed={estacion === o.id}
              className={`boton boton-chico rounded-full ${estacion === o.id ? "boton-principal" : "boton-borde"}`}
            >
              <o.Icono size={16} /> {o.texto}
            </button>
          ))}
        </div>
      </div>
      {lineas.length === 0 ? (
        <p className="text-sm text-texto-suave">Nada pendiente{estacion === "todas" ? "" : " en esta estación"}.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {lineas.map((l) => (
            <li key={l.nombre} className="rounded-lg border border-tinta/8 bg-fondo px-3 py-1.5 text-lg">
              <span className="font-titulos font-black text-ki">{l.cantidad}×</span> <span className="font-semibold">{l.nombre}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Cartel grande, a todo el ancho, para que se vea de lejos: sin internet la cocina
 * deja de recibir pedidos nuevos y no tiene que pasar desapercibido.
 */
function AvisoSinConexion({
  enLinea,
  ultimaCarga,
  minutoActual,
}: {
  enLinea: boolean;
  ultimaCarga: number | null;
  minutoActual: number | null;
}) {
  let antiguedad = "Todavía no se pudieron cargar los pedidos.";
  if (ultimaCarga !== null && minutoActual !== null) {
    const minutos = Math.max(0, minutoActual - Math.floor(ultimaCarga / 60_000));
    antiguedad =
      minutos === 0
        ? "Lo que ves es de hace menos de un minuto."
        : `Lo que ves es de hace ${minutos} min: puede haber pedidos nuevos que no aparecen.`;
  }
  return (
    <div role="alert" className="flex items-center gap-4 bg-rosa px-5 py-4 text-oscuro">
      <WifiOff size={36} className="shrink-0" aria-hidden />
      <div>
        <p className="font-titulos text-xl font-black">
          {enLinea ? "No se pueden cargar los pedidos" : "Sin internet"}
        </p>
        <p className="font-semibold">
          {antiguedad} Se reintenta solo; si sigue, revisá el wifi.
        </p>
      </div>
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
