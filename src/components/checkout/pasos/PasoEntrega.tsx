import { Clock, Footprints, Motorbike, Zap } from "lucide-react";
import { LARGOS_MAXIMOS, type Cuando, type DatosPedido } from "@/lib/checkout";
import type { ConfigLocal } from "@/lib/configuracion";
import { formatearPrecio } from "@/lib/formato";
import { estadoDelLocal, formatearHora, horarioDelDia, type MomentoLocal } from "@/lib/horarios";
import { CampoTexto } from "../CampoTexto";
import { OpcionTarjeta } from "../OpcionTarjeta";
import type { PropsPaso } from "./tipos";

/** Paso 2 del checkout: delivery o take away, dirección y cuándo. */
export function PasoEntrega({
  datos,
  errores,
  cambiar,
  config,
  ahora,
  abierto,
  cuando,
  horariosDisponibles,
}: PropsPaso & {
  config: ConfigLocal;
  ahora: MomentoLocal;
  abierto: boolean;
  /** El "cuándo" que vale de verdad (si el local está cerrado, solo puede ser programado). */
  cuando: Cuando;
  horariosDisponibles: number[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold">¿Cómo lo querés?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <OpcionTarjeta
            nombre="entrega"
            valor="delivery"
            icono={Motorbike}
            titulo="Delivery"
            descripcion={config.costoEnvio === 0 ? "Envío gratis" : `Envío ${formatearPrecio(config.costoEnvio)}`}
            elegida={datos.entrega === "delivery"}
            alElegir={() => cambiar("entrega", "delivery")}
          />
          <OpcionTarjeta
            nombre="entrega"
            valor="take-away"
            icono={Footprints}
            titulo="Take away"
            descripcion={`Retirás en ${config.direccion}`}
            elegida={datos.entrega === "take-away"}
            alElegir={() => cambiar("entrega", "take-away")}
          />
        </div>

        {datos.entrega === "delivery" && (
          <div className="mt-2 flex flex-col gap-4">
            <CampoTexto
              id="campo-direccion"
              etiqueta="Dirección"
              autoComplete="street-address"
              placeholder="Calle y número"
              maxLength={LARGOS_MAXIMOS.direccion}
              value={datos.direccion}
              onChange={(e) => cambiar("direccion", e.target.value)}
              error={errores.direccion}
            />
            <CampoTexto
              id="campo-referencia"
              etiqueta="Entre calles / referencia (opcional)"
              placeholder="Ej.: casa con portón negro"
              maxLength={LARGOS_MAXIMOS.referencia}
              value={datos.referencia}
              onChange={(e) => cambiar("referencia", e.target.value)}
            />
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold">¿Cuándo?</legend>
        {!abierto && (
          <p className="rounded-xl border border-rosa/40 bg-rosa/10 p-3 text-sm">
            {horariosDisponibles.length > 0
              ? `En este momento el local está cerrado (hoy abrimos de ${formatearHora(horarioDelDia(config, ahora.dia).apertura)} a ${formatearHora(horarioDelDia(config, ahora.dia).cierre)}). Podés programar tu pedido para más tarde.`
              : `${estadoDelLocal(ahora, config).texto}. Hoy ya no se pueden programar pedidos.`}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2" id="campo-cuando" tabIndex={-1}>
          <OpcionTarjeta
            nombre="cuando"
            valor="ya"
            icono={Zap}
            titulo="Lo antes posible"
            descripcion={abierto ? textoDemora(datos.entrega, config.demoraMinima) : "Disponible cuando abrimos"}
            elegida={cuando === "ya"}
            alElegir={() => cambiar("cuando", "ya")}
            deshabilitada={!abierto}
          />
          <OpcionTarjeta
            nombre="cuando"
            valor="programado"
            icono={Clock}
            titulo="Programar"
            descripcion="Elegí la hora"
            elegida={cuando === "programado"}
            alElegir={() => cambiar("cuando", "programado")}
            deshabilitada={horariosDisponibles.length === 0}
          />
        </div>

        {cuando === "programado" &&
          (horariosDisponibles.length === 0 ? (
            <p className="text-rosa">Por hoy ya no se pueden programar pedidos.</p>
          ) : (
            <div className="flex flex-col gap-1">
              <label htmlFor="campo-horario" className="font-semibold">
                Hora
              </label>
              <select
                id="campo-horario"
                value={datos.horario ?? ""}
                onChange={(e) => {
                  cambiar("horario", e.target.value === "" ? null : Number(e.target.value));
                  // Elegir una hora = pedido programado. Así, si el local abre mientras
                  // el cliente completa el formulario, no se pierde la hora elegida.
                  cambiar("cuando", "programado");
                }}
                aria-invalid={errores.horario ? true : undefined}
                className={`rounded-xl border bg-fondo-2 px-3 py-2.5 ${errores.horario ? "border-rosa" : "border-tinta/15"}`}
              >
                <option value="">Elegí un horario</option>
                {horariosDisponibles.map((minutos) => (
                  <option key={minutos} value={minutos}>
                    {formatearHora(minutos)} hs
                  </option>
                ))}
              </select>
            </div>
          ))}
        {/* Afuera de la lista: así se ve aunque la lista no aparezca (no quedan horarios). */}
        {errores.horario && <p className="text-sm text-rosa">{errores.horario}</p>}
        {errores.cuando && <p className="text-sm text-rosa">{errores.cuando}</p>}
      </fieldset>
    </div>
  );
}

/** "Llega en unos 30 min" (delivery) o "Listo en unos 30 min" (retira). La demora se cambia en /admin. */
export function textoDemora(entrega: DatosPedido["entrega"], demora: number): string {
  if (demora <= 0) return "Lo preparamos ya";
  return `${entrega === "delivery" ? "Llega" : "Listo"} en unos ${demora} min`;
}
