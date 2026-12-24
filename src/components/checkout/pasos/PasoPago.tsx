import { Banknote, Landmark } from "lucide-react";
import type { PuntosDelCliente } from "@/app/(tienda)/checkout/acciones";
import { LARGOS_MAXIMOS } from "@/lib/checkout";
import type { ConfigLocal } from "@/lib/configuracion";
import { formatearPrecio } from "@/lib/formato";
import { CajaPuntos } from "../CajaPuntos";
import { CampoTexto } from "../CampoTexto";
import { DatosTransferencia } from "../DatosTransferencia";
import { OpcionTarjeta } from "../OpcionTarjeta";
import type { PropsPaso } from "./tipos";

/** Paso 3 del checkout: puntos, forma de pago, aclaraciones y "recordar mis datos". */
export function PasoPago({
  datos,
  errores,
  cambiar,
  config,
  total,
  vuelto,
  subtotal,
  puntos,
  usarPuntos,
  alCambiarUsarPuntos,
  recordar,
  alCambiarRecordar,
}: PropsPaso & {
  config: ConfigLocal;
  total: number;
  /** Lo que hay que llevarle de vuelto (null si paga justo o no dijo con cuánto). */
  vuelto: number | null;
  subtotal: number;
  /** Puntos del cliente (null si no tiene o el programa está apagado). */
  puntos: PuntosDelCliente | null;
  usarPuntos: boolean;
  alCambiarUsarPuntos: (usar: boolean) => void;
  recordar: boolean;
  alCambiarRecordar: (recordar: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* Los puntos van acá porque son parte de cómo paga (bajan el total). */}
      {puntos && <CajaPuntos puntos={puntos} subtotal={subtotal} usar={usarPuntos} alCambiarUsar={alCambiarUsarPuntos} />}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold">¿Cómo pagás?</legend>
        {/* MercadoPago se suma acá cuando esté listo (etapa 4). */}
        <div className="grid gap-3 sm:grid-cols-2" id="campo-pago" tabIndex={-1}>
          <OpcionTarjeta
            nombre="pago"
            valor="efectivo"
            icono={Banknote}
            titulo="Efectivo"
            descripcion="Al recibir"
            elegida={datos.pago === "efectivo"}
            alElegir={() => cambiar("pago", "efectivo")}
          />
          <OpcionTarjeta
            nombre="pago"
            valor="transferencia"
            icono={Landmark}
            titulo="Transferencia"
            descripcion={config.aliasTransferencia ? `Alias: ${config.aliasTransferencia}` : "Te pasamos el alias"}
            elegida={datos.pago === "transferencia"}
            alElegir={() => cambiar("pago", "transferencia")}
          />
        </div>

        {datos.pago === "efectivo" && (
          <CampoTexto
            id="campo-pagaCon"
            etiqueta="¿Con cuánto pagás? (opcional)"
            inputMode="numeric"
            placeholder={`Ej.: ${formatearPrecio(Math.ceil(total / 10000) * 10000)}`}
            ayuda={
              vuelto !== null
                ? `Te llevamos ${formatearPrecio(vuelto)} de vuelto.`
                : "Si lo dejás vacío, entendemos que pagás justo."
            }
            value={datos.pagaCon}
            maxLength={LARGOS_MAXIMOS.pagaCon}
            onChange={(e) => cambiar("pagaCon", e.target.value)}
            error={errores.pagaCon}
          />
        )}
        {datos.pago === "transferencia" && (
          <DatosTransferencia alias={config.aliasTransferencia} total={total} whatsapp={config.whatsapp} />
        )}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="campo-aclaraciones" className="font-semibold">
          Aclaraciones del pedido (opcional)
        </label>
        <textarea
          id="campo-aclaraciones"
          rows={2}
          maxLength={LARGOS_MAXIMOS.aclaraciones}
          placeholder="Ej.: tocar timbre, no funciona el portero…"
          value={datos.aclaraciones}
          onChange={(e) => cambiar("aclaraciones", e.target.value)}
          className="resize-none rounded-xl border border-tinta/15 bg-hundido/30 px-3 py-2.5 placeholder:text-texto-suave/60 focus:border-ki/60 focus:outline-none"
        />
      </div>

      {/* Los datos quedan solo en este celular (localStorage), para el próximo pedido. */}
      <label className="-mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-texto-suave">
        <input
          type="checkbox"
          checked={recordar}
          onChange={(e) => alCambiarRecordar(e.target.checked)}
          className="size-5 accent-ki"
        />
        Recordar mis datos en este celular para el próximo pedido
      </label>
    </div>
  );
}
