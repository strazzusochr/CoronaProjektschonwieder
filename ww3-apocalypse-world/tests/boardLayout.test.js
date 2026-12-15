import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardPosition, boardTerritories, boardConnections, BOARD_W, BOARD_H } from '../src/render/boardLayout.js';
import { TERRITORIES, CONNECTIONS, territoryById } from '../src/world/territories.js';

test('boardLayout: 42 eindeutige Positionen innerhalb der Platte', () => {
  const positions = boardTerritories();
  assert.equal(positions.length, 42);
  const keys = new Set(positions.map((p) => `${p.x.toFixed(2)}|${p.z.toFixed(2)}`));
  assert.equal(keys.size, 42, 'keine zwei Gebiete auf derselben Position');
  for (const p of positions) {
    assert.ok(p.x >= -BOARD_W / 2 && p.x <= BOARD_W / 2, 'x innerhalb der Platte');
    assert.ok(p.z >= -BOARD_H / 2 && p.z <= BOARD_H / 2, 'z innerhalb der Platte');
  }
  const alaska = positions.find((p) => p.id === 'alaska');
  const eastern = positions.find((p) => p.id === 'easternUS');
  assert.ok(alaska.x < eastern.x, 'Westen liegt links (kleineres x)');
  assert.ok(eastern.z > alaska.z, 'Süden liegt weiter hinten (größeres z)');
});

test('boardLayout: Verbindungen referenzieren gültige Gebiete', () => {
  for (const { a, b, kind } of boardConnections()) {
    assert.ok(territoryById(a), `${a} existiert`);
    assert.ok(territoryById(b), `${b} existiert`);
    assert.ok(kind === undefined || kind === 'sea');
  }
  const count = boardPosition(TERRITORIES[0]);
  assert.equal(typeof count.x, 'number');
  assert.equal(typeof count.z, 'number');
});
