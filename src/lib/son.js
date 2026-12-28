// Deux notes courtes, et une vibration sur téléphone. Le navigateur peut les bloquer tant que la page n'a pas été touchée.
let audio;
export function sonner() {
  try {
    audio ??= new AudioContext();
    [0, 0.16].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = i ? 990 : 740; g.gain.setValueAtTime(0.18, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d + 0.35); o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.4); });
    navigator.vibrate?.([90, 60, 90]);
  } catch { /* son bloqué */ }
}
