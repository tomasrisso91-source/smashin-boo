// Efectos de sonido de la tienda. Los escucha el CLIENTE, así que son pocos y suaves:
// - "salida": un "fiuu" corto cuando el dragón sale del botón (hecho con código, sin archivo).
// - "agregado": un "pop" corto y limpio cuando el dragón llega a "Mi pedido".
// - "confirmado": cuerda de koto cuando el pedido quedó hecho.
// Nada más: los botones del menú no suenan (se tocan muchas veces y cansaría).
//
// Los archivos están en public/sonidos/ (de Pixabay: uso comercial gratis, sin atribución).
// De cada archivo suena solo un tramo (desde / duracion), con un final suave.
//
// Reglas para no molestar:
// - Solo suenan cuando el cliente toca algo (los navegadores igual no dejan antes).
// - En iPhone se piden en modo "ambiente": no cortan la música del cliente
//   y respetan el botón de silencio del teléfono.
// - Arrancan prendidos (decisión del dueño), pero el parlante del menú
//   (BotonSonido.tsx) los apaga y la elección queda guardada en el navegador.
//
// La preferencia funciona como el almacén del carrito: avisa a los componentes
// cuando cambia (ver useSyncExternalStore en BotonSonido.tsx).

const CLAVE_ALMACENAMIENTO = "smashingbuu:sonido:v1";
const VOLUMEN_GENERAL = 0.6; // de 0 a 1

// desde: segundo del archivo donde arranca (saltea el silencio del principio).
// duracion: segundos que suena. volumen: empareja los archivos entre sí.
// El pop es un golpe de apenas 0,05 s: a media potencia casi no se oía
// (sobre todo en el parlante del celular), por eso va entero.
const SONIDOS = {
  agregado: { archivo: "/sonidos/pop.mp3", desde: 0.12, duracion: 0.4, volumen: 1 },
  confirmado: { archivo: "/sonidos/koto.mp3", desde: 0, duracion: 1.0, volumen: 0.6 },
} as const;

type NombreSonido = keyof typeof SONIDOS;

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
const cargados = new Map<NombreSonido, Promise<AudioBuffer | null>>();

/** Prepara el audio la primera vez. Devuelve null si el sonido está apagado o no hay soporte. */
function prepararAudio(): Audio | null {
  if (!sonidoPrendido() || typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!audio) {
    // iPhone (Safari 17 o más nuevo): "ambient" = se mezcla con la música y respeta el silencio.
    const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesion) sesion.type = "ambient";

    const contexto = new AudioContext();
    const salida = contexto.createGain();
    salida.gain.value = VOLUMEN_GENERAL;
    salida.connect(contexto.destination);
    audio = { contexto, salida };
  }
  if (audio.contexto.state === "suspended") void audio.contexto.resume();
  return audio;
}

/** Descarga y prepara un sonido una sola vez (las siguientes veces usa el guardado). */
function cargar(a: Audio, nombre: NombreSonido): Promise<AudioBuffer | null> {
  let promesa = cargados.get(nombre);
  if (!promesa) {
    promesa = fetch(SONIDOS[nombre].archivo)
      .then((respuesta) => respuesta.arrayBuffer())
      .then((datos) => a.contexto.decodeAudioData(datos))
      .catch(() => null); // sin internet o archivo roto: simplemente no suena
    cargados.set(nombre, promesa);
  }
  return promesa;
}

/**
 * Deja los sonidos listos para que suenen sin demora.
 * BotonSonido lo llama en el primer toque del cliente en cualquier parte de la página
 * (así no se descargan para quien nunca toca nada).
 */
export function precargarSonidos() {
  const a = prepararAudio();
  if (!a) return;
  for (const nombre of Object.keys(SONIDOS) as NombreSonido[]) void cargar(a, nombre);
}

async function reproducir(nombre: NombreSonido) {
  const a = prepararAudio();
  if (!a) return;
  const buffer = await cargar(a, nombre);
  if (!buffer) return;

  const { desde, duracion, volumen } = SONIDOS[nombre];
  const t = a.contexto.currentTime;
  const fuente = a.contexto.createBufferSource();
  fuente.buffer = buffer;

  // final suave: el volumen baja hasta cero al final (así no se corta de golpe).
  // Dura 0,3 s, o la mitad del sonido si es más corto.
  const fundido = Math.min(0.3, duracion / 2);
  const envolvente = a.contexto.createGain();
  envolvente.gain.setValueAtTime(volumen, t);
  envolvente.gain.setValueAtTime(volumen, t + duracion - fundido);
  envolvente.gain.linearRampToValueAtTime(0, t + duracion);

  fuente.connect(envolvente).connect(a.salida);
  fuente.start(t, desde); // arranca en el segundo "desde" del archivo
  fuente.stop(t + duracion);
}

// ---------- "fiuu" de salida (hecho con código, sin archivo) ----------
// Ruido (como el "shhh" de una radio sin señal), 0,5 s. Se crea una sola vez.
let ruido: AudioBuffer | null = null;
function obtenerRuido(a: Audio): AudioBuffer {
  if (!ruido) {
    ruido = a.contexto.createBuffer(1, Math.floor(a.contexto.sampleRate * 0.5), a.contexto.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  return ruido;
}

/**
 * "Fiuu": el dragón sale del botón. Es aire que pasa rápido:
 * un soplido (ruido filtrado) que sube de grave a agudo y vuelve a bajar,
 * con un tono suave por debajo que le da cuerpo. Dura 0,35 s y es más bajo que el pop.
 */
export function sonarSalida() {
  const a = prepararAudio();
  if (!a) return;
  const t = a.contexto.currentTime;
  const duracion = 0.35;

  // soplido: el filtro deja pasar una franja que sube y baja ("fiu-uu")
  const soplido = a.contexto.createBufferSource();
  soplido.buffer = obtenerRuido(a);
  const filtro = a.contexto.createBiquadFilter();
  filtro.type = "bandpass";
  filtro.Q.value = 1.2;
  filtro.frequency.setValueAtTime(700, t);
  filtro.frequency.exponentialRampToValueAtTime(3200, t + duracion * 0.4);
  filtro.frequency.exponentialRampToValueAtTime(900, t + duracion);
  const volumenSoplido = a.contexto.createGain();
  volumenSoplido.gain.setValueAtTime(0.0001, t);
  volumenSoplido.gain.exponentialRampToValueAtTime(0.9, t + duracion * 0.35);
  volumenSoplido.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  soplido.connect(filtro).connect(volumenSoplido).connect(a.salida);
  soplido.start(t);
  soplido.stop(t + duracion);

  // tono suave que sube, como el silbido de algo que pasa volando
  const tono = a.contexto.createOscillator();
  tono.type = "sine";
  tono.frequency.setValueAtTime(420, t);
  tono.frequency.exponentialRampToValueAtTime(1100, t + duracion);
  const volumenTono = a.contexto.createGain();
  volumenTono.gain.setValueAtTime(0.0001, t);
  volumenTono.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
  volumenTono.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  tono.connect(volumenTono).connect(a.salida);
  tono.start(t);
  tono.stop(t + duracion);
}

/** Pop: el producto llegó a "Mi pedido". */
export function sonarAgregado() {
  void reproducir("agregado");
}

/** Cuerda de koto: el pedido quedó confirmado. */
export function sonarConfirmado() {
  void reproducir("confirmado");
}
