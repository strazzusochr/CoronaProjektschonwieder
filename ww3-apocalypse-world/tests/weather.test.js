// Wetter: Biom-Zuordnung vollständig, Partikel bleiben im Feld, Moduswechsel sicher
// (läuft headless mit three.js-Mathematik, ohne Renderer).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WEATHER_MODES, weatherModeFor, createWeather } from '../src/render/weather.js';
import { BIOMES } from '../src/render/biomes.js';

test('Jedes Biome hat einen gültigen Wettermodus', () => {
  for (const biomeId of Object.keys(BIOMES)) {
    const mode = weatherModeFor(biomeId);
    assert.ok(WEATHER_MODES.includes(mode), `ungültiger Modus ${mode} für ${biomeId}`);
  }
});

test('Biome-Mapping: Wüste => Staub, Eis => Schnee, Dschungel => Regen', () => {
  assert.equal(weatherModeFor('wueste'), 'dust');
  assert.equal(weatherModeFor('eis'), 'snow');
  assert.equal(weatherModeFor('dschungel'), 'rain');
});

test('Partikel bleiben beim Fallen im Feld (Simulation über viele Frames)', () => {
  const weather = createWeather({ count: 120, spread: 10, height: 8 });
  weather.setMode('snow');
  assert.equal(weather.mode, 'snow');
  assert.equal(weather.points.visible, true);
  for (let i = 0; i < 600; i++) {
    weather.update(0.016);
  }
  const pos = weather.points.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    assert.ok(y >= 0 && y <= 8, `Partikel außerhalb: ${y}`);
  }
});

test('Moduswechsel und unbekannte Modi sind sicher', () => {
  const weather = createWeather({ count: 30 });
  weather.setMode('rain');
  weather.setMode('dust');
  weather.setMode('none');
  assert.equal(weather.mode, 'none');
  assert.equal(weather.points.visible, false);
  weather.setMode('hurrikan');
  assert.equal(weather.mode, 'none');
  assert.doesNotThrow(() => weather.update(0.016));
});
