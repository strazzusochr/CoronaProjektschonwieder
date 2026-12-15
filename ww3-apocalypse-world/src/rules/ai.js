// KI: wählt ausschließlich legale Befehle über dieselbe Schnittstelle wie Menschen
// (validateCommand + applyCommand). Deterministisch bei gleichem Seed und gleicher
// Befehlsfolge. Keine Sonderregeln, kein Zugriff auf verdeckte Informationen.
import {
  PHASES, mustTrade, findSet, validateCommand, applyCommand, mulberry32,
} from './game.js';
import { TERRITORIES, neighborsOf, isSeaRoute } from '../world/territories.js';

const TERRITORY_IDS = TERRITORIES.map((t) => t.id);

function enemyNeighbors(state, tid, playerId) {
  return neighborsOf(tid).filter((n) => state.owners[n] !== playerId && state.owners[n] !== null);
}

function frontierScore(state, tid, playerId) {
  const enemies = enemyNeighbors(state, tid, playerId);
  if (!enemies.length) return -1;
  return enemies.reduce((sum, n) => sum + state.armies[n], 0);
}

function pickClaim(state, rng) {
  const unowned = TERRITORY_IDS.filter((t) => state.owners[t] === null);
  if (!unowned.length) return null;
  const scored = unowned.map((tid) => {
    const t = TERRITORIES.find((x) => x.id === tid);
    const ownInContinent = TERRITORIES
      .filter((x) => x.continent === t.continent && state.owners[x.id] === state.currentPlayer).length;
    const totalInContinent = TERRITORIES.filter((x) => x.continent === t.continent).length;
    return { tid, score: ownInContinent / totalInContinent + (isSeaRoute(tid, tid) ? 0 : 0) };
  });
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.max(1, Math.floor(scored.length / 3)));
  return top[Math.floor(rng() * top.length)].tid;
}

function pickSetupDeploy(state, rng) {
  const owned = TERRITORY_IDS.filter((t) => state.owners[t] === state.currentPlayer);
  let best = null;
  let bestScore = -Infinity;
  for (const tid of owned) {
    const score = frontierScore(state, tid, state.currentPlayer) + rng();
    if (score > bestScore) {
      bestScore = score;
      best = tid;
    }
  }
  return best;
}

function pickOffensiveDeploy(state, playerId, rng) {
  const owned = TERRITORY_IDS.filter((t) => state.owners[t] === playerId);
  let best = null;
  let bestScore = -Infinity;
  for (const tid of owned) {
    const enemies = enemyNeighbors(state, tid, playerId);
    if (!enemies.length) continue;
    const weakest = Math.min(...enemies.map((n) => state.armies[n]));
    const score = state.armies[tid] - weakest + rng();
    if (score > bestScore) {
      bestScore = score;
      best = tid;
    }
  }
  return best;
}

function findAttack(state) {
  const owned = TERRITORY_IDS.filter((t) => state.owners[t] === state.currentPlayer);
  let best = null;
  let bestScore = -Infinity;
  for (const from of owned) {
    const armies = state.armies[from];
    if (armies < 3) continue;
    for (const to of enemyNeighbors(state, from, state.currentPlayer)) {
      const advantage = armies - 1 - state.armies[to];
      if (advantage < 1) continue;
      const score = advantage * 2 - state.armies[to];
      if (score > bestScore) {
        bestScore = score;
        best = { from, to, dice: Math.min(3, armies - 1), defendDice: Math.min(2, state.armies[to]) };
      }
    }
  }
  return best;
}

function pickFortify(state) {
  const owned = TERRITORY_IDS.filter((t) => state.owners[t] === state.currentPlayer);
  const interior = owned.filter((t) => !enemyNeighbors(state, t, state.currentPlayer).length && state.armies[t] > 1);
  for (const from of interior) {
    const target = neighborsOf(from).find((n) => state.owners[n] === state.currentPlayer
      && enemyNeighbors(state, n, state.currentPlayer).length);
    if (target) return { from, to: target, count: Math.min(3, state.armies[from] - 1) };
  }
  return null;
}

// Führt den kompletten Zug des aktuellen Spielers aus (KI). Stop-Bedingung: Phase wechselt
// zum nächsten Spieler oder Partieende; stepCap verhindert Endlosschleifen.
// Eigene KI-RNG: Der Regel-RNG (state.rng) darf ausschließlich vom Regelkern verbraucht
// werden, sonst divergiert ein Seed-Replay der KI-Partie. Die KI-RNG ist deterministisch
// aus Seed + Befehlszähler abgeleitet.
function aiRng(state) {
  return mulberry32(((state.seed ^ 0x9e3779b9) + Math.imul(state.commands.length, 0x85ebca6b)) >>> 0);
}

export function aiTakeTurn(state, { maxAttacks = 8, stepCap = 5000 } = {}) {
  const rng = aiRng(state);
  const startPlayer = state.currentPlayer;
  let steps = 0;
  const act = (cmd) => {
    if (state.winner || state.currentPlayer !== startPlayer) return false;
    if (steps++ > stepCap) return false;
    const check = validateCommand(state, cmd);
    if (!check.ok) return false;
    applyCommand(state, cmd);
    return true;
  };

  let guard = 0;
  while (state.phase === PHASES.SETUP_CLAIM && state.currentPlayer === startPlayer && !state.winner && guard++ < 200) {
    const tid = pickClaim(state, rng);
    if (tid) act({ type: 'CLAIM', territory: tid });
    act({ type: 'END_PHASE' });
  }
  while (state.phase === PHASES.SETUP_PLACE && state.currentPlayer === startPlayer && !state.winner && guard++ < 500) {
    const tid = pickSetupDeploy(state, rng);
    if (tid) act({ type: 'DEPLOY', territory: tid, count: 1 });
    if (state.unplaced[startPlayer] <= 0) act({ type: 'END_PHASE' });
  }

  while (state.phase === PHASES.REINFORCE && state.currentPlayer === startPlayer && !state.winner && guard++ < 500) {
    if (mustTrade(state, startPlayer)) {
      const set = findSet(state.players.find((p) => p.id === startPlayer).cards);
      if (set) {
        act({ type: 'TRADE_SET', cardIndexes: set });
        continue;
      }
    }
    if (state.reserves[startPlayer] > 0) {
      const tid = pickOffensiveDeploy(state, startPlayer, rng);
      if (tid) {
        act({ type: 'DEPLOY', territory: tid, count: 1 });
        continue;
      }
    }
    act({ type: 'END_PHASE' });
  }

  let attacks = 0;
  while (state.phase === PHASES.ATTACK && state.currentPlayer === startPlayer && !state.winner
         && attacks < maxAttacks && guard++ < 500) {
    const attack = findAttack(state);
    if (!attack) break;
    const armies = state.armies[attack.from];
    const occupyWith = Math.max(attack.dice, armies - 1);
    if (act({ type: 'ATTACK', ...attack, occupyWith })) attacks += 1;
  }
  if (state.phase === PHASES.ATTACK && state.currentPlayer === startPlayer) act({ type: 'END_PHASE' });

  if (state.phase === PHASES.FORTIFY && state.currentPlayer === startPlayer && !state.winner) {
    const move = pickFortify(state);
    if (move) act({ type: 'FORTIFY', ...move });
    act({ type: 'END_PHASE' });
  }
  return steps;
}
