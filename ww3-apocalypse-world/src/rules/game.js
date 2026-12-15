// Vollständiger Regelkern: deterministischer Spielzustand + validierte Befehle.
// Status: Standard-Risiko-Regelwerk als Blueprint-Basis. Die verbindliche freigegebene
// Spezifikation (Masterplan 3.0, Abschnitt 3) liegt in dieser Umgebung nicht vor und muss
// vor der Phase-1-Abnahme eingesetzt werden; Abweichungen sind im README dokumentiert.
//
// Grundsätze (Masterplan 3.1, Abschnitt 3): Mensch und KI nutzen dieselbe validierte
// Befehlsschnittstelle. Zufall entsteht nur hier, seed-basiert und replayfähig. Views
// lesen den Zustand, ändern ihn nie.

import { territoryById, neighborsOf, TERRITORIES, CONTINENTS, CONTINENT_IDS } from '../world/territories.js';

const TERRITORY_IDS = TERRITORIES.map((t) => t.id);

export const PHASES = {
  SETUP_CLAIM: 'SETUP_CLAIM',
  SETUP_PLACE: 'SETUP_PLACE',
  REINFORCE: 'REINFORCE',
  ATTACK: 'ATTACK',
  FORTIFY: 'FORTIFY',
  GAME_OVER: 'GAME_OVER',
};

export const SYMBOLS = ['infanterie', 'kavallerie', 'artillerie'];
export const SET_VALUES = [4, 6, 8, 10, 12, 15];

export const STARTING_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };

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

function shuffled(deck, rng) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(rng) {
  const cards = TERRITORY_IDS.map((tid, i) => ({ territory: tid, symbol: SYMBOLS[i % 3] }));
  cards.push({ territory: null, symbol: 'joker' }, { territory: null, symbol: 'joker' });
  return shuffled(cards, rng);
}

export function createGame({ seed = 1, playerIds = ['red', 'blue'] } = {}) {
  if (playerIds.length < 2 || playerIds.length > 6) {
    throw new Error('2 bis 6 Spieler erforderlich');
  }
  const rng = mulberry32(seed);
  const starting = STARTING_ARMIES[playerIds.length];
  const state = {
    seed,
    playerIds,
    players: playerIds.map((id) => ({ id, alive: true, cards: [], capturedThisTurn: 0 })),
    currentPlayer: playerIds[0],
    phase: PHASES.SETUP_CLAIM,
    owners: Object.fromEntries(TERRITORY_IDS.map((t) => [t, null])),
    armies: Object.fromEntries(TERRITORY_IDS.map((t) => [t, 0])),
    unplaced: Object.fromEntries(playerIds.map((id) => [id, starting])),
    reserves: Object.fromEntries(playerIds.map((id) => [id, 0])),
    deck: buildDeck(rng),
    tradedSets: 0,
    fortifyUsed: false,
    rng,
    commands: [],
    log: [],
    winner: null,
  };
  return state;
}

export function computeReinforcements(state, playerId) {
  let own = 0;
  const ownedContinents = [];
  for (const tid of TERRITORY_IDS) {
    if (state.owners[tid] === playerId) own += 1;
  }
  let bonus = 0;
  for (const cid of CONTINENT_IDS) {
    const ids = TERRITORIES.filter((t) => t.continent === cid).map((t) => t.id);
    if (ids.every((tid) => state.owners[tid] === playerId)) {
      bonus += CONTINENTS[cid].bonus;
      ownedContinents.push(cid);
    }
  }
  return { total: Math.max(3, Math.floor(own / 3)) + bonus, base: Math.max(3, Math.floor(own / 3)), bonus, ownedContinents, own };
}

export function mustTrade(state, playerId) {
  return state.players.find((p) => p.id === playerId).cards.length >= 5;
}

export function findSet(cards) {
  const wilds = cards.filter((c) => c.symbol === 'joker');
  const rest = cards.filter((c) => c.symbol !== 'joker');
  const bySymbol = Object.fromEntries(SYMBOLS.map((s) => [s, rest.filter((c) => c.symbol === s)]));
  const pick = (arr, n) => arr.slice(0, n).map((c) => cards.indexOf(c));
  if (wilds.length >= 2) return pick([wilds[0], wilds[1], rest[0] ?? wilds[2]], 3);
  if (wilds.length === 1 && rest.length >= 2) return pick([wilds[0], rest[0], rest[1]], 3);
  for (const s of SYMBOLS) if (bySymbol[s].length >= 3) return pick(bySymbol[s], 3);
  const distinct = SYMBOLS.filter((s) => bySymbol[s].length >= 1);
  if (distinct.length === 3) return pick(distinct.map((s) => bySymbol[s][0]), 3);
  return null;
}

export function setSetValue(tradedSets) {
  return tradedSets < SET_VALUES.length ? SET_VALUES[tradedSets] : 15 + 5 * (tradedSets - SET_VALUES.length + 1);
}

function roll(rng) {
  return 1 + Math.floor(rng() * 6);
}

function pushLog(state, entry) {
  state.log.push(entry);
}

function nextPlayer(state) {
  const order = state.playerIds;
  let idx = order.indexOf(state.currentPlayer);
  for (let i = 0; i < order.length; i++) {
    idx = (idx + 1) % order.length;
    if (state.players.find((p) => p.id === order[idx]).alive) break;
  }
  state.currentPlayer = order[idx];
}

function beginReinforce(state) {
  state.phase = PHASES.REINFORCE;
  const player = state.players.find((p) => p.id === state.currentPlayer);
  player.capturedThisTurn = 0;
  state.fortifyUsed = false;
  state.reserves[state.currentPlayer] += computeReinforcements(state, state.currentPlayer).total;
}

function checkElimination(state, victimId) {
  const victim = state.players.find((p) => p.id === victimId);
  if (!victim || !victim.alive) return;
  const owns = TERRITORY_IDS.some((tid) => state.owners[tid] === victimId);
  if (owns) return;
  victim.alive = false;
  const survivors = state.players.filter((p) => p.alive);
  pushLog(state, { type: 'ELIMINATED', player: victimId, by: state.currentPlayer });
  if (survivors.length === 1) {
    state.winner = survivors[0].id;
    state.phase = PHASES.GAME_OVER;
    pushLog(state, { type: 'VICTORY', winner: state.winner });
  }
}

function checkWorldVictory(state) {
  if (state.phase === PHASES.GAME_OVER || state.winner) return;
  const first = state.owners[TERRITORY_IDS[0]];
  if (first === null) return;
  if (TERRITORY_IDS.every((tid) => state.owners[tid] === first)) {
    state.winner = first;
    state.phase = PHASES.GAME_OVER;
    pushLog(state, { type: 'VICTORY', winner: first });
  }
}

export function validateCommand(state, cmd) {
  const err = (code) => ({ ok: false, code });
  const cur = state.currentPlayer;
  const player = state.players.find((p) => p.id === cur);
  switch (cmd.type) {
    case 'CLAIM': {
      if (state.phase !== PHASES.SETUP_CLAIM) return err('wrong-phase');
      if (!territoryById(cmd.territory)) return err('unknown-territory');
      if (state.owners[cmd.territory] !== null) return err('already-owned');
      if (state.unplaced[cur] <= 0) return err('no-unplaced');
      return { ok: true };
    }
    case 'DEPLOY': {
      if (![PHASES.SETUP_PLACE, PHASES.REINFORCE].includes(state.phase)) return err('wrong-phase');
      if (!territoryById(cmd.territory)) return err('unknown-territory');
      if (state.owners[cmd.territory] !== cur) return err('not-owned');
      if (cmd.count !== 1) return err('bad-count');
      const pool = state.phase === PHASES.SETUP_PLACE ? state.unplaced[cur] : state.reserves[cur];
      if (pool <= 0) return err('empty-pool');
      if (state.phase === PHASES.REINFORCE && mustTrade(state, cur)) return err('must-trade-set');
      return { ok: true };
    }
    case 'TRADE_SET': {
      if (state.phase !== PHASES.REINFORCE) return err('wrong-phase');
      const idxs = cmd.cardIndexes ?? [];
      if (idxs.length !== 3) return err('bad-set-size');
      const cards = idxs.map((i) => player.cards[i]);
      if (cards.some((c) => !c)) return err('card-not-in-hand');
      if (!findSet(cards)) return err('not-a-set');
      return { ok: true };
    }
    case 'ATTACK': {
      if (state.phase !== PHASES.ATTACK) return err('wrong-phase');
      if (!territoryById(cmd.from) || !territoryById(cmd.to)) return err('unknown-territory');
      if (state.owners[cmd.from] !== cur) return err('not-owned');
      if (state.owners[cmd.to] === cur) return err('own-target');
      if (!neighborsOf(cmd.from).includes(cmd.to)) return err('not-adjacent');
      if (state.armies[cmd.from] < 2) return err('not-enough-armies');
      const maxDice = Math.min(3, state.armies[cmd.from] - 1);
      if (cmd.dice < 1 || cmd.dice > maxDice) return err('bad-dice-count');
      const defMax = Math.min(2, state.armies[cmd.to]);
      if (cmd.defendDice < 1 || cmd.defendDice > defMax) return err('bad-defend-dice');
      if (cmd.occupyWith !== undefined) {
        if (cmd.occupyWith < cmd.dice || cmd.occupyWith > state.armies[cmd.from] - 1) return err('bad-occupy-count');
      }
      return { ok: true };
    }
    case 'FORTIFY': {
      if (state.phase !== PHASES.FORTIFY) return err('wrong-phase');
      if (state.fortifyUsed) return err('already-fortified');
      if (!territoryById(cmd.from) || !territoryById(cmd.to)) return err('unknown-territory');
      if (state.owners[cmd.from] !== cur || state.owners[cmd.to] !== cur) return err('not-owned');
      if (!connectedOwned(state, cmd.from, cmd.to)) return err('not-connected');
      if (cmd.count < 1 || cmd.count > state.armies[cmd.from] - 1) return err('bad-count');
      return { ok: true };
    }
    case 'END_PHASE': {
      if (state.phase === PHASES.GAME_OVER) return err('game-over');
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

function drawCard(state, playerId) {
  if (!state.deck.length) return;
  const card = state.deck.pop();
  state.players.find((p) => p.id === playerId).cards.push(card);
  return card;
}

function tradeSet(state, player, cardIndexes) {
  const cards = cardIndexes.map((i) => player.cards[i]);
  const value = setSetValue(state.tradedSets);
  state.tradedSets += 1;
  player.cards = player.cards.filter((_, i) => !cardIndexes.includes(i));
  state.reserves[player.id] += value;
  for (const card of cards) {
    if (card.territory && state.owners[card.territory] === player.id) {
      state.armies[card.territory] += 2;
      pushLog(state, { type: 'CARD_TERRITORY_BONUS', territory: card.territory, count: 2, player: player.id });
    }
  }
  pushLog(state, { type: 'TRADE_SET', player: player.id, value, setsTraded: state.tradedSets });
  return value;
}

function forcedTrade(state, player) {
  while (player.cards.length >= 5) {
    const set = findSet(player.cards);
    if (!set) break;
    tradeSet(state, player, set);
  }
}

export function applyCommand(state, cmd) {
  const check = validateCommand(state, cmd);
  if (!check.ok) throw new Error(`illegal command ${cmd.type}: ${check.code}`);
  const cur = state.currentPlayer;
  const player = state.players.find((p) => p.id === cur);
  state.commands.push({ player: cur, cmd: { ...cmd } });
  switch (cmd.type) {
    case 'CLAIM': {
      state.owners[cmd.territory] = cur;
      state.armies[cmd.territory] = 1;
      state.unplaced[cur] -= 1;
      pushLog(state, { type: 'CLAIM', territory: cmd.territory, player: cur });
      break;
    }
    case 'DEPLOY': {
      state.armies[cmd.territory] += 1;
      if (state.phase === PHASES.SETUP_PLACE) state.unplaced[cur] -= 1;
      else state.reserves[cur] -= 1;
      pushLog(state, { type: 'DEPLOY', territory: cmd.territory, count: 1, player: cur });
      break;
    }
    case 'TRADE_SET': {
      tradeSet(state, player, cmd.cardIndexes);
      break;
    }
    case 'ATTACK': {
      const attackRolls = Array.from({ length: cmd.dice }, () => roll(state.rng)).sort((a, b) => b - a);
      const defendRolls = Array.from({ length: cmd.defendDice }, () => roll(state.rng)).sort((a, b) => b - a);
      const rounds = Math.min(attackRolls.length, defendRolls.length);
      let attackerLoss = 0;
      let defenderLoss = 0;
      for (let i = 0; i < rounds; i++) {
        if (attackRolls[i] > defendRolls[i]) defenderLoss += 1;
        else attackerLoss += 1;
      }
      state.armies[cmd.from] -= attackerLoss;
      state.armies[cmd.to] -= defenderLoss;
      const defender = state.owners[cmd.to];
      const conquered = state.armies[cmd.to] <= 0;
      if (conquered) {
        const moveIn = cmd.occupyWith ?? Math.max(cmd.dice, 1);
        state.owners[cmd.to] = cur;
        state.armies[cmd.to] = moveIn;
        state.armies[cmd.from] -= moveIn;
        if (player.capturedThisTurn === 0) {
          player.capturedThisTurn = 1;
          drawCard(state, cur);
          pushLog(state, { type: 'CARD_DRAWN', player: cur });
        }
        const victim = state.players.find((p) => p.id === defender);
        if (victim && victim.alive) {
          player.cards.push(...victim.cards);
          victim.cards = [];
          checkElimination(state, defender);
          if (player.cards.length >= 6 && state.phase !== PHASES.GAME_OVER) forcedTrade(state, player);
        }
      }
      pushLog(state, {
        type: 'ATTACK', from: cmd.from, to: cmd.to, player: cur,
        attackRolls, defendRolls, attackerLoss, defenderLoss, conquered,
        conqueredFrom: conquered ? defender : null,
      });
      break;
    }
    case 'FORTIFY': {
      state.armies[cmd.from] -= cmd.count;
      state.armies[cmd.to] += cmd.count;
      state.fortifyUsed = true;
      pushLog(state, { type: 'FORTIFY', from: cmd.from, to: cmd.to, count: cmd.count, player: cur });
      break;
    }
    case 'END_PHASE': {
      if (state.phase === PHASES.SETUP_CLAIM) {
        const anyUnowned = TERRITORY_IDS.some((t) => state.owners[t] === null);
        if (!anyUnowned) state.phase = PHASES.SETUP_PLACE;
        else nextPlayer(state);
        pushLog(state, { type: 'PHASE', phase: state.phase, player: state.currentPlayer });
        break;
      }
      if (state.phase === PHASES.SETUP_PLACE) {
        if (state.unplaced[cur] > 0) break;
        const pending = state.players.find((p) => p.alive && state.unplaced[p.id] > 0);
        if (pending) {
          state.currentPlayer = pending.id;
        } else {
          state.currentPlayer = state.playerIds[0];
          beginReinforce(state);
        }
        pushLog(state, { type: 'PHASE', phase: state.phase, player: state.currentPlayer });
        break;
      }
      if (state.phase === PHASES.REINFORCE) {
        state.phase = PHASES.ATTACK;
        pushLog(state, { type: 'PHASE', phase: state.phase, player: state.currentPlayer });
        break;
      }
      if (state.phase === PHASES.ATTACK) {
        state.phase = PHASES.FORTIFY;
        pushLog(state, { type: 'PHASE', phase: state.phase, player: state.currentPlayer });
        break;
      }
      if (state.phase === PHASES.FORTIFY) {
        nextPlayer(state);
        beginReinforce(state);
        pushLog(state, { type: 'PHASE', phase: state.phase, player: state.currentPlayer });
        break;
      }
      break;
    }
    default:
      throw new Error(`unknown command ${cmd.type}`);
  }
  checkWorldVictory(state);
  return state;
}
