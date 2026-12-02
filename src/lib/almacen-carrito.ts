// "Almacén" del carrito: guarda el carrito en memoria y en el navegador (localStorage),
// y avisa a los componentes cuando cambia.
// Se usa a través del hook useCarrito (src/components/carrito/useCarrito.ts).

import { leerLinea, type Carrito, type LineaCarrito } from "@/lib/carrito";

// La "v1" permite cambiar el formato en el futuro sin romper carritos viejos.
const CLAVE_ALMACENAMIENTO = "smashingbuu:carrito:v1";

const CARRITO_VACIO: Carrito = [];

let carritoActual: Carrito = CARRITO_VACIO;
let yaSeCargo = false;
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
  try {
    window.localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(carritoActual));
  } catch {
    // Modo incógnito o almacenamiento lleno: el carrito sigue funcionando en memoria.
  }
  avisarCambios();
}
