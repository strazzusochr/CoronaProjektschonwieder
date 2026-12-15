import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatLogEntry, computeStats } from '../src/render/history.js';
import { createGame } from '../src/rules/game.js';
import { aiTakeTurn } from '../src/rules/ai.js';

test('formatLogEntry: alle Typen liefern lesbaren deutschen Text', () => {
  assert.equal(
    formatLogEntry({ type: 'CLAIM', player: 'red', territory: 'alaska' }),
    'Rot beansprucht Alaska',
  );
  assert.equal(
    formatLogEntry({ type: 'DEPLOY', player: 'blue', territory: 'siberia', count: 2 }),
    'Blau: +2 Sibirien',
  );
  assert.equal(
    formatLogEntry({
      type: 'ATTACK', player: 'red', from: 'venezuela', to: 'peru',
      attackRolls: [6, 5, 2], defendRolls: [4, 2], attackerLoss: 1, defenderLoss: 2, conquered: true,
    }),
    'Rot: Venezuela → Peru · 6/5/2 vs 4/2 · −1/−2 · EROBERT',
  );
  assert.equal(
    formatLogEntry({ type: 'FORTIFY', player: 'green', from: 'brazil', to: 'argentina', count: 3 }),
    'Grün: 3 Brasilien → Argentinien',
  );
  assert.equal(formatLogEntry({ type: 'TRADE_SET', player: 'red', value: 6 }), 'Rot: Kartensatz abgegeben (+6)');
  assert.equal(
    formatLogEntry({ type: 'CARD_TERRITORY_BONUS', player: 'blue', territory: 'ukraine', count: 2 }),
    'Blau: Karten-Bonus +2 auf Ukraine',
  );
  assert.equal(formatLogEntry({ type: 'CARD_DRAWN', player: 'red' }), 'Rot zieht eine Karte');
  assert.equal(formatLogEntry({ type: 'ELIMINATED', player: 'yellow' }), 'Gelb wurde ausgeschaltet');
  assert.equal(formatLogEntry({ type: 'VICTORY', winner: 'red' }), 'SIEG: Rot');
  assert.equal(
    formatLogEntry({ type: 'PHASE', player: 'red', phase: 'REINFORCE' }),
    '— REINFORCE (Rot)',
  );
  assert.equal(formatLogEntry({ type: 'UNKNOWN_TYPE' }), null);
});

test('computeStats: Werte aus einer echten KI-Partie sind konsistent', () => {
  const game = createGame({ seed: 'history-stats', playerIds: ['red', 'blue'] });
  for (let i = 0; i < 50; i += 1) {
    if (game.winner) break;
    aiTakeTurn(game);
  }
  const stats = computeStats(game);
  assert.equal(stats.commands, game.commands.length);
  assert.equal(typeof stats.attacks, 'number');
  assert.equal(typeof stats.conquests, 'number');
  assert.ok(stats.conquests <= stats.attacks, 'Eroberungen ≤ Angriffe');
  assert.ok(stats.turns >= 1, 'mindestens eine Runde');
  const terrSum = Object.values(stats.territories).reduce((a, b) => a + b, 0);
  assert.equal(terrSum, 42, 'alle 42 Gebiete verteilt');
  for (const id of game.playerIds) {
    assert.ok(Number.isInteger(stats.losses[id]), `Verluste für ${id} erfasst`);
  }
  const logAttacks = game.log.filter((e) => e.type === 'ATTACK').length;
  assert.equal(stats.attacks, logAttacks);
});
