// Exakte Kampf-Vorhersage für den Regelkern (Würfelvergleich, Verteidiger gewinnt
// Gleichstand). Reine Mathematik, kein Zugriff auf den Spielzustand, node-testbar.

export function singleRollDist(attackDice, defendDice) {
  const dist = { attackerLoss: 0, defenderLoss: 0, split: 0 };
  const rolls = (n) => {
    const out = [];
    const build = (rest, cur) => {
      if (cur.length === n) { out.push([...cur].sort((x, y) => y - x)); return; }
      for (let v = 1; v <= 6; v += 1) build(rest, [...cur, v]);
    };
    build(n, []);
    return out;
  };
  const pairs = rolls(attackDice).length * rolls(defendDice).length;
  for (const attack of rolls(attackDice)) {
    for (const defend of rolls(defendDice)) {
      let attackerLoss = 0;
      let defenderLoss = 0;
      const duels = Math.min(attackDice, defendDice);
      for (let i = 0; i < duels; i += 1) {
        if (attack[i] > defend[i]) defenderLoss += 1;
        else attackerLoss += 1;
      }
      if (defenderLoss === duels) dist.defenderLoss += 1;
      else if (attackerLoss === duels) dist.attackerLoss += 1;
      else dist.split += 1;
    }
  }
  return {
    attackerLoss: dist.attackerLoss / pairs,
    defenderLoss: dist.defenderLoss / pairs,
    split: dist.split / pairs,
  };
}

// Zustandsraum: (angreifbare Armeen, Verteidiger). Jeder Würfelwurf ist der
// günstigste erlaubte Wurf (min(3, A), min(2, D)); exakte DP über alle Folgen.
export function battleOdds(attackArmies, defendArmies) {
  const diceA = Math.min(3, attackArmies);
  const diceD = Math.min(2, defendArmies);
  const key = (a, d) => a * 100 + d;
  const memo = new Map();
  const lossMemo = new Map();

  const solve = (a, d) => {
    if (d <= 0) return { win: 1, loss: 0 };
    if (a <= 0) return { win: 0, loss: 0 };
    const k = key(a, d);
    if (memo.has(k)) return memo.get(k);
    const da = Math.min(3, a);
    const dd = Math.min(2, d);
    const p = singleRollDist(da, dd);
    let win = 0;
    let loss = 0;
    const add = (prob, na, nd, perLoss) => {
      const sub = solve(na, nd);
      win += prob * sub.win;
      loss += prob * (perLoss + sub.loss);
    };
    if (da === 1 || dd === 1) {
      if (p.defenderLoss > 0) add(p.defenderLoss, a, d - 1, 0);
      if (p.attackerLoss > 0) add(p.attackerLoss, a - 1, d, 1);
    } else {
      add(p.defenderLoss, a, d - 2, 0);
      add(p.split, a - 1, d - 1, 1);
      add(p.attackerLoss, a - 2, d, 2);
    }
    const result = { win, loss };
    memo.set(k, result);
    lossMemo.set(k, result);
    return result;
  };

  const r = solve(attackArmies, defendArmies);
  return {
    attackDice: diceA,
    defendDice: diceD,
    conquerProb: r.win,
    expectedAttackerLoss: r.loss,
  };
}
