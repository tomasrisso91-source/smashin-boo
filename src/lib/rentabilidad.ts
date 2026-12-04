// Rentabilidad del mes, en funciones "puras" (sin pantalla ni base de datos).
//
// Estado de resultados (lo que se gana de verdad):
//   ventas
//   − mercadería según las recetas de lo vendido      (costo "teórico")
//   − mermas y faltantes de los conteos               (lo que se pierde)
//   = margen bruto
//   − gastos variables (publicidad, comisiones…)
//   − gastos fijos (alquiler, sueldos…)
//   = ganancia
//
// La mercadería sale de los movimientos de stock: cada venta guardó el costo
// del momento, así una suba de precios no cambia los meses anteriores.

import { diasDelMes } from "@/lib/gastos";

/** Una fila de la función rentabilidad_mensual (0010_gastos.sql). */
export interface MesRentabilidad {
  /** "2026-12-01" */
  mes: string;
  ventas: number;
  envios: number;
  pedidos: number;
  unidades: number;
  /** Noches con al menos un pedido. */
  noches: number;
  costoTeorico: number;
  mermas: number;
  /** Faltante (+) o sobrante (−) de los conteos, en pesos. */
  diferencias: number;
  compras: number;
  gastosFijos: number;
  gastosVariables: number;
}

export interface ResultadoMes {
  ventas: number;
  /** Mercadería según las recetas. */
  costoTeorico: number;
  /** Mermas + diferencias de conteo. */
  perdidas: number;
  /** Mercadería que se usó de verdad (teórico + pérdidas). */
  costoReal: number;
  margenBruto: number;
  gastosVariables: number;
  gastosFijos: number;
  ganancia: number;
  /** Partes de las ventas (0.3 = 30%). null si no hubo ventas. */
  foodCostTeorico: number | null;
  foodCostReal: number | null;
  margenGanancia: number | null;
  ticketPromedio: number;
  /** Hubo ventas pero no movimientos de stock (meses antes de 0007, o sin recetas). */
  sinDatosDeMercaderia: boolean;
}

function proporcion(parte: number, total: number): number | null {
  return total > 0 ? parte / total : null;
}

export function resultadoDelMes(fila: MesRentabilidad): ResultadoMes {
  const perdidas = fila.mermas + fila.diferencias;
  const costoReal = fila.costoTeorico + perdidas;
  const margenBruto = fila.ventas - costoReal;
  const ganancia = margenBruto - fila.gastosVariables - fila.gastosFijos;
  return {
    ventas: fila.ventas,
    costoTeorico: fila.costoTeorico,
    perdidas,
    costoReal,
    margenBruto,
    gastosVariables: fila.gastosVariables,
    gastosFijos: fila.gastosFijos,
    ganancia,
    foodCostTeorico: proporcion(fila.costoTeorico, fila.ventas),
    foodCostReal: proporcion(costoReal, fila.ventas),
    margenGanancia: proporcion(ganancia, fila.ventas),
    ticketPromedio: fila.pedidos > 0 ? Math.round(fila.ventas / fila.pedidos) : 0,
    sinDatosDeMercaderia: fila.ventas > 0 && fila.costoTeorico === 0,
  };
}

// =========================================================
// Mes en curso: proyección a fin de mes
// =========================================================

/**
 * Si el mes sigue al mismo ritmo, ¿cómo termina?
 * Lo que depende de las ventas (ventas, mercadería, mermas) se estira a todo el mes.
 * Los gastos NO se estiran: los fijos ya están cargados completos y los variables
 * se suelen cargar como una factura por mes (publicidad, pago a repartidores).
 * null si todavía no terminó ninguna noche.
 * @param nochesTerminadas días del mes que ya pasaron (sin contar la noche de hoy)
 */
export function proyectarMes(fila: MesRentabilidad, nochesTerminadas: number): MesRentabilidad | null {
  if (nochesTerminadas < 1) return null;
  const total = diasDelMes(fila.mes);
  if (nochesTerminadas >= total) return fila;
  const factor = total / nochesTerminadas;
  const estirar = (valor: number) => Math.round(valor * factor);
  return {
    ...fila,
    ventas: estirar(fila.ventas),
    envios: estirar(fila.envios),
    pedidos: estirar(fila.pedidos),
    unidades: estirar(fila.unidades),
    noches: estirar(fila.noches),
    costoTeorico: estirar(fila.costoTeorico),
    mermas: estirar(fila.mermas),
    diferencias: estirar(fila.diferencias),
    compras: estirar(fila.compras),
  };
}

// =========================================================
// Punto de equilibrio
// Cuánto hay que vender para cubrir los gastos fijos (ganancia 0).
// De cada $100 vendidos, una parte se va en mercadería y gastos variables;
// lo que queda ("contribución") es lo que paga los fijos.
// =========================================================

export interface PuntoEquilibrio {
  /** Ventas del mes que cubren los gastos fijos. */
  ventas: number;
  /** Pedidos del mes, con el ticket promedio actual. */
  pedidos: number;
  /** Pedidos por noche abierta. null si no se sabe cuántas noches abre. */
  pedidosPorNoche: number | null;
  /** De cada $1 vendido, cuánto queda para pagar los fijos (0.55 = 55 centavos). */
  contribucion: number;
}

/**
 * @param nochesPorMes noches que abre el local en un mes (de un mes completo o proyectado)
 * null si no hay ventas para calcularlo o si con cada venta se pierde plata.
 */
export function puntoDeEquilibrio(resultado: ResultadoMes, nochesPorMes: number): PuntoEquilibrio | null {
  if (resultado.ventas <= 0 || resultado.ticketPromedio <= 0) return null;
  const contribucion = 1 - (resultado.costoReal + resultado.gastosVariables) / resultado.ventas;
  if (contribucion <= 0) return null;
  const ventas = Math.ceil(resultado.gastosFijos / contribucion / 1000) * 1000;
  const pedidos = Math.ceil(ventas / resultado.ticketPromedio);
  return {
    ventas,
    pedidos,
    pedidosPorNoche: nochesPorMes > 0 ? Math.ceil(pedidos / nochesPorMes) : null,
    contribucion,
  };
}
