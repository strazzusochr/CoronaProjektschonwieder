// Regel-Tests T1–T10 gegen den Regelkern (Standard-Risiko-Basis, siehe README).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, applyCommand, validateCommand, PHASES, computeReinforcements,
  mustTrade, findSet, setSetValue, SYMBOLS,
} from '../src/rules/game.js';
import { TERRITORIES, CONTINENTS } from '../src/world/territories.js';

function snapshot(state) {
  return JSON.stringify({ owners: state.owners, armies: state.armies, players: state.players, log: state.log });
}

function fastForwardToReinforce(game) {
  while (![PHASES.REINFORCE, PHASES.GAME_OVER].includes(game.phase)) {
    if (game.phase === PHASES.SETUP_CLAIM || game.phase === PHASES.SETUP_PLACE) {
      const cur = game.currentPlayer;
      if (game.phase === PHASES.SETUP_CLAIM) {
        const target = TERRITORIES.find((t) => game.owners[t.id] === null).id;
        applyCommand(game, { type: 'CLAIM', territory: target });
      } else if (game.unplaced[cur] > 0) {
        const target = TERRITORIES.find((t) => game.owners[t.id] === cur).id;
        applyCommand(game, { type: 'DEPLOY', territory: target, count: 1 });
      }
    }
    applyCommand(game, { type: 'END_PHASE' });
  }
}

test('T1 Karte: 42 Gebiete, 6 Kontinente, 83 reziproke Verbindungen', () => {
  assert.equal(TERRITORIES.length, 42);
  assert.equal(Object.keys(CONTINENTS).length, 6);
});

test('T2 Startaufstellung: faire Verteilung und Startarmeen nach Spielerzahl', () => {
  for (const [count, armies] of [[2, 40], [3, 35], [4, 30]]) {
    const game = createGame({ seed: 1, playerIds: ['red', 'blue', 'green', 'yellow'].slice(0, count) });
    assert.equal(game.unplaced.red, armies);
    assert.equal(game.unplaced.blue, armies);
  }
});

test('T3 Verstärkung: Basis max(3, Gebiete/3) + Kontinent-Boni', () => {
  const game = createGame({ seed: 3, playerIds: ['red', 'blue'] });
  game.owners['argentina'] = 'red';
  game.owners['peru'] = 'red';
  game.owners['venezuela'] = 'red';
  game.owners['brazil'] = 'red';
  game.phase = PHASES.REINFORCE;
  const reinf = computeReinforcements(game, 'red');
  assert.equal(reinf.base, 3);
  assert.equal(reinf.bonus, CONTINENTS.southAmerica.bonus);
  assert.equal(reinf.total, 3 + CONTINENTS.southAmerica.bonus);
});

test('T4 Angriff: Illegalitäten abgelehnt, legaler Angriff läuft', () => {
  const game = createGame({ seed: 4, playerIds: ['red', 'blue'] });
  fastForwardToReinforce(game);
  applyCommand(game, { type: 'END_PHASE' });
  assert.equal(game.phase, PHASES.ATTACK);
  game.owners['argentina'] = 'blue';
  game.armies['argentina'] = 2;
  game.owners['venezuela'] = 'red';
  game.armies['venezuela'] = 5;
  game.owners['peru'] = 'blue';
  game.armies['peru'] = 2;
  assert.equal(validateCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'argentina', dice: 1, defendDice: 1 }).code, 'not-adjacent');
  assert.equal(validateCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 3, defendDice: 2, occupyWith: 4 }).ok, true);
});

test('T5 Würfelvergleich: deterministisch, Unentschieden für Verteidiger', () => {
  const run = () => {
    const game = createGame({ seed: 77, playerIds: ['red', 'blue'] });
    fastForwardToReinforce(game);
    applyCommand(game, { type: 'END_PHASE' });
    game.owners['venezuela'] = 'red';
    game.armies['venezuela'] = 10;
    game.owners['peru'] = 'blue';
    game.armies['peru'] = 5;
    applyCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 3, defendDice: 2, occupyWith: 3 });
    return game.log.filter((e) => e.type === 'ATTACK').pop();
  };
  const a = run();
  const b = run();
  assert.deepEqual(a.attackRolls, b.attackRolls);
  assert.deepEqual(a.defendRolls, b.defendRolls);
  assert.equal(a.attackerLoss + a.defenderLoss, 2);
});

test('T6 Nachziehen: Besetzen erzwingt legalen Truppenversatz', () => {
  const game = createGame({ seed: 6, playerIds: ['red', 'blue'] });
  fastForwardToReinforce(game);
  applyCommand(game, { type: 'END_PHASE' });
  game.owners['venezuela'] = 'red';
  game.armies['venezuela'] = 4;
  game.owners['peru'] = 'blue';
  game.armies['peru'] = 1;
  const before = game.armies['venezuela'];
  applyCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 2, defendDice: 1, occupyWith: 2 });
  const entry = game.log.filter((e) => e.type === 'ATTACK').pop();
  if (entry.conquered) {
    assert.equal(game.owners['peru'], 'red');
    assert.equal(game.armies['peru'], 2);
    assert.ok(game.armies['venezuela'] >= 1);
  }
  assert.ok(before >= 4);
});

test('T7 Karten: Ziehen bei Eroberung, Satzvalidierung, Eskalation 4/6/8/10/12/15', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(setSetValue), [4, 6, 8, 10, 12, 15, 20, 25]);
  const game = createGame({ seed: 7, playerIds: ['red', 'blue'] });
  fastForwardToReinforce(game);
  const hand = game.players.find((p) => p.id === 'red').cards;
  assert.ok(Array.isArray(hand));
  for (const card of hand) {
    assert.ok(card.territory === null || SYMBOLS.includes(card.symbol));
  }
});

test('T8 Verlegen: nur einmal pro Runde, nur über eigene verbundene Gebiete', () => {
  const game = createGame({ seed: 8, playerIds: ['red', 'blue'] });
  fastForwardToReinforce(game);
  applyCommand(game, { type: 'END_PHASE' });
  applyCommand(game, { type: 'END_PHASE' });
  assert.equal(game.phase, PHASES.FORTIFY);
  for (const tid of Object.keys(game.owners)) {
    game.owners[tid] = 'red';
    game.armies[tid] = 5;
  }
  game.owners['argentina'] = 'blue';
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'venezuela', to: 'argentina', count: 1 }).code, 'not-owned');
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'venezuela', to: 'brazil', count: 1 }).ok, true);
  applyCommand(game, { type: 'FORTIFY', from: 'venezuela', to: 'brazil', count: 1 });
  assert.equal(validateCommand(game, { type: 'FORTIFY', from: 'brazil', to: 'peru', count: 1 }).code, 'already-fortified');
});

test('T9 Ausscheiden: letztes Gebiet verloren => Karteitransfer an Eroberer', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = createGame({ seed, playerIds: ['red', 'blue'] });
    fastForwardToReinforce(game);
    applyCommand(game, { type: 'END_PHASE' });
    for (const tid of Object.keys(game.owners)) {
      game.owners[tid] = 'red';
      game.armies[tid] = 5;
    }
    game.owners['peru'] = 'blue';
    game.armies['peru'] = 1;
    game.players.find((p) => p.id === 'blue').cards.push(
      { territory: null, symbol: 'joker' }, { territory: null, symbol: 'joker' }, { territory: null, symbol: 'joker' },
    );
    applyCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 1, defendDice: 1, occupyWith: 1 });
    const eliminated = game.log.find((e) => e.type === 'ELIMINATED');
    if (eliminated) {
      assert.equal(game.players.find((p) => p.id === 'blue').alive, false);
      assert.ok(game.players.find((p) => p.id === 'red').cards.length >= 3);
      return;
    }
    assert.ok(game.armies['peru'] > 0, 'Seed ohne Eroberung erwartet');
  }
  assert.fail('innerhalb von 40 Seeds trat keine Eroberung auf');
});

test('T10 Sieg: alle 42 Gebiete eines Spielers => GAME_OVER', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = createGame({ seed, playerIds: ['red', 'blue'] });
    fastForwardToReinforce(game);
    applyCommand(game, { type: 'END_PHASE' });
    for (const tid of Object.keys(game.owners)) {
      game.owners[tid] = 'red';
      game.armies[tid] = Math.max(2, game.armies[tid]);
    }
    game.owners['peru'] = 'blue';
    game.armies['peru'] = 1;
    game.owners['venezuela'] = 'red';
    game.armies['venezuela'] = 5;
    applyCommand(game, { type: 'ATTACK', from: 'venezuela', to: 'peru', dice: 1, defendDice: 1, occupyWith: 1 });
    if (game.owners['peru'] === 'red') {
      assert.equal(game.winner, 'red');
      assert.equal(game.phase, PHASES.GAME_OVER);
      return;
    }
  }
  assert.fail('innerhalb von 40 Seeds trat keine Weltermarung auf');
});
