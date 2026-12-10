// "Almacén" del carrito: guarda el carrito en memoria y en el navegador (localStorage),
// y avisa a los componentes cuando cambia.
// Se usa a través del hook useCarrito (src/components/carrito/useCarrito.ts).

import {
  leerLinea,
  sincronizarCarrito,
  textoAvisoSincronizacion,
  type Carrito,
  type ExtraParaSincronizar,
  type LineaCarrito,
  type ProductoParaSincronizar,
} from "@/lib/carrito";

// La "v1" permite cambiar el formato en el futuro sin romper carritos viejos.
const CLAVE_ALMACENAMIENTO = "smashingbuu:carrito:v1";

const CARRITO_VACIO: Carrito = [];

let carritoActual: Carrito = CARRITO_VACIO;
let yaSeCargo = false;
/** Aviso para el cliente cuando el carrito se puso al día con el menú ("Sacamos X…"). */
let avisoActual: string | null = null;
const oyentes = new Set<() => void>();

function leerDelNavegador(): Carrito {
  try {
    const texto = window.localStorage.getItem(CLAVE_ALMACENAMIENTO);
    if (!texto) return CARRITO_VACIO;
    const datos: unknown = JSON.parse(texto);
    return Array.isArray(datos)
      ? datos.map(leerLinea).filter((linea): linea is LineaCarrito => linea !== null)
      : CARRITO_VACIO;
  } catch {
    // Si el dato está corrupto o el navegador bloquea el acceso, arrancamos vacío.
    return CARRITO_VACIO;
  }
}

function avisarCambios() {
  for (const oyente of oyentes) oyente();
}

/** Carga el carrito guardado la primera vez que se necesita (solo en el navegador). */
function cargarSiHaceFalta() {
  if (yaSeCargo || typeof window === "undefined") return;
  yaSeCargo = true;
  carritoActual = leerDelNavegador();

  // Si el cliente tiene la tienda abierta en dos pestañas, las mantenemos sincronizadas.
  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_ALMACENAMIENTO) {
      carritoActual = leerDelNavegador();
      avisarCambios();
    }
  });
}

export function suscribirseAlCarrito(oyente: () => void): () => void {
  cargarSiHaceFalta();
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function obtenerCarrito(): Carrito {
  cargarSiHaceFalta();
  return carritoActual;
}

/** En el servidor no hay navegador: el carrito siempre arranca vacío. */
export function obtenerCarritoEnServidor(): Carrito {
  return CARRITO_VACIO;
}

/** Aplica un cambio al carrito, lo guarda en el navegador y avisa a la pantalla. */
export function actualizarCarrito(cambio: (carrito: Carrito) => Carrito) {
  carritoActual = cambio(obtenerCarrito());
  // Con el pedido vacío (lo vació el cliente o ya se confirmó), el aviso viejo ya no sirve.
  if (carritoActual.length === 0) avisoActual = null;
  try {
    window.localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(carritoActual));
  } catch {
    // Modo incógnito o almacenamiento lleno: el carrito sigue funcionando en memoria.
  }
  avisarCambios();
}

/**
 * Compara el carrito guardado con el menú actual (lib/carrito.ts → sincronizarCarrito):
 * actualiza precios, nombres y fotos, y saca lo que ya no se vende. Si cambió algo,
 * lo guarda y deja un aviso para mostrarle al cliente.
 * La llama el panel "Mi pedido", que está en todas las páginas de la tienda y recibe el menú.
 */
export function sincronizarConMenu(
  productos: readonly ProductoParaSincronizar[],
  extras: readonly ExtraParaSincronizar[],
) {
  const resultado = sincronizarCarrito(obtenerCarrito(), productos, extras);
  if (!resultado.cambio) return;
  actualizarCarrito(() => resultado.carrito);
  const aviso = textoAvisoSincronizacion(resultado);
  if (aviso) {
    avisoActual = aviso;
    avisarCambios();
  }
}

export function obtenerAvisoCarrito(): string | null {
  cargarSiHaceFalta();
  return avisoActual;
}

/** En el servidor nunca hay aviso. */
export function obtenerAvisoEnServidor(): string | null {
  return null;
}

/** El cliente cerró el aviso ("Entendido"). */
export function descartarAvisoCarrito() {
  avisoActual = null;
  avisarCambios();
}
