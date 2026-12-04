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

// ---------- piezas para armar los sonidos ----------
// Todos los sonidos se arman combinando dos piezas:
// - barrido(): un tono que cambia de agudo a grave (o al revés), como un "piuuu".
// - rafagaDeRuido(): ruido filtrado ("shhh"), para disparos, explosiones y estallidos.

interface Barrido {
  forma: OscillatorType; // "sine" = suave, "triangle" = algo más brillante, "square"/"sawtooth" = zumbón
  desde: number; // frecuencia inicial (Hz)
  hasta: number; // frecuencia final (Hz)
  inicio: number; // segundos desde ahora
  duracion: number;
  volumen: number;
  vibrato?: number; // si se pasa, el tono "tiembla" (el zumbido del ki)
  filtroHasta?: number; // si se pasa, el sonido se va "abriendo" (de opaco a brillante)
}

function barrido(a: Audio, b: Barrido) {
  const t = a.contexto.currentTime + b.inicio;
  const oscilador = a.contexto.createOscillator();
  oscilador.type = b.forma;
  oscilador.frequency.setValueAtTime(b.desde, t);
  oscilador.frequency.exponentialRampToValueAtTime(b.hasta, t + b.duracion);

  // vibrato: un segundo oscilador, lento, que mueve la frecuencia del primero
  if (b.vibrato) {
    const lfo = a.contexto.createOscillator();
    const profundidad = a.contexto.createGain();
    lfo.frequency.value = b.vibrato;
    profundidad.gain.value = b.desde * 0.12;
    lfo.connect(profundidad).connect(oscilador.frequency);
    lfo.start(t);
    lfo.stop(t + b.duracion + 0.05);
  }

  const envolvente = a.contexto.createGain();
  envolvente.gain.setValueAtTime(0.0001, t);
  envolvente.gain.exponentialRampToValueAtTime(b.volumen, t + Math.min(0.02, b.duracion / 3));
  envolvente.gain.exponentialRampToValueAtTime(0.0001, t + b.duracion);

  let ultimo: AudioNode = oscilador;
  if (b.filtroHasta) {
    const filtro = a.contexto.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(400, t);
    filtro.frequency.exponentialRampToValueAtTime(b.filtroHasta, t + b.duracion);
    ultimo = ultimo.connect(filtro);
  }
  ultimo.connect(envolvente).connect(a.salida);
  oscilador.start(t);
  oscilador.stop(t + b.duracion + 0.05);
}

// Ruido (como el "shhh" de una radio sin señal). Se crea una sola vez.
let ruido: AudioBuffer | null = null;
function obtenerRuido(a: Audio): AudioBuffer {
  if (!ruido) {
    ruido = a.contexto.createBuffer(1, Math.floor(a.contexto.sampleRate * 1.5), a.contexto.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  return ruido;
}

interface Rafaga {
  filtro: BiquadFilterType; // "lowpass" = grave (explosión), "highpass" = agudo (chasquido), "bandpass" = franja
  desde: number; // frecuencia del filtro al empezar
  hasta: number; // y al terminar
  inicio: number;
  duracion: number;
  volumen: number;
}

function rafagaDeRuido(a: Audio, r: Rafaga) {
  const t = a.contexto.currentTime + r.inicio;
  const fuente = a.contexto.createBufferSource();
  fuente.buffer = obtenerRuido(a);
  const filtro = a.contexto.createBiquadFilter();
  filtro.type = r.filtro;
  filtro.Q.value = 0.8;
  filtro.frequency.setValueAtTime(r.desde, t);
  filtro.frequency.exponentialRampToValueAtTime(r.hasta, t + r.duracion);
  const envolvente = a.contexto.createGain();
  envolvente.gain.setValueAtTime(0.0001, t);
  envolvente.gain.exponentialRampToValueAtTime(r.volumen, t + 0.01);
  envolvente.gain.exponentialRampToValueAtTime(0.0001, t + r.duracion);
  fuente.connect(filtro).connect(envolvente).connect(a.salida);
  fuente.start(t);
  fuente.stop(t + r.duracion + 0.05);
}

// ---------- los sonidos de la tienda (estilo animé de peleas, todos propios) ----------

/** Sale el dragón: carga de ki (zumbido que sube) y disparo de energía. */
export function sonarVuelo() {
  const a = prepararAudio();
  if (!a) return;
  // carga: zumbido que tiembla y sube
  barrido(a, { forma: "sawtooth", desde: 110, hasta: 520, inicio: 0, duracion: 0.28, volumen: 0.32, vibrato: 32, filtroHasta: 2600 });
  // disparo: descarga de energía ("fshhh") con un "piuuu" que baja
  rafagaDeRuido(a, { filtro: "bandpass", desde: 3200, hasta: 500, inicio: 0.24, duracion: 0.5, volumen: 0.75 });
  barrido(a, { forma: "triangle", desde: 1400, hasta: 260, inicio: 0.24, duracion: 0.4, volumen: 0.25 });
}

/** Llega a "Mi pedido": golpe grave y explosión de energía. */
export function sonarImpacto() {
  const a = prepararAudio();
  if (!a) return;
  barrido(a, { forma: "sine", desde: 170, hasta: 42, inicio: 0, duracion: 0.2, volumen: 0.95 }); // golpe
  rafagaDeRuido(a, { filtro: "highpass", desde: 2500, hasta: 1500, inicio: 0, duracion: 0.06, volumen: 0.5 }); // chasquido
  rafagaDeRuido(a, { filtro: "lowpass", desde: 1400, hasta: 150, inicio: 0.02, duracion: 0.5, volumen: 0.65 }); // explosión
}

/** Tocar un producto con el dragón en vuelo: "fiuu" de teletransportación. */
export function sonarToque() {
  const a = prepararAudio();
  if (!a) return;
  barrido(a, { forma: "triangle", desde: 500, hasta: 2400, inicio: 0, duracion: 0.08, volumen: 0.3 });
  rafagaDeRuido(a, { filtro: "highpass", desde: 3000, hasta: 6000, inicio: 0, duracion: 0.08, volumen: 0.2 });
}

/** Botones del menú: pitidos de rastreador midiendo el poder (Fase 1 = 1 pitido … Fase 3 = 3). */
export function sonarFase(nivelKi: number | null = null) {
  const a = prepararAudio();
  if (!a) return;
  const pitidos = nivelKi ?? 1;
  const frecuencia = nivelKi ? 1900 : 1400; // sin Fase (Menú, Papas, Bebidas): un pitido más grave
  for (let i = 0; i < pitidos; i++) {
    barrido(a, { forma: "square", desde: frecuencia, hasta: frecuencia, inicio: i * 0.075, duracion: 0.04, volumen: 0.38 });
  }
}

/** Pedido confirmado: transformación (zumbido de poder que crece) y destello final. */
export function sonarConfirmado() {
  const a = prepararAudio();
  if (!a) return;
  barrido(a, { forma: "sawtooth", desde: 80, hasta: 340, inicio: 0, duracion: 0.75, volumen: 0.3, vibrato: 14, filtroHasta: 1800 });
  rafagaDeRuido(a, { filtro: "bandpass", desde: 400, hasta: 2400, inicio: 0, duracion: 0.75, volumen: 0.25 }); // aura
  // destello: estallido brillante y acorde
  rafagaDeRuido(a, { filtro: "highpass", desde: 2000, hasta: 5000, inicio: 0.7, duracion: 0.35, volumen: 0.4 });
  for (const frecuencia of [659.25, 987.77, 1318.5]) {
    barrido(a, { forma: "triangle", desde: frecuencia, hasta: frecuencia, inicio: 0.7, duracion: 0.6, volumen: 0.22 });
  }
}
