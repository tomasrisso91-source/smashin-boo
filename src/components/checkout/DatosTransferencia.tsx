"use client";

import { Check, Copy, Landmark, MessageCircle } from "lucide-react";
import { useState } from "react";
import { linkWhatsApp, mensajeComprobante, telefonoParaMostrar } from "@/lib/checkout";
import { formatearPrecio } from "@/lib/formato";

/**
 * Qué tiene que hacer el cliente que paga por transferencia:
 * a qué alias transferir (con botón para copiarlo), cuánto,
 * y a qué WhatsApp mandar el comprobante (con el mensaje ya escrito).
 *
 * Si el alias no está cargado en /admin → Local, se le dice que se lo pasan por WhatsApp.
 * `numero` solo existe cuando el pedido ya se guardó (pantalla final).
 */
export function DatosTransferencia({
  alias,
  total,
  whatsapp,
  numero,
}: {
  alias: string | null;
  total: number;
  whatsapp: string;
  numero?: number;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiarAlias() {
    if (!alias) return;
    try {
      await navigator.clipboard.writeText(alias);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar (navegador viejo): el alias igual está a la vista.
    }
  }

  return (
    <div className="panel flex flex-col gap-3 p-4 text-left">
      <p className="flex items-center gap-2 font-titulos font-bold">
        <Landmark size={18} className="shrink-0 text-ki" /> Pago por transferencia
      </p>

      {alias ? (
        <>
          <p className="text-texto-suave">
            Transferí <strong className="text-texto">{formatearPrecio(total)}</strong> a este alias:
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-ki/40 bg-hundido/30 py-2 pr-2 pl-3">
            <span className="min-w-0 flex-1 font-titulos text-lg font-bold break-all text-ki">{alias}</span>
            <button type="button" onClick={copiarAlias} className="boton boton-borde boton-chico shrink-0">
              {copiado ? <Check size={16} /> : <Copy size={16} />}
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
        </>
      ) : (
        <p className="text-texto-suave">
          Apenas veamos tu pedido te pasamos el alias por WhatsApp para que transfieras{" "}
          <strong className="text-texto">{formatearPrecio(total)}</strong>.
        </p>
      )}

      <p className="text-texto-suave">
        Después mandanos el comprobante al WhatsApp{" "}
        <strong className="text-texto whitespace-nowrap">{telefonoParaMostrar(whatsapp)}</strong>.
      </p>

      {numero !== undefined && (
        <a
          href={linkWhatsApp(mensajeComprobante(numero, total), whatsapp)}
          target="_blank"
          rel="noopener"
          className="boton boton-borde w-full"
        >
          <MessageCircle size={18} /> Mandar el comprobante
        </a>
      )}
    </div>
  );
}
