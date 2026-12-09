"use client";

import { Check, Gift, Smartphone } from "lucide-react";
import { useEffect, useState, type SubmitEvent } from "react";
import { formatearPrecio } from "@/lib/formato";
import { faltaAlgoEnLaBase, textoDelError } from "@/lib/falta-sql";
import {
  aFilaConfigPuntos,
  aFormularioPuntos,
  COLUMNAS_CONFIG_PUNTOS,
  desdeFilaConfigPuntos,
  leerFormularioPuntos,
  normalizarTelefono,
  puntosGanados,
  type ConfigPuntos,
  type FilaConfigPuntos,
  type FormularioPuntos,
} from "@/lib/puntos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, Campo, claseCampo } from "./campos";

// Fidelización (solo admin): el dueño elige las reglas del programa de puntos.
// Las guarda en la tabla puntos_config (0024_puntos.sql); la base solo deja editarla al admin.
// Los puntos los suma y descuenta la base sola (trigger puntos_por_pedido) al entregar o cancelar.

/** Totales del programa: cuánto se repartió y cuánto ya se usó como descuento. */
interface Totales {
  sumados: number;
  usados: number;
  clientes: number;
}

const FALTA_SQL = "Falta correr 0024_puntos.sql en el SQL Editor de Supabase.";

/** Si el error es porque falta la migración, lo dice; si no, el mensaje de siempre. */
function textoError(error: unknown, porDefecto: string): string {
  return faltaAlgoEnLaBase(textoDelError(error)) ? FALTA_SQL : porDefecto;
}

export function AdminFidelizacion() {
  const [config, setConfig] = useState<ConfigPuntos | null>(null);
  const [formulario, setFormulario] = useState<FormularioPuntos | null>(null);
  const [totales, setTotales] = useState<Totales | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  useEffect(() => {
    let activo = true;
    const supabase = supabaseNavegador();
    void Promise.all([
      supabase.from("puntos_config").select(COLUMNAS_CONFIG_PUNTOS).eq("id", 1).single(),
      supabase.from("puntos_movimientos").select("telefono, motivo, cantidad"),
    ]).then(([respuestaConfig, respuestaMovimientos]) => {
      if (!activo) return;
      if (respuestaConfig.error || !respuestaConfig.data) {
        setAviso({ tipo: "error", texto: textoError(respuestaConfig.error, "No se pudo cargar el programa de puntos. Revisá la conexión.") });
        return;
      }
      const c = desdeFilaConfigPuntos(respuestaConfig.data as FilaConfigPuntos);
      setConfig(c);
      setFormulario(aFormularioPuntos(c));
      const filas = (respuestaMovimientos.data ?? []) as { telefono: string; motivo: string; cantidad: number }[];
      setTotales({
        sumados: filas.filter((f) => f.motivo === "compra").reduce((s, f) => s + f.cantidad, 0),
        usados: -filas.filter((f) => f.motivo === "canje").reduce((s, f) => s + f.cantidad, 0),
        clientes: new Set(filas.map((f) => f.telefono)).size,
      });
    });
    return () => {
      activo = false;
    };
  }, []);

  if (!config || !formulario) {
    return aviso ? <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso> : <p className="text-texto-suave">Cargando…</p>;
  }

  const cambiar = <Campo extends keyof FormularioPuntos>(campo: Campo, valor: FormularioPuntos[Campo]) =>
    setFormulario({ ...formulario, [campo]: valor });

  // Ejemplo con los valores que se están escribiendo (si son válidos), para que se entienda el número.
  const vistaPrevia = leerFormularioPuntos(formulario);
  const ejemplo = typeof vistaPrevia === "string" ? null : vistaPrevia;

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!formulario) return;
    const nueva = leerFormularioPuntos(formulario);
    if (typeof nueva === "string") {
      setAviso({ tipo: "error", texto: nueva });
      return;
    }
    if (config?.activo && !nueva.activo && !window.confirm("¿Apagar el programa? Los clientes no van a poder usar ni sumar puntos (los que tienen no se borran).")) {
      return;
    }
    setGuardando(true);
    setAviso(null);
    const { data, error } = await supabaseNavegador()
      .from("puntos_config")
      .update(aFilaConfigPuntos(nueva))
      .eq("id", 1)
      .select(COLUMNAS_CONFIG_PUNTOS)
      .single();
    setGuardando(false);
    if (error || !data) {
      setAviso({ tipo: "error", texto: textoError(error, "No se pudo guardar. Revisá la conexión.") });
      return;
    }
    const c = desdeFilaConfigPuntos(data as FilaConfigPuntos);
    setConfig(c);
    setFormulario(aFormularioPuntos(c));
    setAviso({ tipo: "ok", texto: c.activo ? "Listo: el programa de puntos está prendido." : "Guardado. El programa está apagado." });
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={(e) => void enviar(e)} className="panel flex flex-col gap-4 p-4 md:p-5">
        <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
          <Gift size={20} className="text-ki" /> Programa de puntos
        </h2>
        <p className="text-sm text-texto-suave">
          Cada pedido entregado suma puntos al teléfono del cliente. 1 punto = $1 de descuento en otro pedido. Si el pedido se
          cancela, los puntos se descuentan solos.
        </p>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-ki/30 p-3">
          <input
            type="checkbox"
            className="size-5 accent-ki"
            checked={formulario.activo}
            onChange={(e) => cambiar("activo", e.target.checked)}
          />
          <span className="font-semibold">{formulario.activo ? "Programa prendido" : "Programa apagado"}</span>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Porcentaje que vuelve en puntos (%)" ayuda="De 1 a 50. Se calcula sobre los productos, sin el envío.">
            <input inputMode="numeric" value={formulario.porcentaje} onChange={(e) => cambiar("porcentaje", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Tope para pagar con puntos (% del pedido)" ayuda="50 = con puntos se paga hasta la mitad.">
            <input inputMode="numeric" value={formulario.topeCanje} onChange={(e) => cambiar("topeCanje", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Compra mínima para usar puntos ($)" ayuda="0 = sin mínimo. Para sumar puntos no hay mínimo.">
            <input inputMode="numeric" value={formulario.compraMinima} onChange={(e) => cambiar("compraMinima", e.target.value)} className={claseCampo} />
          </Campo>
          <Campo etiqueta="Vencen después de (días sin comprar)" ayuda="Vacío = no vencen. De 30 a 730.">
            <input inputMode="numeric" value={formulario.vencimientoDias} onChange={(e) => cambiar("vencimientoDias", e.target.value)} placeholder="No vencen" className={claseCampo} />
          </Campo>
        </div>

        {ejemplo && (
          <p className="rounded-lg bg-fondo-2 p-3 text-sm">
            Ejemplo: un pedido de {formatearPrecio(20000)} suma <strong className="text-ki">{formatearPrecio(puntosGanados(20000, ejemplo.porcentaje))}</strong>{" "}
            en puntos. En un pedido de {formatearPrecio(20000)} se pueden usar hasta{" "}
            <strong className="text-ki">{formatearPrecio(Math.floor((20000 * ejemplo.topeCanje) / 100))}</strong>
            {ejemplo.compraMinima > 0 && <> (desde {formatearPrecio(ejemplo.compraMinima)} de compra)</>}.
          </p>
        )}

        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

        <button type="submit" disabled={guardando} className="boton boton-principal self-start">
          <Check size={18} />
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </form>

      {totales && (
        <section className="panel grid gap-4 p-4 sm:grid-cols-3 md:p-5" aria-label="Resumen del programa">
          <div>
            <p className="text-sm text-texto-suave">Clientes con puntos</p>
            <p className="font-titulos text-2xl font-bold">{totales.clientes}</p>
          </div>
          <div>
            <p className="text-sm text-texto-suave">Puntos sumados</p>
            <p className="font-titulos text-2xl font-bold">{formatearPrecio(totales.sumados)}</p>
          </div>
          <div>
            <p className="text-sm text-texto-suave">Usados como descuento</p>
            <p className="font-titulos text-2xl font-bold text-ki">{formatearPrecio(totales.usados)}</p>
          </div>
        </section>
      )}

      <LiberarTelefono />
    </div>
  );
}

/**
 * Los puntos de un teléfono solo se usan desde el navegador con el que ese cliente pidió por
 * primera vez (lib/puntos-dispositivo.ts). Si cambia de celular, acá se libera el teléfono y el
 * próximo pedido desde el celular nuevo lo vincula. Antes de liberar, confirmá con el cliente
 * (por ejemplo, que te escriba por WhatsApp desde ese mismo número).
 */
function LiberarTelefono() {
  const [telefono, setTelefono] = useState("");
  const [liberando, setLiberando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function liberar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const normalizado = normalizarTelefono(telefono);
    if (!normalizado) {
      setAviso({ tipo: "error", texto: "Escribí el teléfono completo, con característica (ej.: 2273 421475)." });
      return;
    }
    setLiberando(true);
    setAviso(null);
    const { data, error } = await supabaseNavegador().rpc("liberar_telefono_puntos", { p_telefono: normalizado });
    setLiberando(false);
    if (error) {
      setAviso({
        tipo: "error",
        texto: faltaAlgoEnLaBase(textoDelError(error))
          ? "Falta correr 0028_seguridad_auditoria.sql en el SQL Editor de Supabase."
          : "No se pudo liberar. Revisá la conexión.",
      });
      return;
    }
    setTelefono("");
    setAviso({
      tipo: "ok",
      texto:
        data === 0
          ? "Ese teléfono no estaba vinculado a ningún celular: el próximo pedido lo vincula."
          : "Listo: el próximo pedido que haga el cliente desde su celular nuevo va a poder usar los puntos.",
    });
  }

  return (
    <form onSubmit={(e) => void liberar(e)} className="panel flex flex-col gap-4 p-4 md:p-5">
      <h2 className="flex items-center gap-2 font-titulos text-lg font-bold">
        <Smartphone size={20} className="text-ki" /> Cliente que cambió de celular
      </h2>
      <p className="text-sm text-texto-suave">
        Los puntos solo se pueden usar desde el celular con el que el cliente pidió por primera vez (así nadie usa los
        puntos de otro escribiendo su teléfono). Si el cliente cambió de celular, liberá su teléfono acá. Antes,
        asegurate de que sea él: por ejemplo, que te escriba por WhatsApp desde ese número.
      </p>
      <Campo etiqueta="Teléfono del cliente">
        <input inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={20} className={claseCampo} />
      </Campo>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      <button type="submit" disabled={liberando} className="boton boton-borde self-start">
        {liberando ? "Liberando…" : "Liberar teléfono"}
      </button>
    </form>
  );
}
