// Programa de puntos (fidelización). Lógica pura: recibe datos y devuelve un resultado.
//
// Cómo funciona (lo configura el admin en /admin → Fidelización, tabla "puntos_config"):
// - Cada pedido ENTREGADO suma un porcentaje de lo que se pagó en productos (sin el envío).
// - 1 punto = $1 de descuento en un pedido futuro.
// - Para usarlos hace falta una compra mínima, y solo cubren hasta un tope (% del subtotal).
// - El cliente se identifica por su teléfono (ver normalizarTelefono).
// El saldo lo calcula la base (función saldo_puntos), sumando los movimientos de cada pedido.

export interface ConfigPuntos {
  /** Apagado = no se suman puntos nuevos ni se pueden usar. */
  activo: boolean;
  /** Porcentaje de cada compra que vuelve en puntos (5 = 5 %). */
  porcentaje: number;
  /** Hasta qué porcentaje del subtotal se puede pagar con puntos (50 = la mitad). */
  topeCanje: number;
  /** Subtotal mínimo del pedido para poder usar puntos, en pesos. */
  compraMinima: number;
  /** Días sin comprar después de los cuales se pierden los puntos (null = no vencen). */
  vencimientoDias: number | null;
}

/** Valores de arranque (los mismos que la migración 0024). El programa arranca apagado. */
export const CONFIG_PUNTOS_POR_DEFECTO: ConfigPuntos = {
  activo: false,
  porcentaje: 5,
  topeCanje: 50,
  compraMinima: 10000,
  vencimientoDias: null,
};

export interface FilaConfigPuntos {
  activo: boolean;
  porcentaje: number;
  tope_canje: number;
  compra_minima: number;
  vencimiento_dias: number | null;
}

export const COLUMNAS_CONFIG_PUNTOS = "activo, porcentaje, tope_canje, compra_minima, vencimiento_dias";

export function desdeFilaConfigPuntos(fila: FilaConfigPuntos): ConfigPuntos {
  return {
    activo: fila.activo,
    porcentaje: fila.porcentaje,
    topeCanje: fila.tope_canje,
    compraMinima: fila.compra_minima,
    vencimientoDias: fila.vencimiento_dias,
  };
}

export function aFilaConfigPuntos(c: ConfigPuntos): FilaConfigPuntos {
  return {
    activo: c.activo,
    porcentaje: c.porcentaje,
    tope_canje: c.topeCanje,
    compra_minima: c.compraMinima,
    vencimiento_dias: c.vencimientoDias,
  };
}

/** Límites de cada valor (los mismos "check" de la tabla en la base). */
export const LIMITES_PUNTOS = {
  porcentaje: { minimo: 1, maximo: 50 },
  topeCanje: { minimo: 1, maximo: 100 },
  vencimientoDias: { minimo: 30, maximo: 730 },
} as const;

/**
 * Teléfono "normalizado" para identificar al cliente: 10 números (característica + número),
 * sin el 54 del país, el 9 de celular, el 0 de larga distancia ni el 15.
 * Así "02273 15 421475", "2273421475" y "+54 9 2273 421475" son la misma persona.
 * Devuelve null si no se puede saber (por ejemplo, si falta la característica):
 * ese pedido no suma ni usa puntos.
 */
export function normalizarTelefono(texto: string): string | null {
  let numeros = texto.replace(/\D/g, "");
  if (numeros.startsWith("54") && numeros.length >= 12) numeros = numeros.slice(2);
  if (numeros.startsWith("9") && numeros.length === 11) numeros = numeros.slice(1);
  if (numeros.startsWith("0")) numeros = numeros.slice(1);
  if (numeros.length === 12) {
    // Tiene el 15 después de la característica. Las características argentinas tienen
    // 2, 3 o 4 números; se prueba primero con 4 (la de Carmen de Areco es 2273).
    for (const largo of [4, 3, 2]) {
      if (numeros.slice(largo, largo + 2) === "15") {
        numeros = numeros.slice(0, largo) + numeros.slice(largo + 2);
        break;
      }
    }
  }
  return /^[1-9][0-9]{9}$/.test(numeros) ? numeros : null;
}

/** Puntos que suma un pedido entregado: el porcentaje de lo pagado en productos, redondeado para abajo. */
export function puntosGanados(pagadoEnProductos: number, porcentaje: number): number {
  if (pagadoEnProductos <= 0 || porcentaje <= 0) return 0;
  return Math.floor((pagadoEnProductos * porcentaje) / 100);
}

/**
 * Cuántos puntos puede usar el cliente en este pedido (= pesos de descuento).
 * 0 si el programa está apagado o el pedido no llega a la compra mínima.
 */
export function maximoCanje(saldo: number, subtotal: number, config: ConfigPuntos): number {
  if (!config.activo || saldo <= 0 || subtotal < config.compraMinima) return 0;
  const tope = Math.floor((subtotal * config.topeCanje) / 100);
  return Math.max(0, Math.min(saldo, tope));
}

/** Lo que escribe el admin en el formulario de /admin → Fidelización (todo como texto). */
export interface FormularioPuntos {
  activo: boolean;
  porcentaje: string;
  topeCanje: string;
  compraMinima: string;
  /** Vacío = no vencen. */
  vencimientoDias: string;
}

export function aFormularioPuntos(c: ConfigPuntos): FormularioPuntos {
  return {
    activo: c.activo,
    porcentaje: String(c.porcentaje),
    topeCanje: String(c.topeCanje),
    compraMinima: String(c.compraMinima),
    vencimientoDias: c.vencimientoDias === null ? "" : String(c.vencimientoDias),
  };
}

/** Número entero escrito por una persona ("10.000" → 10000). null si no es un número. */
function entero(texto: string): number | null {
  const limpio = texto.replace(/[.\s$%]/g, "");
  return /^\d+$/.test(limpio) ? Number(limpio) : null;
}

/** Revisa el formulario. Devuelve la configuración nueva o un mensaje de error. */
export function leerFormularioPuntos(f: FormularioPuntos): ConfigPuntos | string {
  const { porcentaje: lp, topeCanje: lt, vencimientoDias: lv } = LIMITES_PUNTOS;
  const porcentaje = entero(f.porcentaje);
  if (porcentaje === null || porcentaje < lp.minimo || porcentaje > lp.maximo) {
    return `El porcentaje que vuelve en puntos va de ${lp.minimo} a ${lp.maximo}.`;
  }
  const topeCanje = entero(f.topeCanje);
  if (topeCanje === null || topeCanje < lt.minimo || topeCanje > lt.maximo) {
    return `El tope para pagar con puntos va de ${lt.minimo} % a ${lt.maximo} %.`;
  }
  const compraMinima = entero(f.compraMinima || "0");
  if (compraMinima === null) return "Escribí la compra mínima en pesos (0 = sin mínimo).";
  let vencimientoDias: number | null = null;
  if (f.vencimientoDias.trim() !== "") {
    vencimientoDias = entero(f.vencimientoDias);
    if (vencimientoDias === null || vencimientoDias < lv.minimo || vencimientoDias > lv.maximo) {
      return `El vencimiento va de ${lv.minimo} a ${lv.maximo} días (vacío = no vencen).`;
    }
  }
  return { activo: f.activo, porcentaje, topeCanje, compraMinima, vencimientoDias };
}
