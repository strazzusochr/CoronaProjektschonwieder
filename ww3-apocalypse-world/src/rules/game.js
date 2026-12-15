// Regelkern (Blueprint-Status): deterministischer Spielzustand + validierte Befehle.
// HINWEIS: Die verbindliche Regel-Spezifikation (Masterplan 3.0, Abschnitt 3) liegt in
// dieser Sitzung nicht vor. Dies ist ein Minimal-Regelkern nach Standard-Risiko ONLY als
// Blueprint zum Nachweis von "Regeln entscheiden, 3D stellt dar" – vor Phase-1-Abnahme
// durch die freigegebene Spezifikation zu ersetzen.

import { territoryById, neighborsOf, TERRITORIES } from '../world/territories.js';

const TERRITORY_IDS = TERRITORIES.map((t) => t.id);

export const PHASES = { DEPLOY: 'DEPLOY', ATTACK: 'ATTACK', FORTIFY: 'FORTIFY', GAME_OVER: 'GAME_OVER' };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame({ seed = 1, playerIds = ['red', 'blue'] } = {}) {
  const owners = {};
  const armies = {};
  for (const t of TERRITORY_IDS) {
    owners[t] = null;
    armies[t] = 0;
  }
  const rng = mulberry32(seed);
  const initialPool = TERRITORY_IDS.length * 4;
  const state = {
    seed,
    playerIds,
    currentPlayer: playerIds[0],
    phase: PHASES.DEPLOY,
    owners,
    armies,
    reserves: Object.fromEntries(playerIds.map((p) => [p, initialPool])),
    rng,
    log: [],
    winner: null,
  };
  return state;
}

function pushLog(state, entry) {
  state.log.push({ ...entry, turn: state.log.length });
}

export function validateCommand(state, cmd) {
  const err = (code) => ({ ok: false, code });
  switch (cmd.type) {
    case 'CLAIM': {
      const t = territoryById(cmd.territory);
      if (!t) return err('unknown-territory');
      if (state.phase !== PHASES.DEPLOY) return err('wrong-phase');
      if (state.owners[cmd.territory] !== null) return err('already-owned');
      if (state.reserves[state.currentPlayer] <= 0) return err('no-reserves');
      return { ok: true };
    }
    case 'DEPLOY': {
      const t = territoryById(cmd.territory);
      if (!t) return err('unknown-territory');
      if (state.phase !== PHASES.DEPLOY) return err('wrong-phase');
      if (state.owners[cmd.territory] !== state.currentPlayer) return err('not-owned');
      if (state.reserves[state.currentPlayer] < cmd.count) return err('not-enough-reserves');
      if (!(cmd.count > 0)) return err('bad-count');
      return { ok: true };
    }
    case 'ATTACK': {
      const from = territoryById(cmd.from);
      const to = territoryById(cmd.to);
      if (!from || !to) return err('unknown-territory');
      if (state.phase !== PHASES.ATTACK) return err('wrong-phase');
      if (state.owners[cmd.from] !== state.currentPlayer) return err('not-owned');
      if (state.owners[cmd.to] === state.currentPlayer) return err('own-target');
      if (!neighborsOf(cmd.from).includes(cmd.to)) return err('not-adjacent');
      if (state.armies[cmd.from] < 2) return err('not-enough-armies');
      const maxDice = Math.min(3, state.armies[cmd.from] - 1);
      const defMax = state.owners[cmd.to] !== null ? Math.min(2, state.armies[cmd.to]) : 0;
      if (cmd.dice < 1 || cmd.dice > maxDice) return err('bad-dice-count');
      if (cmd.defendDice < 0 || cmd.defendDice > defMax) return err('bad-defend-dice');
      return { ok: true };
    }
    case 'FORTIFY': {
      const from = territoryById(cmd.from);
      const to = territoryById(cmd.to);
      if (!from || !to) return err('unknown-territory');
      if (state.phase !== PHASES.FORTIFY) return err('wrong-phase');
      if (state.owners[cmd.from] !== state.currentPlayer) return err('not-owned');
      if (state.owners[cmd.to] !== state.currentPlayer) return err('not-owned-target');
      if (!connectedOwned(state, cmd.from, cmd.to)) return err('not-connected');
      if (cmd.count < 1 || cmd.count > state.armies[cmd.from] - 1) return err('bad-count');
      return { ok: true };
    }
    case 'END_PHASE': {
      return { ok: true };
    }
    default:
      return err('unknown-command');
  }
}

function connectedOwned(state, from, to) {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighborsOf(cur)) {
      if (state.owners[n] === state.currentPlayer && !seen.has(n)) {
        if (n === to) return true;
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return false;
}

function roll(rng) {
  return 1 + Math.floor(rng() * 6);
}

export function applyCommand(state, cmd) {
  const check = validateCommand(state, cmd);
  if (!check.ok) throw new Error(`illegal command ${cmd.type}: ${check.code}`);
  switch (cmd.type) {
    case 'CLAIM': {
      state.owners[cmd.territory] = state.currentPlayer;
      state.armies[cmd.territory] = 1;
      state.reserves[state.currentPlayer] -= 1;
      pushLog(state, { type: 'CLAIM', territory: cmd.territory, player: state.currentPlayer });
      break;
    }
    case 'DEPLOY': {
      state.armies[cmd.territory] += cmd.count;
      state.reserves[state.currentPlayer] -= cmd.count;
      pushLog(state, { type: 'DEPLOY', territory: cmd.territory, count: cmd.count, player: state.currentPlayer });
      break;
    }
    case 'ATTACK': {
      // Ergebnis wird VOR jeder Darstellung bestimmt (Masterplan 3.1, Abschnitt 3).
      const attackRolls = Array.from({ length: cmd.dice }, () => roll(state.rng)).sort((a, b) => b - a);
      const defender = state.owners[cmd.to];
      const defendRolls = defender !== null
        ? Array.from({ length: cmd.defendDice }, () => roll(state.rng)).sort((a, b) => b - a)
        : [];
      const rounds = Math.min(attackRolls.length, defendRolls.length);
      let attackerLoss = 0;
      let defenderLoss = 0;
      for (let i = 0; i < rounds; i++) {
        if (attackRolls[i] > defendRolls[i]) defenderLoss += 1;
        else attackerLoss += 1;
      }
      state.armies[cmd.from] -= attackerLoss;
      if (defender !== null) {
        state.armies[cmd.to] -= defenderLoss;
        if (state.armies[cmd.to] <= 0 && attackerLoss < cmd.dice) {
          state.owners[cmd.to] = state.currentPlayer;
          const moveIn = Math.min(cmd.occupyWith ?? cmd.dice, state.armies[cmd.from] - 1);
          state.armies[cmd.to] = moveIn;
          state.armies[cmd.from] -= moveIn;
        }
      } else {
        // Neutrales Gebiet (Blueprint-Aufbauphase)
        state.owners[cmd.to] = state.currentPlayer;
        const moveIn = Math.min(cmd.occupyWith ?? 1, state.armies[cmd.from] - 1);
        state.armies[cmd.to] = moveIn;
        state.armies[cmd.from] -= moveIn;
      }
      pushLog(state, {
        type: 'ATTACK', from: cmd.from, to: cmd.to, player: state.currentPlayer,
        attackRolls, defendRolls, attackerLoss, defenderLoss,
        conquered: state.owners[cmd.to] === state.currentPlayer && defender !== state.currentPlayer,
      });
      break;
    }
    case 'FORTIFY': {
      state.armies[cmd.from] -= cmd.count;
      state.armies[cmd.to] += cmd.count;
      pushLog(state, { type: 'FORTIFY', from: cmd.from, to: cmd.to, count: cmd.count, player: state.currentPlayer });
      break;
    }
    case 'END_PHASE': {
      if (state.phase === PHASES.DEPLOY) {
        state.phase = PHASES.ATTACK;
      } else if (state.phase === PHASES.ATTACK) {
        state.phase = PHASES.FORTIFY;
      } else if (state.phase === PHASES.FORTIFY) {
        state.phase = PHASES.DEPLOY;
        state.currentPlayer = state.playerIds[(state.playerIds.indexOf(state.currentPlayer) + 1) % state.playerIds.length];
        state.reserves[state.currentPlayer] += 3;
      }
      pushLog(state, { type: 'END_PHASE', phase: state.phase, player: state.currentPlayer });
      break;
    }
    default:
      throw new Error(`unknown command ${cmd.type}`);
  }
  checkWinner(state);
  return state;
}

function checkWinner(state) {
  const owners = new Set(Object.values(state.owners).filter((o) => o !== null));
  if (owners.size === 1 && !Object.values(state.owners).includes(null)) {
    state.winner = [...owners][0];
    state.phase = PHASES.GAME_OVER;
  }
}
