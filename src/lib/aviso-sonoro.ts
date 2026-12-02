// "Ding" de pedido nuevo, generado con el navegador (no necesita archivos de audio).
// Los navegadores no dejan reproducir sonido hasta que la persona toca la pantalla:
// por eso el panel tiene el botón "Activar sonido", que llama a activarSonido().

let contexto: AudioContext | null = null;

export function activarSonido() {
  contexto ??= new AudioContext();
  void contexto.resume();
}

export function sonidoActivado(): boolean {
  return contexto !== null;
}

/** Tres pitidos cortos, el último más agudo. */
export function sonarAviso() {
  if (!contexto) return;
  const inicio = contexto.currentTime;
  const notas = [880, 880, 1320];

  notas.forEach((frecuencia, i) => {
    if (!contexto) return;
    const t = inicio + i * 0.18;
    const oscilador = contexto.createOscillator();
    const volumen = contexto.createGain();
    oscilador.type = "square";
    oscilador.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, t);
    volumen.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    oscilador.connect(volumen).connect(contexto.destination);
    oscilador.start(t);
    oscilador.stop(t + 0.16);
  });
}
