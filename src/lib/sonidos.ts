// Efectos de sonido de la tienda, generados con el navegador (Web Audio):
// no hay archivos de audio, no pesan nada y no tienen licencias.
//
// Reglas para que sean discretos:
// - Volumen general bajo (VOLUMEN_GENERAL).
// - Solo suenan cuando el cliente toca algo (los navegadores igual no dejan
//   reproducir sonido antes del primer toque).
// - Arrancan prendidos (decisión del dueño), pero el botón del parlante
//   (BotonSonido.tsx) los apaga y la elección queda guardada en el navegador.
//
// Funciona como el almacén del carrito: guarda la preferencia y avisa a los
// componentes cuando cambia (ver useSyncExternalStore en BotonSonido.tsx).

const CLAVE_ALMACENAMIENTO = "smashingbuu:sonido:v1";
const VOLUMEN_GENERAL = 0.45; // de 0 a 1 (con 0.15 casi no se oía en parlantes de notebook)

// ---------- preferencia: prendido / apagado ----------
let prendido = true;
let yaSeCargo = false;
const oyentes = new Set<() => void>();

function cargarSiHaceFalta() {
  if (yaSeCargo || typeof window === "undefined") return;
  yaSeCargo = true;
  try {
    prendido = window.localStorage.getItem(CLAVE_ALMACENAMIENTO) !== "apagado";
  } catch {
    // si el navegador bloquea el acceso, queda prendido
  }
}

export function sonidoPrendido(): boolean {
  cargarSiHaceFalta();
  return prendido;
}

/** En el servidor no hay navegador: se dibuja como prendido (el valor por defecto). */
export function sonidoPrendidoEnServidor(): boolean {
  return true;
}

export function suscribirseAlSonido(oyente: () => void): () => void {
  cargarSiHaceFalta();
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function cambiarSonido(valor: boolean) {
  prendido = valor;
  try {
    if (valor) window.localStorage.removeItem(CLAVE_ALMACENAMIENTO);
    else window.localStorage.setItem(CLAVE_ALMACENAMIENTO, "apagado");
  } catch {
    // sin almacenamiento, la elección dura hasta cerrar la página
  }
  for (const oyente of oyentes) oyente();
}

// ---------- motor de audio ----------
interface Audio {
  contexto: AudioContext;
  salida: GainNode; // control de volumen general: todo pasa por acá
}

let audio: Audio | null = null;

/** Prepara el audio la primera vez. Devuelve null si el sonido está apagado o no hay soporte. */
function prepararAudio(): Audio | null {
  if (!sonidoPrendido() || typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!audio) {
    const contexto = new AudioContext();
    const salida = contexto.createGain();
    salida.gain.value = VOLUMEN_GENERAL;
    salida.connect(contexto.destination);
    audio = { contexto, salida };
  }
  if (audio.contexto.state === "suspended") void audio.contexto.resume();
  return audio;
}

/** Una nota corta: sube rápido y se apaga suave (como una campanita). */
function nota(a: Audio, frecuencia: number, inicio: number, duracion: number, volumen: number, tipo: OscillatorType = "sine") {
  const oscilador = a.contexto.createOscillator();
  const envolvente = a.contexto.createGain();
  oscilador.type = tipo;
  oscilador.frequency.value = frecuencia;
  envolvente.gain.setValueAtTime(0.0001, inicio);
  envolvente.gain.exponentialRampToValueAtTime(volumen, inicio + 0.01);
  envolvente.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
  oscilador.connect(envolvente).connect(a.salida);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracion + 0.02);
}

/** Campanita: la nota más un armónico agudo (lo que le da el brillo de metal). */
function campanita(a: Audio, frecuencia: number, inicio: number) {
  nota(a, frecuencia, inicio, 0.55, 0.6);
  nota(a, frecuencia * 2.76, inicio, 0.18, 0.12);
}

// Ruido (como el "shhh" de una radio) para el viento del dragón. Se crea una sola vez.
let ruido: AudioBuffer | null = null;
function obtenerRuido(a: Audio): AudioBuffer {
  if (!ruido) {
    ruido = a.contexto.createBuffer(1, Math.floor(a.contexto.sampleRate * 0.6), a.contexto.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  return ruido;
}

// ---------- los sonidos de la tienda ----------

/** "Fuuush": viento que sube cuando sale el dragón. */
export function sonarVuelo() {
  const a = prepararAudio();
  if (!a) return;
  const t = a.contexto.currentTime;
  const fuente = a.contexto.createBufferSource();
  fuente.buffer = obtenerRuido(a);

  // el filtro deja pasar solo una franja de frecuencias, y esa franja sube: suena a "fuuush"
  const filtro = a.contexto.createBiquadFilter();
  filtro.type = "bandpass";
  filtro.Q.value = 0.9;
  filtro.frequency.setValueAtTime(300, t);
  filtro.frequency.exponentialRampToValueAtTime(1800, t + 0.45);

  const envolvente = a.contexto.createGain();
  envolvente.gain.setValueAtTime(0.0001, t);
  envolvente.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
  envolvente.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

  fuente.connect(filtro).connect(envolvente).connect(a.salida);
  fuente.start(t);
  fuente.stop(t + 0.6);
}

/** Dos campanitas (escala pentatónica, la de la música oriental): el producto llegó al pedido. */
export function sonarImpacto() {
  const a = prepararAudio();
  if (!a) return;
  const t = a.contexto.currentTime;
  campanita(a, 1318.5, t); // Mi
  campanita(a, 1760, t + 0.09); // La
}

/** "Tic" muy suave al tocar un producto mientras el dragón ya vuela. */
export function sonarToque() {
  const a = prepararAudio();
  if (!a) return;
  nota(a, 1200, a.contexto.currentTime, 0.05, 0.35, "triangle");
}

/** "Tic" de los botones del menú: más agudo en cada Fase (sin Fase, el más grave). */
export function sonarFase(nivelKi: number | null = null) {
  const a = prepararAudio();
  if (!a) return;
  // agudo a propósito: los graves cortos casi no salen por los parlantes de celular
  nota(a, 800 + (nivelKi ?? 0) * 150, a.contexto.currentTime, 0.06, 0.4, "triangle");
}

/** Acorde corto de "¡logrado!" cuando el pedido quedó confirmado. */
export function sonarConfirmado() {
  const a = prepararAudio();
  if (!a) return;
  const t = a.contexto.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((frecuencia, i) => {
    nota(a, frecuencia, t + i * 0.07, 0.5, 0.45, "triangle"); // Do, Mi, Sol, Do agudo
  });
}
