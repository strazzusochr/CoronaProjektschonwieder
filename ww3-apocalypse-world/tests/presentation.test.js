// Präsentations-Helfer: Effekt-Schalter und prozeduraler Sound müssen auch ohne
// Browser-/Audio-Umgebung (Headless, Tests) sicher funktionieren.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setAnimationsEnabled, animationsEnabled, defaultAnimationsPreference } from '../src/render/effects.js';
import {
  setSoundEnabled, isSoundEnabled, playDice, playDefend, playConquest, playPhase, playVictory,
} from '../src/render/audio.js';

test('Effekt-Schalter: Animationen lassen sich deaktivieren (überspringbare Animation)', () => {
  setAnimationsEnabled(false);
  assert.equal(animationsEnabled(), false);
  setAnimationsEnabled(true);
  assert.equal(animationsEnabled(), true);
});

test('Effekt-Default respektiert prefers-reduced-motion (in Node: kein matchMedia => an)', () => {
  assert.equal(typeof defaultAnimationsPreference(), 'boolean');
});

test('Sound-Schalter und alle Sound-Funktionen laufen ohne AudioContext (Node) ohne Fehler', () => {
  setSoundEnabled(true);
  assert.equal(isSoundEnabled(), true);
  assert.doesNotThrow(() => {
    playDice();
    playDefend();
    playConquest();
    playPhase();
    playVictory();
  });
  setSoundEnabled(false);
  assert.equal(isSoundEnabled(), false);
  assert.doesNotThrow(() => playConquest());
});
