// Zentrale Schaltstelle für Bewegungs-Effekte (Masterplan 3.1, Abschnitt 3:
// Animationen sind überspringbar). Regeln und Zustand sind davon unberührt.
let enabled = true;

export function setAnimationsEnabled(value) {
  enabled = !!value;
}

export function animationsEnabled() {
  return enabled;
}

export function defaultAnimationsPreference() {
  try {
    return !globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return true;
  }
}
