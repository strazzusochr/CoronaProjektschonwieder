import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRITORIES, CONNECTIONS, CONTINENTS, CONTINENT_IDS, neighborsOf, isSeaRoute, territoryById } from '../src/world/territories.js';

test('Welt enthält genau 42 Gebiete', () => {
  assert.equal(TERRITORIES.length, 42);
  assert.equal(new Set(TERRITORIES.map((t) => t.id)).size, 42);
});

test('Alle Gebiete gehören zu einem der 6 Kontinente', () => {
  assert.equal(CONTINENT_IDS.length, 6);
  for (const t of TERRITORIES) {
    assert.ok(CONTINENTS[t.continent], `unbekannter Kontinent bei ${t.id}`);
  }
});

test('Es gibt genau 83 eindeutige Verbindungen', () => {
  const unique = new Set(CONNECTIONS.map(([a, b]) => [a, b].sort().join('|')));
  assert.equal(unique.size, CONNECTIONS.length, 'Doppelte Verbindungen in der Liste');
  assert.equal(CONNECTIONS.length, 83);
});

test('Alle Verbindungen verweisen auf existierende Gebiete', () => {
  for (const [a, b] of CONNECTIONS) {
    assert.ok(territoryById(a), `unbekanntes Gebiet ${a}`);
    assert.ok(territoryById(b), `unbekanntes Gebiet ${b}`);
    assert.notEqual(a, b, 'Selbstverbindung');
  }
});

test('Nachbarschaft ist reziprok (jede Verbindung in beide Richtungen lesbar)', () => {
  for (const [a, b] of CONNECTIONS) {
    assert.ok(neighborsOf(a).includes(b), `${a} -> ${b} fehlt`);
    assert.ok(neighborsOf(b).includes(a), `${b} -> ${a} fehlt`);
  }
});

test('Kein Gebiet ist isoliert', () => {
  for (const t of TERRITORIES) {
    assert.ok(neighborsOf(t.id).length >= 1, `${t.id} hat keine Nachbarn`);
  }
});

test('Seeverbindungen sind als solche markiert und bekannt', () => {
  const sea = CONNECTIONS.filter(([, , kind]) => kind === 'sea');
  assert.ok(sea.length >= 5, 'erwartet mindestens 5 Seeverbindungen');
  for (const [a, b] of sea) {
    assert.ok(isSeaRoute(a, b), `Seeroute ${a}-${b} nicht auffindbar`);
  }
  assert.ok(!isSeaRoute('alberta', 'ontario'), 'Landverbindung fälschlich als See markiert');
});

test('Kontinental-Boni entsprechen der Blueprint-Vorgabe (5/2/5/3/7/2)', () => {
  assert.deepEqual(
    CONTINENT_IDS.map((id) => CONTINENTS[id].bonus).sort((a, b) => a - b),
    [2, 2, 3, 5, 5, 7],
  );
});

test('Jedes Gebiet hat geografische Ankerkoordinaten', () => {
  for (const t of TERRITORIES) {
    assert.equal(typeof t.lat, 'number');
    assert.equal(typeof t.lon, 'number');
    assert.ok(Math.abs(t.lat) <= 90 && Math.abs(t.lon) <= 180, `Koordinate außerhalb: ${t.id}`);
    assert.ok(t.r > 0, `Anzeigeradius fehlt: ${t.id}`);
  }
});
