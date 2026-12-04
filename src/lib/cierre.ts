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
  efectivo: "💵 Efectivo",
  transferencia: "🏦 Transferencia",
  mercadopago: "💳 MercadoPago",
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
