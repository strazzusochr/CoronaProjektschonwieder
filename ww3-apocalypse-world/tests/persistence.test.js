// T13 Save/Load-Roundtrip, T14 Ansichts-Unschuldigkeit (Views ändern den Regelzustand nicht).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyCommand, validateCommand, PHASES, computeReinforcements } from '../src/rules/game.js';
import { serialize, deserialize } from '../src/rules/persistence.js';
import { TERRITORIES, neighborsOf } from '../src/world/territories.js';
import { aiTakeTurn } from '../src/rules/ai.js';

test('T13 Save/Load: Serialisierung + Rekonstruktion = identischer Zustand', () => {
  const game = createGame({ seed: 1234, playerIds: ['red', 'blue'] });
  let turns = 0;
  while (game.phase !== PHASES.REINFORCE && turns < 200) {
    aiTakeTurn(game);
    turns += 1;
  }
  const json = serialize(game);
  const parsed = JSON.parse(json);
  assert.equal(parsed.version, 1);
  assert.equal(parsed.seed, 1234);
  const restored = deserialize(json);
  assert.deepEqual(restored.owners, game.owners);
  assert.deepEqual(restored.armies, game.armies);
  assert.deepEqual(restored.unplaced, game.unplaced);
  assert.equal(restored.phase, game.phase);
  assert.equal(restored.commands.length, game.commands.length);
});

test('T13b Save/Load: Rekonstruktion lässt sich weiterspielen (deterministisch)', () => {
  const game = createGame({ seed: 99, playerIds: ['red', 'blue'] });
  aiTakeTurn(game);
  const restored = deserialize(serialize(game));
  const before = JSON.stringify(restored.armies);
  aiTakeTurn(restored);
  aiTakeTurn(restored);
  const reference = createGame({ seed: 99, playerIds: ['red', 'blue'] });
  aiTakeTurn(reference);
  aiTakeTurn(reference);
  aiTakeTurn(reference);
  assert.notEqual(before, JSON.stringify(restored.armies));
  assert.deepEqual(restored.armies, reference.armies);
});

test('T14 Ansichten: Rechen-Views sind rein und ändern den Regelzustand nicht', () => {
  const game = createGame({ seed: 21, playerIds: ['red', 'blue'] });
  aiTakeTurn(game);
  const snap = JSON.stringify({ owners: game.owners, armies: game.armies, log: game.log, commands: game.commands });
  const a = computeReinforcements(game, 'red');
  const b = computeReinforcements(game, 'red');
  assert.deepEqual(a, b, 'computeReinforcements nicht deterministisch');
  assert.equal(JSON.stringify({ owners: game.owners, armies: game.armies, log: game.log, commands: game.commands }), snap,
    'Eine Ansichtsberechnung hat den Regelzustand verändert');
});

test('T14b Ansichten: abgelehnte Befehle (UI-Fehlklicks) ändern nichts', () => {
  const game = createGame({ seed: 22, playerIds: ['red', 'blue'] });
  aiTakeTurn(game);
  const snap = JSON.stringify({ owners: game.owners, armies: game.armies, log: game.log, commands: game.commands });
  const ownedId = TERRITORIES.find((t) => game.owners[t.id] !== null).id;
  const unownedId = TERRITORIES.find((t) => game.owners[t.id] === null)?.id ?? ownedId;
  const tries = [
    { type: 'CLAIM', territory: ownedId },
    { type: 'DEPLOY', territory: unownedId, count: 1 },
    { type: 'ATTACK', from: ownedId, to: TERRITORIES.find((t) => t.id !== ownedId && !neighborsOf(ownedId).includes(t.id)).id, dice: 1, defendDice: 1 },
    { type: 'FORTIFY', from: ownedId, to: TERRITORIES.find((t) => t.id !== ownedId).id, count: 1 },
    { type: 'TRADE_SET', cardIndexes: [90, 91, 92] },
  ];
  for (const cmd of tries) {
    const check = validateCommand(game, cmd);
    assert.equal(check.ok, false, `Befehl ${cmd.type} sollte abgelehnt werden`);
  }
  assert.equal(JSON.stringify({ owners: game.owners, armies: game.armies, log: game.log, commands: game.commands }), snap);
});
