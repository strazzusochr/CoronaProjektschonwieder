import { test } from 'node:test';
import assert from 'node:assert/strict';
import { continentBonusRows, buildHelpHtml, HELP_CONTROLS } from '../src/render/help.js';
import { CONTINENTS, TERRITORIES } from '../src/world/territories.js';

test('continentBonusRows: Boni und Gebietszahlen aus den Spieldaten', () => {
  const rows = continentBonusRows();
  assert.equal(rows.length, Object.keys(CONTINENTS).length);
  const total = rows.reduce((sum, r) => sum + r.territories, 0);
  assert.equal(total, 42);
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  for (const [id, c] of Object.entries(CONTINENTS)) {
    assert.equal(byId[id].bonus, c.bonus);
    assert.equal(byId[id].name, c.name);
    assert.ok(byId[id].territories > 0);
  }
  const countAsia = TERRITORIES.filter((t) => t.continent === 'asia').length;
  assert.equal(byId.asia.territories, countAsia);
});

test('buildHelpHtml: enthält alle Kontinente, Regelphasen und Tasten', () => {
  const html = buildHelpHtml();
  for (const c of Object.values(CONTINENTS)) {
    assert.ok(html.includes(c.name), `${c.name} fehlt`);
    assert.ok(html.includes(`+${c.bonus}`), `Bonus ${c.bonus} fehlt`);
  }
  for (const word of ['Aufbau', 'Verstärken', 'Angriff', 'Verlegen', 'Sieg']) {
    assert.ok(html.includes(word), `${word} fehlt`);
  }
  for (const [key] of HELP_CONTROLS) {
    assert.ok(html.includes(key), `Taste ${key} fehlt`);
  }
  assert.ok(html.includes('42 Gebiete'));
});
