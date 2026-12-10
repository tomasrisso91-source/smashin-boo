// Cierre del día: funciones "puras" (reciben los pedidos de la noche y devuelven las cuentas).
// La pantalla está en components/admin/AdminCierre.tsx y los datos en lib/cierre-datos.ts.
//
// Cuentas de la caja:
//   efectivo esperado = fondo inicial
//                     + efectivo cobrado (en el local y por los repartidores)
//                     − envíos que se quedan los repartidores (si es así)
//                     − salidas de caja (ej.: se compró hielo)
//   diferencia        = efectivo contado − efectivo esperado
//                       (negativo = falta plata; positivo = sobra)

import { sumarDias } from "@/lib/metricas";

export type MedioPago = "efectivo" | "transferencia" | "mercadopago";

/** Lo mínimo de un pedido que hace falta para el cierre. */
export interface PedidoCierre {
  id: number;
  estado: "nuevo" | "en_preparacion" | "listo" | "en_camino" | "entregado" | "cancelado";
  clienteNombre: string;
  entrega: "delivery" | "take-away";
  pago: MedioPago;
  pagado: boolean;
  envio: number;
  total: number;
  repartidorId: string | null;
}

export interface RepartidorCierre {
  id: string;
  nombre: string;
}

export const NOMBRE_MEDIO: Record<MedioPago, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  mercadopago: "MercadoPago",
};

export interface TotalMedio {
  medio: MedioPago;
  pedidos: number;
  total: number;
  /** Pedidos de este medio que la cocina todavía no marcó como pagados. */
  sinMarcar: PedidoCierre[];
}

export interface RendicionRepartidor {
  /** null = pedidos delivery sin repartidor asignado. */
  repartidorId: string | null;
  nombre: string;
  pedidos: number;
  /** Efectivo que cobró en la calle. */
  efectivo: number;
  /** Envíos de todos sus pedidos (en efectivo o no). */
  envios: number;
  /** Lo que tiene que entregar en la caja. */
  aRendir: number;
}

export interface ResumenCierre {
  /** Pedidos que cuentan (no cancelados). */
  pedidos: number;
  ventas: number;
  porMedio: TotalMedio[];
  /** Efectivo de pedidos que se retiran en el local. */
  efectivoLocal: number;
  repartidores: RendicionRepartidor[];
  /** Pedidos que todavía no se entregaron: el cierre se puede hacer, pero conviene revisar. */
  sinTerminar: PedidoCierre[];
  cancelados: number;
}

export interface OpcionesCierre {
  /** Los repartidores se quedan con el envío como pago (no lo rinden). */
  enviosRepartidor: boolean;
}

/** Arma todas las cuentas de la noche. */
export function resumirCierre(
  pedidos: PedidoCierre[],
  repartidores: RepartidorCierre[],
  opciones: OpcionesCierre,
): ResumenCierre {
  const validos = pedidos.filter((p) => p.estado !== "cancelado");

  const porMedio: TotalMedio[] = (["efectivo", "transferencia", "mercadopago"] as const).map((medio) => {
    const delMedio = validos.filter((p) => p.pago === medio);
    return {
      medio,
      pedidos: delMedio.length,
      total: sumar(delMedio.map((p) => p.total)),
      sinMarcar: delMedio.filter((p) => !p.pagado),
    };
  });

  // Rendición: un grupo por repartidor (y uno para los delivery sin asignar).
  const nombrePorId = new Map(repartidores.map((r) => [r.id, r.nombre]));
  const grupos = new Map<string | null, PedidoCierre[]>();
  for (const p of validos.filter((p) => p.entrega === "delivery")) {
    const lista = grupos.get(p.repartidorId) ?? [];
    lista.push(p);
    grupos.set(p.repartidorId, lista);
  }
  const rendiciones: RendicionRepartidor[] = [...grupos.entries()].map(([id, lista]) => {
    const efectivo = sumar(lista.filter((p) => p.pago === "efectivo").map((p) => p.total));
    const envios = sumar(lista.map((p) => p.envio));
    return {
      repartidorId: id,
      nombre: id === null ? "Sin repartidor asignado" : (nombrePorId.get(id) ?? "Repartidor borrado"),
      pedidos: lista.length,
      efectivo,
      envios,
      aRendir: opciones.enviosRepartidor ? efectivo - envios : efectivo,
    };
  });
  // Primero los repartidores por nombre; "sin asignar" al final.
  rendiciones.sort((a, b) =>
    a.repartidorId === null ? 1 : b.repartidorId === null ? -1 : a.nombre.localeCompare(b.nombre, "es"),
  );

  return {
    pedidos: validos.length,
    ventas: sumar(validos.map((p) => p.total)),
    porMedio,
    efectivoLocal: sumar(validos.filter((p) => p.entrega === "take-away" && p.pago === "efectivo").map((p) => p.total)),
    repartidores: rendiciones,
    sinTerminar: validos.filter((p) => p.estado !== "entregado"),
    cancelados: pedidos.length - validos.length,
  };
}

/**
 * Efectivo que tendría que haber en la caja.
 * `rendido` = lo que de verdad entregaron los repartidores (si no se pasa, lo que debían entregar).
 * Así, si un repartidor rindió de menos, se ve en SU fila y no como faltante de la caja.
 */
export function efectivoEsperado(resumen: ResumenCierre, fondoInicial: number, salidas: number, rendido?: number): number {
  const entregado = rendido ?? sumar(resumen.repartidores.map((r) => r.aRendir));
  return fondoInicial + resumen.efectivoLocal + entregado - salidas;
}

/** Texto para la diferencia de caja: "Cierra justo", "Faltan $ 500", "Sobran $ 200". */
export function estadoDiferencia(diferencia: number): "justo" | "falta" | "sobra" {
  if (diferencia === 0) return "justo";
  return diferencia < 0 ? "falta" : "sobra";
}

function sumar(numeros: number[]): number {
  return numeros.reduce((total, n) => total + n, 0);
}

// ---------------------------------------------------------------------
// Reglas chicas que usa la pantalla del cierre (AdminCierre.tsx)
// ---------------------------------------------------------------------

/**
 * Monto más grande que se acepta en un campo del cierre: $ 100.000.000.
 * La base guarda los montos como "integer" (llega hasta unos 2.100 millones); con este
 * tope, aunque se sumen varios campos, nunca se pasa de ahí y el error se explica antes.
 */
export const MONTO_MAXIMO_CIERRE = 100_000_000;

/** Lo que se cuenta a mano, ya convertido a números, para revisarlo antes de guardar. */
export interface MontosCierre {
  fondo: number;
  salidas: number;
  contado: number;
  /** Lo que rindió cada repartidor (con su nombre, para el mensaje). */
  rendidos: { nombre: string; monto: number }[];
}

/** Revisa que ningún monto sea absurdo. Devuelve el mensaje de error, o null si está todo bien. */
export function validarMontosCierre(montos: MontosCierre): string | null {
  const tope = MONTO_MAXIMO_CIERRE.toLocaleString("es-AR");
  const campos = [
    { nombre: "El cambio al abrir", monto: montos.fondo },
    { nombre: "Lo que salió de la caja", monto: montos.salidas },
    { nombre: "El efectivo contado", monto: montos.contado },
    ...montos.rendidos.map((r) => ({ nombre: `Lo que rindió ${r.nombre}`, monto: r.monto })),
  ];
  // Math.abs: el rendido puede ser negativo (cuando la caja le paga al repartidor).
  const excedido = campos.find((c) => Math.abs(c.monto) > MONTO_MAXIMO_CIERRE);
  return excedido ? `${excedido.nombre} es demasiado grande (el máximo es $ ${tope}). Revisá que no sobren ceros.` : null;
}

/**
 * ¿Cambiaron las cuentas de la noche? Se usa justo antes de guardar: si mientras la pantalla
 * estaba abierta entró, se canceló o se reasignó un pedido, los números que se ven ya no
 * son los que va a guardar la base.
 * Se comparan las ventas, el efectivo del local (que define el efectivo esperado) y lo que
 * tiene que rendir cada repartidor.
 */
export function cambioElResumen(antes: ResumenCierre, ahora: ResumenCierre): boolean {
  if (antes.ventas !== ahora.ventas || antes.pedidos !== ahora.pedidos || antes.efectivoLocal !== ahora.efectivoLocal) {
    return true;
  }
  const huella = (r: ResumenCierre) => r.repartidores.map((x) => `${x.repartidorId ?? "-"}:${x.aRendir}`).join("|");
  return huella(antes) !== huella(ahora);
}

/**
 * Al volver a abrir una noche ya cerrada: qué rendidos se cargan en el formulario.
 * Solo los que fueron distintos de lo que había que rendir; los demás quedan vacíos
 * (= "rindió justo", que es lo que se toma por defecto).
 * Un rendido negativo (la caja le pagó al repartidor) no se carga como texto, porque al
 * leerlo se perdería el signo: queda vacío y sigue al valor por defecto.
 */
export function rendidosParaFormulario(
  rendiciones: { repartidorId: string | null; aRendir: number; rendido: number }[],
): Record<string, string> {
  return Object.fromEntries(
    rendiciones
      .filter((r) => r.rendido !== r.aRendir && r.rendido >= 0)
      .map((r) => [r.repartidorId ?? "", String(r.rendido)]),
  );
}

/**
 * ¿Se puede cambiar el cierre de esa noche? El admin, cualquiera; el encargado, solo esta
 * noche o la anterior (lo mismo que controla guardar_cierre en la base).
 * Las noches son textos "AAAA-MM-DD", así que se pueden comparar como texto.
 */
export function puedeEditarNoche(jornada: string, nocheActual: string, esAdmin: boolean): boolean {
  return esAdmin || jornada >= sumarDias(nocheActual, -1);
}

/**
 * ¿El error de Supabase dice que la tabla de cierres todavía no existe (falta correr el SQL)?
 * 42P01 = "la tabla no existe" en Postgres; PGRST205 = Supabase no la encuentra en su lista
 * de tablas ("schema cache").
 */
export function esTablaCierresInexistente(error: { code?: string; message?: string }): boolean {
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const mensaje = error.message ?? "";
  return /cierres_dia/.test(mensaje) && /schema cache|does not exist|no existe/.test(mensaje);
}
