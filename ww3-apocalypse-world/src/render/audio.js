// Prozeduraler Sound (WebAudio, keine Asset-Dateien). Läuft nur nach Nutzer-Geste und
// degradiert stumm, wenn keine Audio-API verfügbar ist (z. B. in Tests/Headless).
let audioCtx = null;
let soundEnabled = true;

export function setSoundEnabled(value) {
  soundEnabled = !!value;
}

export function isSoundEnabled() {
  return soundEnabled;
}

function context() {
  if (!soundEnabled) return null;
  if (audioCtx) return audioCtx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try {
    audioCtx = new AC();
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(freq, duration, { type = 'sine', gain = 0.12, delay = 0, slideTo = null } = {}) {
  const a = context();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const env = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(env);
  env.connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export function playDice() {
  for (let i = 0; i < 3; i++) {
    tone(280 + Math.random() * 260, 0.06, { type: 'square', gain: 0.05, delay: i * 0.05 });
  }
}

export function playDefend() {
  tone(170, 0.16, { type: 'sawtooth', gain: 0.07 });
}

export function playConquest() {
  tone(392, 0.12, { gain: 0.1 });
  tone(523, 0.16, { gain: 0.1, delay: 0.1 });
  tone(659, 0.28, { gain: 0.1, delay: 0.2 });
}

export function playPhase() {
  tone(440, 0.07, { gain: 0.07 });
  tone(554, 0.09, { gain: 0.07, delay: 0.07 });
}

export function playVictory() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.26, { gain: 0.11, delay: i * 0.15 }));
}
