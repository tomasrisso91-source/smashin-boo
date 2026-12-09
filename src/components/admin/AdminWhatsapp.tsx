"use client";

import { ArrowDownLeft, ArrowUpRight, CircleCheck, CircleDashed, RefreshCw, Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { conexionWhatsapp, type ConexionWhatsapp } from "@/app/admin/acciones-whatsapp";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import {
  guardarAjustesWhatsapp,
  nombreTipoMensaje,
  traerAjustesWhatsapp,
  traerMensajesWhatsapp,
  type AjustesWhatsapp,
  type MensajeWhatsapp,
} from "@/lib/whatsapp/datos";
import { Aviso, Campo, claseCampo } from "./campos";

// Bot de WhatsApp (/admin → WhatsApp, solo el admin).
// Ajustes (qué hace el bot y a qué celular manda las alertas) e historial de mensajes.
// Cómo funciona: src/lib/whatsapp/ y docs/arquitectura.md → "Bot de WhatsApp".

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Buenos_Aires",
});

function Estado({ listo, texto, falta }: { listo: boolean; texto: string; falta: string }) {
  return (
    <li className="flex items-start gap-2">
      {listo ? (
        <CircleCheck size={18} className="mt-0.5 shrink-0 text-green-300" />
      ) : (
        <CircleDashed size={18} className="mt-0.5 shrink-0 text-texto-suave" />
      )}
      <span>
        {texto}
        {!listo && <span className="block text-sm text-texto-suave">{falta}</span>}
      </span>
    </li>
  );
}

function Interruptor({
  activo,
  alCambiar,
  titulo,
  detalle,
}: {
  activo: boolean;
  alCambiar: (valor: boolean) => void;
  titulo: string;
  detalle: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={activo} onChange={(e) => alCambiar(e.target.checked)} className="mt-1 size-4 accent-ki" />
      <span>
        <span className="font-semibold">{titulo}</span>
        <span className="block text-sm text-texto-suave">{detalle}</span>
      </span>
    </label>
  );
}

export function AdminWhatsapp() {
  const [conexion, setConexion] = useState<ConexionWhatsapp | null>(null);
  const [ajustes, setAjustes] = useState<AjustesWhatsapp | null>(null);
  const [mensajes, setMensajes] = useState<MensajeWhatsapp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargarMensajes = useCallback(async () => {
    try {
      setMensajes(await traerMensajesWhatsapp());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar.");
    }
  }, []);

  useEffect(() => {
    const espera = window.setTimeout(() => {
      // El servidor solo le responde al admin: se manda el token de la sesión.
      void supabaseNavegador()
        .auth.getSession()
        .then(({ data }) => conexionWhatsapp(data.session?.access_token ?? ""))
        .then(setConexion);
      void traerAjustesWhatsapp()
        .then(setAjustes)
        .catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo cargar."));
      void cargarMensajes();
    }, 0);
    return () => window.clearTimeout(espera);
  }, [cargarMensajes]);

  async function guardar() {
    if (!ajustes) return;
    setGuardando(true);
    try {
      await guardarAjustesWhatsapp(ajustes);
      setResultado({ tipo: "ok", texto: "Guardado." });
    } catch (e) {
      setResultado({ tipo: "error", texto: e instanceof Error ? e.message : "No se pudo guardar." });
    } finally {
      setGuardando(false);
    }
  }

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!ajustes) return <p className="text-texto-suave">Cargando…</p>;

  const cambiar = (cambios: Partial<AjustesWhatsapp>) => {
    setAjustes({ ...ajustes, ...cambios });
    setResultado(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-texto-suave">
        El bot usa el mismo número del local: vos seguís chateando desde la app y él se suma. Meta no cobra los mensajes a
        quien te escribió en las últimas 24 horas, así que el bot solo le escribe a quien escribió.
      </p>

      {/* ---------- Conexión ---------- */}
      <section className="panel p-4 md:p-5">
        <h2 className="mb-3 font-titulos font-bold">Conexión con Meta</h2>
        {conexion === null ? (
          <p className="text-texto-suave">Revisando…</p>
        ) : (
          <ul className="flex flex-col gap-2">
            <Estado
              listo={conexion.meta}
              texto={conexion.meta ? "Manda mensajes de verdad" : "Modo prueba: anota los mensajes pero no los manda"}
              falta="Faltan WHATSAPP_TOKEN y WHATSAPP_NUMERO_ID en el servidor."
            />
            <Estado
              listo={conexion.webhook}
              texto="Recibe los mensajes que llegan"
              falta="Faltan WHATSAPP_APP_SECRET y WHATSAPP_VERIFICACION en el servidor."
            />
            <Estado
              listo={conexion.tarea}
              texto="Revisa cada minuto si hay avisos para mandar"
              falta="Falta WHATSAPP_TAREA_CLAVE en el servidor (y la misma clave en Supabase)."
            />
          </ul>
        )}
        <p className="mt-3 text-sm text-texto-suave">Cómo conectarlo: docs/cambios-comunes.md → &quot;Conectar WhatsApp&quot;.</p>
      </section>

      {/* ---------- Ajustes ---------- */}
      <section className="panel flex flex-col gap-4 p-4 md:p-5">
        <h2 className="font-titulos font-bold">Qué hace el bot</h2>
        <Interruptor
          activo={ajustes.avisosPedidos}
          alCambiar={(v) => cambiar({ avisosPedidos: v })}
          titulo="Avisar a los clientes cómo va su pedido"
          detalle="Cuando lo empiezan a preparar, cuando sale (o está listo para retirar) y si se cancela. Solo a quienes mandaron el pedido por WhatsApp."
        />
        <Interruptor
          activo={ajustes.respuestaAuto}
          alCambiar={(v) => cambiar({ respuestaAuto: v })}
          titulo="Contestar con el link de la tienda"
          detalle="A quien escribe sin un pedido: le manda el link y si están abiertos. Como mucho una vez cada 12 horas por persona."
        />
        <Interruptor
          activo={ajustes.alertasDueno}
          alCambiar={(v) => cambiar({ alertasDueno: v })}
          titulo="Mandarme las alertas urgentes"
          detalle="Cocina desconectada, pedidos muy demorados, insumos agotados."
        />
        <Campo
          etiqueta="Mi celular para las alertas"
          ayuda="Tu celular personal (no el del local), con 54 adelante. Para que sea gratis, cada noche mandale un mensaje (por ejemplo «hola») al número del local desde este celular: el bot te confirma y te avisa durante 24 horas."
        >
          <input
            type="tel"
            inputMode="numeric"
            value={ajustes.telefonoAlertas}
            onChange={(e) => cambiar({ telefonoAlertas: e.target.value })}
            placeholder="542273000000"
            className={`${claseCampo} max-w-xs`}
          />
        </Campo>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void guardar()} disabled={guardando} className="boton boton-principal">
            <Save size={18} /> {guardando ? "Guardando…" : "Guardar"}
          </button>
          {resultado && <Aviso tipo={resultado.tipo}>{resultado.texto}</Aviso>}
        </div>
      </section>

      {/* ---------- Historial ---------- */}
      <section className="panel p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-titulos font-bold">Últimos mensajes</h2>
          <button type="button" onClick={() => void cargarMensajes()} className="boton boton-borde boton-chico">
            <RefreshCw size={16} /> Actualizar
          </button>
        </div>
        {mensajes === null ? (
          <p className="text-texto-suave">Cargando…</p>
        ) : mensajes.length === 0 ? (
          <p className="text-texto-suave">Todavía no hay mensajes.</p>
        ) : (
          <ul className="divide-y divide-tinta/8">
            {mensajes.map((m) => (
              <li key={m.id} className="flex gap-3 py-2">
                {m.direccion === "entrante" ? (
                  <ArrowDownLeft size={18} className="mt-0.5 shrink-0 text-texto-suave" aria-label="Llegó" />
                ) : (
                  <ArrowUpRight size={18} className="mt-0.5 shrink-0 text-ki" aria-label="Lo mandó el bot" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-sm">
                    <span className="text-texto-suave tabular-nums">{formatoFecha.format(new Date(m.creadoEn))}</span>
                    <span className="font-semibold">{nombreTipoMensaje(m.tipo)}</span>
                    {m.pedidoId && <span className="text-texto-suave">· Pedido #{m.pedidoId}</span>}
                    <span className="text-texto-suave">· {m.telefono}</span>
                    {m.estado === "prueba" && <span className="chip bg-tinta/8 text-texto-suave">Modo prueba</span>}
                    {m.estado === "error" && <span className="chip bg-rosa/15 text-rosa">No se mandó</span>}
                  </p>
                  {m.texto && <p className="mt-0.5 line-clamp-3 text-sm whitespace-pre-line">{m.texto}</p>}
                  {m.error && <p className="mt-0.5 text-sm text-rosa">{m.error}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
