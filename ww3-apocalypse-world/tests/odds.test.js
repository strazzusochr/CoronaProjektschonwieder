import { test } from 'node:test';
import assert from 'node:assert/strict';
import { singleRollDist, battleOdds } from '../src/render/odds.js';

const approx = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} ≈ ${expected}`);

test('singleRollDist: bekannte geschlossene Wahrscheinlichkeiten', () => {
  const d11 = singleRollDist(1, 1);
  approx(d11.defenderLoss, 15 / 36);
  approx(d11.attackerLoss, 21 / 36);
  approx(d11.defenderLoss + d11.attackerLoss + d11.split, 1);

  const d32 = singleRollDist(3, 2);
  approx(d32.defenderLoss, 2890 / 7776);
  approx(d32.split, 2611 / 7776);
  approx(d32.attackerLoss, 2275 / 7776);

  const d31 = singleRollDist(3, 1);
  approx(d31.defenderLoss, 855 / 1296);
  approx(d31.attackerLoss, 441 / 1296);
});

test('battleOdds: exakte Werte und Monotonie', () => {
  approx(battleOdds(1, 1).conquerProb, 15 / 36);
  const b = battleOdds(2, 1);
  assert.equal(b.attackDice, 2);
  assert.equal(b.defendDice, 1);
  const single = battleOdds(1, 1);
  assert.equal(single.attackDice, 1);
  assert.equal(single.defendDice, 1);
  const strong = battleOdds(4, 2);
  assert.equal(strong.attackDice, 3);
  assert.equal(strong.defendDice, 2);
  assert.ok(strong.conquerProb > 0 && strong.conquerProb < 1);
  assert.ok(strong.expectedAttackerLoss >= 0 && strong.expectedAttackerLoss < 4);
  assert.ok(
    strong.conquerProb > battleOdds(3, 2).conquerProb,
    'mehr Angreifer erhöhen die Eroberungschance',
  );
  assert.ok(
    battleOdds(2, 2).conquerProb > battleOdds(2, 3).conquerProb,
    'mehr Verteidiger senken die Eroberungschance',
  );
  const many = battleOdds(10, 2);
  assert.ok(many.conquerProb > 0.9, '10 gegen 2 sollte nahezu sicher sein');
});
