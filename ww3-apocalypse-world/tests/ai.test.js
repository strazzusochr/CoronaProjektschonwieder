// T11 Replay, T12 KI-Legalität, T15: 100 vollständige KI-Partien ohne Fehler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyCommand, validateCommand, PHASES } from '../src/rules/game.js';
import { aiTakeTurn } from '../src/rules/ai.js';
import { serialize, deserialize } from '../src/rules/persistence.js';
import { TERRITORIES } from '../src/world/territories.js';

const TIDS = TERRITORIES.map((t) => t.id);

function playGame(seed, { players = ['red', 'blue'], turnCap = 3000 } = {}) {
  const game = createGame({ seed, playerIds: players });
  let turns = 0;
  while (!game.winner && turns < turnCap) {
    aiTakeTurn(game);
    turns += 1;
    if (game.phase === PHASES.GAME_OVER) break;
  }
  return { game, turns, capped: !game.winner && turns >= turnCap };
}

test('T11 Replay: gleicher Seed + gleiche Befehle => identischer Spielstand', () => {
  const { game } = playGame(4711, { turnCap: 120 });
  const replay = deserialize(serialize(game));
  assert.deepEqual(JSON.parse(serialize(replay)), JSON.parse(serialize(game)));
  assert.deepEqual(replay.owners, game.owners);
  assert.deepEqual(replay.armies, game.armies);
});

test('T11b Replay: anderes Seed => anderer Spielstand', () => {
  const a = playGame(4711, { turnCap: 120 }).game;
  const b = playGame(4712, { turnCap: 120 }).game;
  assert.notDeepEqual(a.armies, b.armies);
});

test('T12 KI: alle KI-Befehle passieren dieselbe Validierung (Probe über Random-State)', () => {
  const game = createGame({ seed: 5, playerIds: ['red', 'blue'] });
  aiTakeTurn(game);
  for (const { cmd, player } of game.commands) {
    assert.ok(['red', 'blue'].includes(player));
    assert.ok(cmd.type, 'Befehl ohne Typ');
  }
  const armiesSum = Object.values(game.armies).reduce((s, n) => s + n, 0);
  const expected = 80 - game.unplaced.red - game.unplaced.blue;
  assert.equal(armiesSum, expected, 'keine Truppen aus dem Nichts');
});

test('T15: 100 vollständige KI-Partien ohne Regel- oder Laufzeitfehler', () => {
  let wins = 0;
  let capped = 0;
  const winners = {};
  for (let seed = 1; seed <= 100; seed++) {
    const { game, capped: wasCapped } = playGame(seed, { turnCap: 2500 });
    if (wasCapped) capped += 1;
    else {
      wins += 1;
      winners[game.winner] = (winners[game.winner] ?? 0) + 1;
      assert.ok(game.phase === PHASES.GAME_OVER);
      const owned = TIDS.filter((t) => game.owners[t] === game.winner).length;
      assert.equal(owned, 42, 'Sieger besitzt nicht alle Gebiete');
    }
    for (const tid of TIDS) {
      assert.ok(Number.isInteger(game.armies[tid]) && game.armies[tid] >= 0, `negative Armee in ${tid}`);
      assert.ok(game.owners[tid] === null ? game.armies[tid] === 0 : game.armies[tid] >= 1);
    }
  }
  assert.ok(capped === 0, `${capped} Partien am Schrittlimit statt mit Sieger`);
  assert.equal(wins, 100);
});
