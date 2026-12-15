import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeContinentStatus, formatContinentStatus } from '../src/render/continentStatus.js';
import { TERRITORIES } from '../src/world/territories.js';
import { createGame } from '../src/rules/game.js';
import { aiTakeTurn } from '../src/rules/ai.js';

test('computeContinentStatus: vollständiger, geteilter und neutraler Kontinent', () => {
  const southAmerica = TERRITORIES.filter((t) => t.continent === 'southAmerica').map((t) => t.id);
  const africa = TERRITORIES.filter((t) => t.continent === 'africa').map((t) => t.id);
  const owners = Object.fromEntries(TERRITORIES.map((t) => [t.id, null]));
  for (const id of southAmerica) owners[id] = 'blue';
  owners[africa[0]] = 'red';
  owners[africa[1]] = 'red';
  owners[africa[2]] = 'blue';

  const status = Object.fromEntries(
    computeContinentStatus(owners).map((e) => [e.id, e]),
  );

  const sa = status.southAmerica;
  assert.equal(sa.owner, 'blue');
  assert.equal(sa.owned, sa.total);
  assert.equal(sa.bonus, 2);

  const af = status.africa;
  assert.equal(af.owner, null, 'geteilter Kontinent hat keinen Halter');
  assert.equal(af.owned, 3);
  assert.equal(af.counts.red, 2);
  assert.equal(af.counts.blue, 1);

  const na = status.northAmerica;
  assert.equal(na.owner, null);
  assert.equal(na.owned, 0);
  assert.equal(na.total, 9);
});

test('computeContinentStatus: konsistent mit echter KI-Partie', () => {
  const game = createGame({ seed: 'continent-status', playerIds: ['red', 'blue'] });
  for (let i = 0; i < 60; i += 1) {
    if (game.winner) break;
    aiTakeTurn(game);
  }
  const status = computeContinentStatus(game.owners);
  let totalOwned = 0;
  for (const entry of status) {
    const actual = TERRITORIES.filter((t) => t.continent === entry.id)
      .filter((t) => game.owners[t.id])
      .length;
    assert.equal(entry.owned, actual, `Besitzzahl für ${entry.id}`);
    totalOwned += entry.owned;
    if (entry.owner) {
      assert.equal(entry.owned, entry.total);
      for (const id of TERRITORIES.filter((t) => t.continent === entry.id).map((t) => t.id)) {
        assert.equal(game.owners[id], entry.owner);
      }
    }
  }
  assert.equal(totalOwned, 42);

  const text = formatContinentStatus(status[0]);
  assert.match(text, /\+\d/);
  assert.ok(text.includes('—'));
});
