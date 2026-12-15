// Biome-Zuordnung: alle 42 Gebiete versorgt, deterministisch, regelneutral.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, biomeFor, biomeColors } from '../src/render/biomes.js';
import { TERRITORIES } from '../src/world/territories.js';

test('Jedes der 42 Gebiete hat ein gültiges Biome', () => {
  assert.equal(TERRITORIES.length, 42);
  for (const t of TERRITORIES) {
    const biome = biomeFor(t.id);
    assert.ok(BIOMES[biome], `unbekanntes Biome ${biome} bei ${t.id}`);
  }
});

test('Jedes definierte Biome wird mindestens einmal genutzt', () => {
  const used = new Set(TERRITORIES.map((t) => biomeFor(t.id)));
  for (const id of Object.keys(BIOMES)) {
    assert.ok(used.has(id), `Biome ${id} wird nie verwendet`);
  }
});

test('biomeColors liefert stabile Farben (deterministische Ansichtsdaten)', () => {
  const a = biomeColors('siberia');
  const b = biomeColors('siberia');
  assert.deepEqual(a, b);
  assert.equal(typeof a.ground, 'number');
  assert.notEqual(a.ground, biomeColors('egypt').ground, 'verschiedene Biome sollten sich unterscheiden');
});

test('Alle Kontinente haben einen Architektur-Stil (cities.js STYLES)', async () => {
  const { CONTINENT_IDS } = await import('../src/world/territories.js');
  const cities = await import('../src/render/cities.js');
  const clusters = CONTINENT_IDS.map((c) => cities.createCityCluster(c, 7));
  assert.equal(clusters.length, 6);
  assert.ok(clusters.every((g) => g.children.length > 0));
});
