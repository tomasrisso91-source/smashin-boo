"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { leerNumero } from "@/lib/costos";
import { CATEGORIAS_GASTO, datosCategoria, NOMBRE_TIPO_GASTO, type CategoriaGasto, type TipoGasto } from "@/lib/gastos";
import { ICONO_GASTO } from "@/components/ui/iconos";
import { Aviso, Campo, claseCampo } from "../campos";

// Botón de opción (categoría o tipo): el elegido queda marcado en amarillo suave,
// para no competir con "Guardar", que es la acción principal del formulario.
function claseOpcion(elegida: boolean): string {
  return `boton boton-chico rounded-full ${elegida ? "border-ki bg-ki/15 text-ki" : "boton-borde"}`;
}

// Formulario de un gasto. Sirve para los dos casos:
//   - gasto suelto: pide la fecha;
//   - gasto que se repite cada mes: pide el día del mes.

export interface ValoresGasto {
  categoria: CategoriaGasto;
  tipo: TipoGasto;
  descripcion: string;
  monto: number;
  /** Solo gasto suelto: "2026-12-10". */
  fecha: string;
  /** Solo gasto que se repite: 1 a 28. */
  dia: number;
}

export function FormularioGasto({
  inicial,
  repite,
  fechaMinima,
  fechaMaxima,
  onGuardar,
  onCancelar,
}: {
  inicial: ValoresGasto;
  /** true = gasto que se repite cada mes. */
  repite: boolean;
  fechaMinima?: string;
  fechaMaxima?: string;
  onGuardar: (valores: ValoresGasto) => Promise<void>;
  onCancelar: () => void;
}) {
  const [categoria, setCategoria] = useState<CategoriaGasto>(inicial.categoria);
  const [tipo, setTipo] = useState<TipoGasto>(inicial.tipo);
  const [descripcion, setDescripcion] = useState(inicial.descripcion);
  const [monto, setMonto] = useState(inicial.monto ? String(inicial.monto) : "");
  const [fecha, setFecha] = useState(inicial.fecha);
  const [dia, setDia] = useState(String(inicial.dia));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function elegirCategoria(nueva: CategoriaGasto) {
    setCategoria(nueva);
    // El tipo sugerido de la categoría (se puede cambiar después).
    setTipo(datosCategoria(nueva).tipo);
    // Si la descripción estaba vacía o era el nombre de otra categoría, se propone el de esta.
    if (!descripcion.trim() || CATEGORIAS_GASTO.some((c) => c.titulo === descripcion)) {
      setDescripcion(datosCategoria(nueva).titulo.replace(/ \(.*\)$/, ""));
    }
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const pesos = leerNumero(monto);
    const numeroDia = Number(dia);
    if (!descripcion.trim()) return setError("Escribí una descripción (ej.: Alquiler diciembre).");
    if (pesos === null || pesos < (repite ? 1 : 0)) return setError("Escribí el monto en pesos (ej.: 350000).");
    if (!repite && !fecha) return setError("Elegí la fecha.");
    if (repite && !(Number.isInteger(numeroDia) && numeroDia >= 1 && numeroDia <= 28)) {
      return setError("El día tiene que ser entre 1 y 28.");
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ categoria, tipo, descripcion: descripcion.trim(), monto: Math.round(pesos), fecha, dia: numeroDia });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="panel flex flex-col gap-4 border-ki/30 p-4">
      <div className="flex flex-col gap-2">
        <span className="font-semibold">Categoría</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORIAS_GASTO.map((c) => {
            const Icono = ICONO_GASTO[c.id];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => elegirCategoria(c.id)}
                aria-pressed={categoria === c.id}
                className={claseOpcion(categoria === c.id)}
              >
                <Icono size={16} /> {c.titulo.replace(/ \(.*\)$/, "")}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
        <Campo etiqueta="Descripción">
          <input value={descripcion} maxLength={80} onChange={(e) => setDescripcion(e.target.value)} className={claseCampo} />
        </Campo>
        <Campo etiqueta="Monto ($)" ayuda={repite ? undefined : "0 = este mes no se pagó."}>
          <input
            inputMode="decimal"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="350000"
            className={claseCampo}
          />
        </Campo>
        {repite ? (
          <Campo etiqueta="Día del mes" ayuda="Del 1 al 28.">
            <input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} className={claseCampo} />
          </Campo>
        ) : (
          <Campo etiqueta="Fecha">
            <input
              type="date"
              value={fecha}
              min={fechaMinima}
              max={fechaMaxima}
              onChange={(e) => setFecha(e.target.value)}
              className={claseCampo}
            />
          </Campo>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-semibold">Tipo</span>
        <div className="flex flex-wrap items-center gap-2">
          {(["fijo", "variable"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              aria-pressed={tipo === t}
              className={claseOpcion(tipo === t)}
            >
              {NOMBRE_TIPO_GASTO[t]}
            </button>
          ))}
          <span className="text-sm text-texto-suave">
            {tipo === "fijo" ? "Se paga igual, vendas mucho o poco." : "Sube o baja según lo que vendés."}
          </span>
        </div>
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={guardando} className="boton boton-principal">
          <Check size={18} /> {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" onClick={onCancelar} className="boton boton-fantasma">
          Cancelar
        </button>
      </div>
    </form>
  );
}
