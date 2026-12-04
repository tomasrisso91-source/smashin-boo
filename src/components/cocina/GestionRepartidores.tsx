"use client";

import { Bike, KeyRound, UserCheck, UserPlus, UserX, X } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { soloNumeros } from "@/lib/checkout";
import type { RepartidorCocina } from "@/lib/pedidos-cocina";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Alta, PIN nuevo y activar/desactivar repartidores (solo admin).
// Las funciones (crear_repartidor, etc.) están en la base de datos y
// comprueban ellas mismas que quien las usa sea admin.

interface Props {
  repartidores: RepartidorCocina[];
  onCambio: () => void;
  onCerrar: () => void;
}

/** PIN recién generado: se muestra una sola vez para anotarlo. */
type PinNuevo = { nombre: string; pin: string } | null;

export function GestionRepartidores({ repartidores, onCambio, onCerrar }: Props) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [pinNuevo, setPinNuevo] = useState<PinNuevo>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function ejecutar(funcion: string, parametros: Record<string, unknown>, nombreRepartidor: string) {
    setOcupado(true);
    setError(null);
    setPinNuevo(null);
    const { data, error } = await supabaseNavegador().rpc(funcion, parametros);
    setOcupado(false);
    if (error) {
      setError("No se pudo guardar. Revisá los datos y la conexión.");
      return false;
    }
    if (typeof data === "string") setPinNuevo({ nombre: nombreRepartidor, pin: data });
    onCambio();
    return true;
  }

  async function crear(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const tel = soloNumeros(telefono);
    if (nombre.trim().length < 2) return setError("Escribí el nombre del repartidor.");
    if (tel && (tel.length < 8 || tel.length > 13)) return setError("El teléfono tiene que tener entre 8 y 13 números.");
    const ok = await ejecutar("crear_repartidor", { p_nombre: nombre.trim(), p_telefono: tel }, nombre.trim());
    if (ok) {
      setNombre("");
      setTelefono("");
    }
  }

  function nuevoPin(r: RepartidorCocina) {
    if (window.confirm(`¿Generar un PIN nuevo para ${r.nombre}? El PIN anterior deja de funcionar.`)) {
      void ejecutar("nuevo_pin_repartidor", { p_id: r.id }, r.nombre);
    }
  }

  function cambiarActivo(r: RepartidorCocina) {
    const pregunta = r.activo
      ? `¿Desactivar a ${r.nombre}? No va a poder entrar más.`
      : `¿Reactivar a ${r.nombre}? Se le va a generar un PIN nuevo.`;
    if (window.confirm(pregunta)) {
      void ejecutar("cambiar_activo_repartidor", { p_id: r.id, p_activo: !r.activo }, r.nombre);
    }
  }

  return (
    <section className="panel mx-4 mt-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-titulos font-bold">
          <Bike size={20} className="text-ki" /> Repartidores
        </h2>
        <button type="button" onClick={onCerrar} className="boton boton-fantasma boton-icono" aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>

      {pinNuevo && (
        <p className="mt-3 rounded-lg border-2 border-ki bg-ki/10 px-4 py-3">
          PIN de <strong>{pinNuevo.nombre}</strong>:{" "}
          <strong className="font-titulos text-2xl tracking-widest text-ki">{pinNuevo.pin}</strong>
          <span className="block text-sm text-texto-suave">
            Anotalo o pasáselo ahora: por seguridad no se vuelve a mostrar. Entra en {location.origin}/reparto
          </span>
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 text-rosa">
          {error}
        </p>
      )}

      <ul className="mt-3 divide-y divide-ki/10">
        {repartidores.length === 0 && <li className="py-2 text-texto-suave">Todavía no hay repartidores.</li>}
        {repartidores.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
            <span className={r.activo ? "font-semibold" : "text-texto-suave line-through"}>{r.nombre}</span>
            {r.telefono && <span className="text-sm text-texto-suave">{r.telefono}</span>}
            <span className="ml-auto flex gap-2">
              {r.activo && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => nuevoPin(r)}
                  className="boton boton-borde boton-chico"
                >
                  <KeyRound size={15} /> PIN nuevo
                </button>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => cambiarActivo(r)}
                className={`boton boton-chico ${r.activo ? "boton-peligro" : "boton-borde"}`}
              >
                {r.activo ? <UserX size={15} /> : <UserCheck size={15} />}
                {r.activo ? "Desactivar" : "Reactivar"}
              </button>
            </span>
          </li>
        ))}
      </ul>

      <form onSubmit={crear} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Nombre
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={40}
            className="rounded-lg border border-ki/30 bg-fondo px-3 py-2 outline-none focus:border-ki"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Teléfono (opcional)
          <input
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            inputMode="tel"
            maxLength={20}
            className="rounded-lg border border-ki/30 bg-fondo px-3 py-2 outline-none focus:border-ki"
          />
        </label>
        <button
          type="submit"
          disabled={ocupado}
          className="boton boton-principal"
        >
          <UserPlus size={18} /> Agregar repartidor
        </button>
      </form>
    </section>
  );
}
