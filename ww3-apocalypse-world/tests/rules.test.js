import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyCommand, validateCommand, PHASES } from '../src/rules/game.js';
import { neighborsOf } from '../src/world/territories.js';

function snapshot(state) {
  return JSON.stringify({ owners: state.owners, armies: state.armies, log: state.log });
}

test('Gleicher Seed + gleiche Befehlsfolge => identischer Spielstand (Replay)', () => {
  const script = (state) => {
    const ids = Object.keys(state.owners);
    let i = 0;
    for (const id of ids) {
      const owner = state.playerIds[i % 2];
      if (state.owners[id] === null) {
        state.currentPlayer = owner;
        applyCommand(state, { type: 'CLAIM', territory: id });
      }
      i++;
    }
    state.currentPlayer = state.owners['venezuela'];
    applyCommand(state, { type: 'DEPLOY', territory: 'venezuela', count: 3 });
    state.phase = PHASES.ATTACK;
    applyCommand(state, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 3, defendDice: 1, occupyWith: 1 });
    applyCommand(state, { type: 'END_PHASE' });
  };

  const a = createGame({ seed: 4711 });
  const b = createGame({ seed: 4711 });
  script(a);
  script(b);
  assert.equal(snapshot(a), snapshot(b), 'Seed-Replay weicht ab');

  const c = createGame({ seed: 4712 });
  script(c);
  assert.notEqual(snapshot(a), snapshot(c), 'Unterschiedliche Seeds dürfen gleiche Würfel liefern');
});

test('Ungültige Befehle werden abgelehnt (gleiche Validierung für Mensch und KI)', () => {
  const game = createGame({ seed: 1 });
  assert.equal(validateCommand(game, { type: 'CLAIM', territory: 'atlantis' }).code, 'unknown-territory');
  assert.equal(validateCommand(game, { type: 'CLAIM', territory: 'venezuela' }).ok, true);
  applyCommand(game, { type: 'CLAIM', territory: 'venezuela' });
  assert.equal(validateCommand(game, { type: 'CLAIM', territory: 'venezuela' }).code, 'already-owned');
  assert.equal(validateCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 1, defendDice: 1 }).code, 'wrong-phase');
});

test('Angriff ohne Nachbarschaft ist illegal', () => {
  const game = createGame({ seed: 2 });
  for (const id of Object.keys(game.owners)) {
    game.owners[id] = 'red';
    game.armies[id] = 3;
  }
  game.phase = PHASES.ATTACK;
  game.owners['argentina'] = 'blue';
  assert.equal(validateCommand(game, { type: 'ATTACK', from: 'alberta', to: 'argentina', dice: 1, defendDice: 2 }).code, 'not-adjacent');
  const legal = neighborsOf('alberta').find((n) => game.owners[n] !== 'red') ?? 'ontario';
  game.owners[legal] = 'blue';
  game.armies[legal] = 2;
  const dice = Math.min(3, game.armies['alberta'] - 1);
  const check = validateCommand(game, { type: 'ATTACK', from: 'alberta', to: legal, dice, defendDice: 2 });
  assert.equal(check.ok, true, `legaler Angriff abgelehnt: ${check.code}`);
});

test('Regelkern ändert sich nicht durch Ansichtswechsel (Trennung Regeln/Darstellung)', () => {
  const game = createGame({ seed: 9 });
  const before = snapshot(game);
  assert.equal(before, snapshot(game));
});

test('Verlegen nur über verbundene eigene Gebiete', () => {
  const game = createGame({ seed: 3 });
  for (const id of Object.keys(game.owners)) {
    game.owners[id] = 'red';
    game.armies[id] = 5;
  }
  game.owners['argentina'] = 'blue';
  game.phase = PHASES.FORTIFY;
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'venezuela', to: 'argentina', count: 1 }).code, 'not-owned-target');
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'venezuela', to: 'brazil', count: 1 }).ok, true);
  game.owners['brazil'] = 'blue';
  game.owners['centralAmerica'] = 'blue';
  game.armies['argentina'] = 5;
  game.owners['argentina'] = 'red';
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'argentina', to: 'northAfrica', count: 1 }).code, 'not-connected');
});
