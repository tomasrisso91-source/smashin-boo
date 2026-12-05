"use client";

import { Bike, Dices, KeyRound, RefreshCw, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import {
  agregarPersona,
  cambiarContrasena,
  cambiarRol,
  quitarAcceso,
  traerEquipo,
  type ResultadoEquipo,
} from "@/app/admin/acciones-equipo";
import { GestionRepartidores } from "@/components/cocina/GestionRepartidores";
import {
  generarContrasena,
  motivoParaNoTocar,
  nombreRol,
  problemaContrasena,
  problemaNuevaPersona,
  ROLES_EQUIPO,
  type PersonaEquipo,
  type RolEquipo,
} from "@/lib/equipo";
import type { RepartidorCocina } from "@/lib/pedidos-cocina";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Aviso, Campo, claseCampo } from "./campos";

// Equipo (/admin → Equipo, solo el admin): quién puede entrar al sistema y con qué rol,
// y los repartidores. Las cuentas las crea el servidor (app/admin/acciones-equipo.ts);
// las reglas están en lib/equipo.ts y la base las vuelve a controlar (0025_equipo.sql).

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Buenos_Aires",
});

/** Azar seguro del navegador (para las contraseñas), entre 0 y 1. */
const azarSeguro = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** Token de la sesión: el servidor lo usa para comprobar que quien pide es admin. */
async function tokenSesion(): Promise<string> {
  const { data } = await supabaseNavegador().auth.getSession();
  return data.session?.access_token ?? "";
}

type Mensaje = { tipo: "ok" | "error"; texto: string } | null;

const formularioVacio = { nombre: "", email: "", rol: "cocina" as RolEquipo, contrasena: "" };

export function AdminEquipo() {
  const [equipo, setEquipo] = useState<PersonaEquipo[] | null>(null);
  const [miUserId, setMiUserId] = useState("");
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [ocupado, setOcupado] = useState(false);
  const [nueva, setNueva] = useState(formularioVacio);
  /** Persona a la que se le está cambiando la contraseña (y la contraseña escrita). */
  const [cambiandoClave, setCambiandoClave] = useState<{ userId: string; contrasena: string } | null>(null);

  const [repartidores, setRepartidores] = useState<RepartidorCocina[]>([]);
  const [verRepartidores, setVerRepartidores] = useState(false);

  const cargar = useCallback(async () => {
    const resultado = await traerEquipo(await tokenSesion());
    if (resultado.ok) {
      setEquipo(resultado.datos.equipo);
      setMiUserId(resultado.datos.miUserId);
    } else {
      setMensaje({ tipo: "error", texto: resultado.error });
      setEquipo([]);
    }
  }, []);

  const cargarRepartidores = useCallback(async () => {
    const { data } = await supabaseNavegador().from("repartidores").select("id, nombre, telefono, activo").order("nombre");
    if (data) setRepartidores(data as RepartidorCocina[]);
  }, []);

  useEffect(() => {
    const primera = window.setTimeout(() => {
      void cargar();
      void cargarRepartidores();
    }, 0);
    return () => window.clearTimeout(primera);
  }, [cargar, cargarRepartidores]);

  /** Corre una acción del servidor, muestra el resultado y vuelve a leer el equipo. */
  async function ejecutar(accion: (token: string) => Promise<ResultadoEquipo>, textoOk: string): Promise<boolean> {
    setOcupado(true);
    setMensaje(null);
    const resultado = await accion(await tokenSesion());
    setOcupado(false);
    setMensaje(resultado.ok ? { tipo: "ok", texto: textoOk } : { tipo: "error", texto: resultado.error });
    if (resultado.ok) await cargar();
    return resultado.ok;
  }

  async function agregar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const problema = problemaNuevaPersona(nueva);
    if (problema) return setMensaje({ tipo: "error", texto: problema });
    const ok = await ejecutar(
      (token) => agregarPersona(token, nueva),
      `Listo: ${nueva.nombre.trim()} ya puede entrar con ${nueva.email.trim()} y la contraseña ${nueva.contrasena}. Pasásela en persona.`,
    );
    if (ok) setNueva(formularioVacio);
  }

  function elegirRol(persona: PersonaEquipo, rol: RolEquipo) {
    if (!equipo) return;
    const motivo = motivoParaNoTocar(persona, equipo, miUserId, { rol });
    if (motivo) return setMensaje({ tipo: "error", texto: motivo });
    if (!window.confirm(`¿Cambiar a ${persona.nombre} de ${nombreRol(persona.rol)} a ${nombreRol(rol)}?`)) return;
    void ejecutar((token) => cambiarRol(token, persona.userId, rol), `${persona.nombre} ahora es ${nombreRol(rol)}.`);
  }

  function quitar(persona: PersonaEquipo) {
    if (!equipo) return;
    const motivo = motivoParaNoTocar(persona, equipo, miUserId, "quitar");
    if (motivo) return setMensaje({ tipo: "error", texto: motivo });
    const pregunta = `¿Quitarle el acceso a ${persona.nombre}? Se borra su cuenta y no va a poder entrar más. Si vuelve, se lo agrega de nuevo.`;
    if (!window.confirm(pregunta)) return;
    void ejecutar((token) => quitarAcceso(token, persona.userId), `${persona.nombre} ya no tiene acceso.`);
  }

  async function guardarClave(persona: PersonaEquipo) {
    if (!cambiandoClave) return;
    const problema = problemaContrasena(cambiandoClave.contrasena);
    if (problema) return setMensaje({ tipo: "error", texto: problema });
    const { contrasena } = cambiandoClave;
    const ok = await ejecutar(
      (token) => cambiarContrasena(token, persona.userId, contrasena),
      `Contraseña nueva de ${persona.nombre}: ${contrasena}. Pasásela en persona.`,
    );
    if (ok) setCambiandoClave(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-titulos text-xl font-black">
          <UsersRound size={22} className="text-ki" /> Equipo
        </h2>
        <button type="button" onClick={() => void cargar()} disabled={ocupado} className="boton boton-fantasma boton-chico ml-auto">
          <RefreshCw size={16} /> Actualizar
        </button>
        <p className="w-full text-texto-suave">
          Quién puede entrar a la cocina y a la administración, y con qué rol. Las contraseñas no se guardan a la vista:
          anotala o pasala en el momento.
        </p>
      </header>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {/* ---------- Lista del personal ---------- */}
      <section className="panel p-4">
        {equipo === null && <p className="text-texto-suave">Cargando…</p>}
        {equipo?.length === 0 && !mensaje && <p className="text-texto-suave">Todavía no hay nadie en el equipo.</p>}
        <ul className="divide-y divide-white/8">
          {equipo?.map((persona) => {
            const soyYo = persona.userId === miUserId;
            const motivoQuitar = motivoParaNoTocar(persona, equipo, miUserId, "quitar");
            const editandoClave = cambiandoClave?.userId === persona.userId;
            return (
              <li key={persona.userId} className="flex flex-col gap-3 py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold">
                      {persona.nombre} {soyYo && <span className="chip ml-1">Vos</span>}
                    </p>
                    <p className="text-sm text-texto-suave">{persona.email || "Sin email"}</p>
                    <p className="text-xs text-texto-suave">
                      {persona.ultimoIngreso
                        ? `Último ingreso: ${formatoFecha.format(new Date(persona.ultimoIngreso))}`
                        : "Todavía no entró"}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="sr-only">Rol de {persona.nombre}</span>
                    <select
                      value={persona.rol}
                      disabled={ocupado || soyYo}
                      title={soyYo ? "No podés cambiar tu propio rol" : undefined}
                      onChange={(e) => elegirRol(persona, e.target.value as RolEquipo)}
                      className={claseCampo}
                    >
                      {ROLES_EQUIPO.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() =>
                        setCambiandoClave(editandoClave ? null : { userId: persona.userId, contrasena: generarContrasena(azarSeguro) })
                      }
                      className="boton boton-borde boton-chico"
                    >
                      <KeyRound size={15} /> Contraseña
                    </button>
                    <button
                      type="button"
                      disabled={ocupado || motivoQuitar !== null}
                      title={motivoQuitar ?? undefined}
                      onClick={() => quitar(persona)}
                      className="boton boton-peligro boton-chico"
                    >
                      <UserMinus size={15} /> Quitar acceso
                    </button>
                  </span>
                </div>

                {editandoClave && (
                  <div className="flex flex-wrap items-end gap-3 rounded-lg bg-white/4 p-3">
                    <Campo etiqueta={`Contraseña nueva para ${persona.nombre}`} ayuda="Letras y números, 8 o más caracteres.">
                      <input
                        value={cambiandoClave.contrasena}
                        onChange={(e) => setCambiandoClave({ userId: persona.userId, contrasena: e.target.value })}
                        autoComplete="new-password"
                        spellCheck={false}
                        maxLength={72}
                        className={claseCampo}
                      />
                    </Campo>
                    <button
                      type="button"
                      onClick={() => setCambiandoClave({ userId: persona.userId, contrasena: generarContrasena(azarSeguro) })}
                      className="boton boton-fantasma boton-chico"
                    >
                      <Dices size={15} /> Otra
                    </button>
                    <button type="button" disabled={ocupado} onClick={() => void guardarClave(persona)} className="boton boton-principal boton-chico">
                      Guardar contraseña
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* ---------- Agregar una persona ---------- */}
      <section className="panel p-4">
        <h3 className="flex items-center gap-2 font-titulos font-bold">
          <UserPlus size={20} className="text-ki" /> Agregar una persona
        </h3>
        <form onSubmit={agregar} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <input
              value={nueva.nombre}
              onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })}
              maxLength={40}
              autoComplete="off"
              className={claseCampo}
            />
          </Campo>
          <Campo etiqueta="Email" ayuda="Con este email entra a la cocina o a la administración.">
            <input
              type="email"
              value={nueva.email}
              onChange={(e) => setNueva({ ...nueva, email: e.target.value })}
              autoComplete="off"
              className={claseCampo}
            />
          </Campo>
          <Campo etiqueta="Rol" ayuda={ROLES_EQUIPO.find((r) => r.id === nueva.rol)?.detalle}>
            <select
              value={nueva.rol}
              onChange={(e) => setNueva({ ...nueva, rol: e.target.value as RolEquipo })}
              className={claseCampo}
            >
              {ROLES_EQUIPO.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Contraseña inicial" ayuda="Letras y números, 8 o más caracteres. Pasásela en persona.">
            <span className="flex gap-2">
              <input
                value={nueva.contrasena}
                onChange={(e) => setNueva({ ...nueva, contrasena: e.target.value })}
                autoComplete="new-password"
                spellCheck={false}
                maxLength={72}
                className={`${claseCampo} min-w-0 flex-1`}
              />
              <button
                type="button"
                onClick={() => setNueva({ ...nueva, contrasena: generarContrasena(azarSeguro) })}
                className="boton boton-borde boton-chico"
              >
                <Dices size={15} /> Generar
              </button>
            </span>
          </Campo>
          <div className="sm:col-span-2">
            <button type="submit" disabled={ocupado} className="boton boton-principal">
              <UserPlus size={18} /> Agregar al equipo
            </button>
          </div>
        </form>
      </section>

      {/* ---------- Repartidores (entran con PIN, no con email) ---------- */}
      <section className="panel flex flex-wrap items-center gap-3 p-4">
        <div className="flex-1">
          <h3 className="flex items-center gap-2 font-titulos font-bold">
            <Bike size={20} className="text-ki" /> Repartidores
          </h3>
          <p className="text-sm text-texto-suave">
            Entran desde el celular con un PIN de 6 números.{" "}
            {repartidores.filter((r) => r.activo).length} activos
            {repartidores.some((r) => !r.activo) && `, ${repartidores.filter((r) => !r.activo).length} dados de baja`}.
          </p>
        </div>
        <button type="button" onClick={() => setVerRepartidores(true)} className="boton boton-borde">
          <Bike size={18} /> Manejar repartidores
        </button>
      </section>

      {verRepartidores && (
        <GestionRepartidores
          repartidores={repartidores}
          onCambio={() => void cargarRepartidores()}
          onCerrar={() => setVerRepartidores(false)}
        />
      )}
    </div>
  );
}
