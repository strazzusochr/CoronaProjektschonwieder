// Speichern/Laden/Replay: Der Spielstand wird als Seed + Befehlsprotokoll serialisiert
// und durch Wiederholung derselben Befehle rekonstruiert (deterministisch, Masterplan
// 3.1: Seed und Befehlsfolge müssen Replays ermöglichen).
import { createGame, applyCommand } from './game.js';

const SAVE_VERSION = 1;

export function serialize(state) {
  return JSON.stringify({
    version: SAVE_VERSION,
    seed: state.seed,
    playerIds: state.playerIds,
    commands: state.commands,
  });
}

export function deserialize(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (data.version !== SAVE_VERSION) throw new Error(`unbekannte Save-Version: ${data.version}`);
  const state = createGame({ seed: data.seed, playerIds: data.playerIds });
  for (const entry of data.commands) {
    applyCommand(state, entry.cmd);
  }
  return state;
}

export function saveToStorage(state, key = 'ww3-apocalypse-save') {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(key, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadFromStorage(key = 'ww3-apocalypse-save') {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? deserialize(raw) : null;
  } catch {
    return null;
  }
}
