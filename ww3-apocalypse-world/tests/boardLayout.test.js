import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  boardPosition, boardTerritories, boardConnections, buildingsFor, tileRadius,
  BOARD_W, BOARD_H,
} from '../src/render/boardLayout.js';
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

test('buildingsFor: deterministisch, begrenzt, ohne Überlappung', () => {
  for (const t of TERRITORIES) {
    const r = tileRadius(t);
    assert.ok(r >= 2, `Plattenradius für ${t.id} ausreichend`);
    const a = buildingsFor(t, 12);
    const b = buildingsFor(t, 12);
    assert.deepEqual(a, b, `Platzierung für ${t.id} deterministisch`);
    assert.equal(a.length, 12);
    for (const p of a) {
      assert.ok(Math.hypot(p.dx, p.dz) <= r * 0.85, `Haus von ${t.id} auf der Platte`);
      assert.ok(p.w >= 0.35 && p.w <= 0.6);
      assert.ok(p.h >= 0.7 && p.h <= 2.7);
    }
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) {
        const d = Math.hypot(a[i].dx - a[j].dx, a[i].dz - a[j].dz);
        assert.ok(d > 0.55, `Häuser ${i}/${j} von ${t.id} überlappen nicht (d=${d.toFixed(2)})`);
      }
    }
  }
  assert.equal(buildingsFor(TERRITORIES[0], 0).length, 0);
  assert.equal(buildingsFor(TERRITORIES[0], 3).length, 3);
  assert.equal(buildingsFor(TERRITORIES[0], 99).length, 12, 'auf 12 Häuser gedeckelt');
});
