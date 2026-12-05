/* =========================================================
   Dragón de energía de Smashing Buu
   Un dragón chino tradicional (diseño propio: verde jade con musgo,
   cuernos ramificados y escamas) que vuela hasta "Mi pedido"
   llevando la foto del producto.

   Portado de legacy/dragon.js a TypeScript. La lógica es la misma.
   Crea elementos sueltos en la página y los anima con requestAnimationFrame;
   los estilos están en src/app/estilos-marca.css (clases "dragon-…").
   ========================================================= */

import { EVENTO_MOSTRAR_ENCABEZADO } from "@/lib/encabezado";
import { sonarAgregado, sonarSalida } from "@/lib/sonidos";
import { DRAGON_CABEZA_SVG } from "./cabeza-svg";

const DURACION_LARGA = 1900; // milisegundos del primer vuelo (con la vuelta en el aire)
const DURACION_CORTA = 1300; // vuelos siguientes: directos, para no hacer esperar
const DRAGON_SEGMENTOS = 48; // cantidad de "anillos" del cuerpo
const DRAGON_SEPARACION = 0.0075; // distancia (en tiempo) entre anillos
// Las chispas y líneas se crean cada este tiempo (y no en cada cuadro):
// así un celular de 120 Hz no fabrica el doble de efectos que uno de 60 Hz.
const INTERVALO_EFECTOS = 1000 / 60;

/** id del botón "Mi pedido", que es el destino del dragón. */
export const ID_BOTON_CARRITO = "abrir-carrito";

interface Punto {
  x: number;
  y: number;
}

export interface OpcionesDragon {
  /** Cuántas unidades se agregaron (se muestra "+N" al llegar). Por defecto 1. */
  cantidad?: number;
  /** Se ejecuta cuando el dragón llega al carrito. */
  alLlegar?: () => void;
  /** El botón presionado: si está en una tarjeta con aura de ki, el aura estalla. */
  elementoOrigen?: HTMLElement;
}

/** Cuántos dragones volaron desde que se abrió la página. */
let vuelosHechos = 0;

/**
 * El vuelo que está en el aire, si hay uno.
 * Solo vuela un dragón a la vez: si se agrega otro producto mientras vuela,
 * no sale un segundo dragón; el que ya vuela suma la cantidad ("+2", "+3"…).
 */
let vueloActual: { cantidad: number; alLlegar: (() => void)[] } | null = null;

// ---------- utilidades ----------
function centroDe(rect: DOMRect): Punto {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function suavizar(t: number): number {
  // arranca y frena suave
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.max(minimo, Math.min(maximo, valor));
}

/** Capa transparente encima de toda la página, donde se dibujan los efectos. */
function crearCapa(): HTMLDivElement {
  const capa = document.createElement("div");
  capa.className = "dragon-capa";
  capa.setAttribute("aria-hidden", "true");
  document.body.appendChild(capa);
  return capa;
}

/** Vuelve a disparar una animación CSS de una clase aunque ya se haya usado. */
function reiniciarClase(elemento: HTMLElement, clase: string) {
  elemento.classList.remove(clase);
  void elemento.offsetWidth; // truco: obliga al navegador a "olvidar" la animación anterior
  elemento.classList.add(clase);
}

/** Crea un elemento en la capa del dragón que se borra solo al terminar su animación. */
function crearEfimero(capa: HTMLElement, clase: string, punto: Punto): HTMLDivElement {
  const elemento = document.createElement("div");
  elemento.className = clase;
  elemento.style.left = punto.x + "px";
  elemento.style.top = punto.y + "px";
  elemento.addEventListener("animationend", () => elemento.remove());
  capa.appendChild(elemento);
  return elemento;
}

// Crea la función que da la posición del dragón en el instante t (0 a 1).
// Es una curva Bézier; el primer vuelo además tiene un "loop" (vuelta en el aire).
// "fin" se puede actualizar durante el vuelo (si el botón se movió) y la curva lo sigue.
function crearRecorrido(inicio: Punto, fin: Punto, conLoop: boolean): (t: number) => Punto {
  const ancho = window.innerWidth;
  const alto = window.innerHeight;
  const lado = inicio.x < ancho / 2 ? 1 : -1;

  const p1 = { x: limitar(inicio.x - lado * 220, 60, ancho - 60), y: limitar(inicio.y - 320, 80, alto) };
  const radioLoop = Math.min(90, ancho * 0.12);

  return (t) => {
    const p2 = { x: limitar(fin.x - 260, 60, ancho - 60), y: limitar(fin.y + 380, 0, alto - 40) };
    const u = 1 - t;
    let x = u * u * u * inicio.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * fin.x;
    let y = u * u * u * inicio.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * fin.y;

    // loop entre t = 0.30 y t = 0.62
    if (conLoop && t > 0.3 && t < 0.62) {
      const v = (t - 0.3) / 0.32;
      const angulo = v * Math.PI * 2;
      x += radioLoop * Math.sin(angulo) * lado;
      y -= radioLoop * (1 - Math.cos(angulo));
    }
    return { x, y };
  };
}

// ---------- efectos sueltos ----------
function crearChispa(capa: HTMLElement, punto: Punto) {
  const chispa = crearEfimero(capa, "dragon-chispa", {
    x: punto.x + (Math.random() - 0.5) * 24,
    y: punto.y + (Math.random() - 0.5) * 24,
  });
  const tamano = 4 + Math.random() * 8;
  chispa.style.width = tamano + "px";
  chispa.style.height = tamano + "px";
  chispa.style.setProperty("--dx", (Math.random() - 0.5) * 60 + "px");
  chispa.style.setProperty("--dy", (Math.random() - 0.2) * 60 + "px");
  if (Math.random() < 0.4) chispa.classList.add("rosa");
}

// Líneas de velocidad como en el animé
function crearLineaVelocidad(capa: HTMLElement, punto: Punto, angulo: number) {
  const desvio = (Math.random() - 0.5) * 50;
  const linea = crearEfimero(capa, "dragon-linea", {
    x: punto.x + Math.cos(angulo + Math.PI / 2) * desvio,
    y: punto.y + Math.sin(angulo + Math.PI / 2) * desvio,
  });
  linea.style.width = 60 + Math.random() * 90 + "px";
  linea.style.setProperty("--angulo", angulo + Math.PI + "rad");
}

// Cuadro de impacto: rayos alrededor del carrito y un destello
function crearImpacto(capa: HTMLElement, punto: Punto) {
  crearEfimero(capa, "dragon-rayos", punto);
  const destello = crearEfimero(capa, "dragon-destello", punto);
  destello.style.setProperty("--x", punto.x + "px");
  destello.style.setProperty("--y", punto.y + "px");
}

// Nubecitas que deja el dragón a su paso (como en las pinturas chinas)
function crearNube(capa: HTMLElement, punto: Punto) {
  const nube = crearEfimero(capa, "dragon-nube", punto);
  nube.style.setProperty("--escala", String(0.6 + Math.random() * 0.6));
}

function mostrarMasUno(capa: HTMLElement, punto: Punto, cantidad: number, clase = "dragon-mas-uno") {
  crearEfimero(capa, clase, punto).textContent = "+" + cantidad;
}

/**
 * Para quien pidió "reducir movimiento" en su celular: sin vuelo,
 * solo aparece el "+N" quieto y el botón "Mi pedido" brilla un momento.
 */
function confirmarSinMovimiento(destino: HTMLElement, cantidad: number) {
  const capa = crearCapa();
  mostrarMasUno(capa, centroDe(destino.getBoundingClientRect()), cantidad, "dragon-mas-uno dragon-mas-uno--quieto");
  reiniciarClase(destino, "confirmado");
  setTimeout(() => capa.remove(), 1500);
}

/** Si el botón está en una tarjeta con aura de ki, el aura da un estallido (el ki se vuelve dragón). */
function estallarAura(elementoOrigen?: HTMLElement) {
  const aura = elementoOrigen?.closest(".producto")?.querySelector<HTMLElement>(".ki");
  if (!aura) return;
  reiniciarClase(aura, "ki--estallido");
  setTimeout(() => aura.classList.remove("ki--estallido"), 600);
}

/** Vibración cortita (solo en celulares que la permiten, como los Android). */
function vibrar() {
  navigator.vibrate?.(12);
}

/** Un dragón ya vuela: solo marcamos el toque con una onda en el botón presionado. */
function marcarToque(rectOrigen: DOMRect) {
  const capa = crearCapa();
  crearEfimero(capa, "dragon-onda dragon-onda--inicio", centroDe(rectOrigen));
  setTimeout(() => capa.remove(), 900);
}

// ---------- animación principal ----------
/**
 * Lanza el dragón desde un botón hasta "Mi pedido".
 * @param rectOrigen getBoundingClientRect() del botón presionado
 * @param imagen ruta de la foto del producto
 * @param opciones cantidad agregada y qué hacer al llegar (opcionales)
 */
export function lanzarDragon(rectOrigen: DOMRect, imagen: string, opciones: OpcionesDragon = {}) {
  const cantidad = Math.max(1, Math.floor(opciones.cantidad ?? 1));
  const botonCarrito = document.getElementById(ID_BOTON_CARRITO);

  // Sin botón de destino no hay a dónde volar.
  if (!botonCarrito) {
    opciones.alLlegar?.();
    return;
  }

  // En el celular el encabezado (donde está la bolsa) puede estar escondido: que aparezca.
  // El dragón mide la bolsa en cada cuadro, así que la sigue mientras baja.
  window.dispatchEvent(new Event(EVENTO_MOSTRAR_ENCABEZADO));

  // "Reducir movimiento": confirmación quieta, sin dragón.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    confirmarSinMovimiento(botonCarrito, cantidad);
    sonarAgregado();
    vibrar();
    opciones.alLlegar?.();
    return;
  }

  // Ya hay un dragón en el aire: se suma a ese vuelo.
  if (vueloActual) {
    vueloActual.cantidad += cantidad;
    if (opciones.alLlegar) vueloActual.alLlegar.push(opciones.alLlegar);
    marcarToque(rectOrigen);
    estallarAura(opciones.elementoOrigen);
    return;
  }

  const vuelo = { cantidad, alLlegar: opciones.alLlegar ? [opciones.alLlegar] : [] };
  vueloActual = vuelo;

  const destino: HTMLElement = botonCarrito;
  const fin = centroDe(destino.getBoundingClientRect());
  const inicio = centroDe(rectOrigen);

  // El primer vuelo es el "show" completo; los siguientes, más cortos y sin vuelta.
  const primerVuelo = vuelosHechos === 0;
  vuelosHechos++;
  const duracion = primerVuelo ? DURACION_LARGA : DURACION_CORTA;

  const capa = crearCapa();
  estallarAura(opciones.elementoOrigen);
  sonarSalida(); // "fiuu" al salir; el pop suena al llegar

  // Carga de energía en el botón
  crearEfimero(capa, "dragon-onda dragon-onda--inicio", inicio);

  // Cuerpo: anillos de mayor a menor
  const segmentos: HTMLDivElement[] = [];
  for (let i = 0; i < DRAGON_SEGMENTOS; i++) {
    const seg = document.createElement("div");
    seg.className = "dragon-segmento con-aleta"; // púas en todo el lomo
    if (i < 12) seg.classList.add("con-melena"); // melena que flamea en el cuello
    if (i === 6 || i === 14 || i === 27 || i === 35) {
      // cuatro patas con garras
      seg.innerHTML = '<div class="dragon-pata"><i></i><i></i><i></i></div>';
    }
    const tamano = 24 - (i / DRAGON_SEGMENTOS) * 17;
    seg.style.width = tamano + "px";
    seg.style.height = tamano + "px";
    capa.appendChild(seg);
    segmentos.push(seg);
  }

  // Punta de la cola
  const cola = document.createElement("div");
  cola.className = "dragon-cola";
  capa.appendChild(cola);

  // Cabeza
  const cabeza = document.createElement("div");
  cabeza.className = "dragon-cabeza";
  cabeza.innerHTML = DRAGON_CABEZA_SVG;
  capa.appendChild(cabeza);

  // Producto que lleva en la boca
  const carga = document.createElement("img");
  carga.className = "dragon-carga";
  carga.src = imagen;
  carga.alt = "";
  capa.appendChild(carga);

  const recorrido = crearRecorrido(inicio, fin, primerVuelo);
  let comienzo: number | null = null;
  let ultimoEfecto = 0;

  function posicionar(elemento: HTMLElement, punto: Punto, angulo: number, voltear: boolean) {
    elemento.style.transform =
      `translate(${punto.x}px, ${punto.y}px) translate(-50%, -50%) rotate(${angulo}rad)` +
      (voltear ? " scaleY(-1)" : "");
  }

  function cuadro(ahora: number) {
    if (comienzo === null) comienzo = ahora;
    const progreso = Math.min((ahora - comienzo) / duracion, 1);

    // Si la persona deslizó la pantalla, el botón "Mi pedido" pudo moverse: lo seguimos.
    // (Se lee antes de mover nada en este cuadro, para no frenar al navegador.)
    const destinoAhora = centroDe(destino.getBoundingClientRect());
    fin.x = destinoAhora.x;
    fin.y = destinoAhora.y;
    const t = suavizar(progreso);

    // Cabeza: posición actual y hacia dónde mira
    const p = recorrido(t);
    const antes = recorrido(Math.max(t - 0.01, 0));
    const angulo = Math.atan2(p.y - antes.y, p.x - antes.x);
    posicionar(cabeza, p, angulo, Math.abs(angulo) > Math.PI / 2);

    // La hamburguesa va delante de la boca
    const cargaX = p.x + Math.cos(angulo) * 50;
    const cargaY = p.y + Math.sin(angulo) * 50;
    carga.style.transform = `translate(${cargaX}px, ${cargaY}px) translate(-50%, -50%) rotate(${progreso * 720}deg)`;

    // Cada anillo sigue a la cabeza con un pequeño retraso
    // (con una ondulación para que parezca una serpiente)
    let ultimo = p;
    for (let i = 0; i < segmentos.length; i++) {
      const ti = Math.max(t - (i + 1) * DRAGON_SEPARACION, 0);
      const pi = recorrido(ti);
      const pa = recorrido(Math.max(ti - 0.01, 0));
      const ai = Math.atan2(pi.y - pa.y, pi.x - pa.x);
      const onda = Math.sin(ahora / 90 - i * 0.5) * (3 + i * 0.15);
      pi.x += Math.cos(ai + Math.PI / 2) * onda;
      pi.y += Math.sin(ai + Math.PI / 2) * onda;
      posicionar(segmentos[i], pi, ai, Math.abs(ai) > Math.PI / 2);
      ultimo = pi;
    }
    posicionar(cola, ultimo, angulo, false);

    // Líneas de velocidad detrás de la cabeza y estela de chispas
    // (a ritmo fijo, sin importar cuántos cuadros por segundo dibuje la pantalla)
    if (ahora - ultimoEfecto >= INTERVALO_EFECTOS) {
      ultimoEfecto = ahora;
      crearLineaVelocidad(capa, p, angulo);
      if (Math.random() < 0.6) crearChispa(capa, recorrido(Math.max(t - 0.06, 0)));
      if (Math.random() < 0.12) crearNube(capa, ultimo);
    }

    // Al final la cabeza "entra" al carrito
    const desvanecer = String(progreso > 0.88 ? (1 - progreso) / 0.12 : 1);
    for (const elemento of [cabeza, carga, cola, ...segmentos]) {
      elemento.style.opacity = desvanecer;
    }

    if (progreso < 1) {
      requestAnimationFrame(cuadro);
    } else {
      llegar();
    }
  }

  function llegar() {
    crearImpacto(capa, fin);
    crearEfimero(capa, "dragon-onda", fin);
    crearEfimero(capa, "dragon-onda dragon-onda--retrasada", fin);
    for (let i = 0; i < 18; i++) crearChispa(capa, fin);
    mostrarMasUno(capa, fin, vuelo.cantidad);

    // El botón "Mi pedido" se sacude con el impacto
    reiniciarClase(destino, "impacto");
    sonarAgregado(); // pop al llegar (al salir sonó el "fiuu")
    vibrar();

    // El cielo queda libre para el próximo dragón
    vueloActual = null;
    for (const funcion of vuelo.alLlegar) funcion();

    for (const elemento of [cabeza, carga, cola, ...segmentos]) elemento.remove();
    // la capa se borra cuando terminan las chispas y ondas
    setTimeout(() => capa.remove(), 1200);
  }

  requestAnimationFrame(cuadro);
}
