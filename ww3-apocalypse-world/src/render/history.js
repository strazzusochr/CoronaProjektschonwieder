// Aufbereitung des Befehlsprotokolls: lesbare deutsche Einträge + Partiestatistik.
// Rein lesend – ändert nie den Spielzustand.
import { territoryById } from '../world/territories.js';

export const PLAYER_NAMES = { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb' };

export function formatLogEntry(entry) {
  const name = (id) => territoryById(id)?.name ?? id;
  const player = PLAYER_NAMES[entry.player] ?? entry.player ?? '';
  switch (entry.type) {
    case 'CLAIM':
      return `${player} beansprucht ${name(entry.territory)}`;
    case 'DEPLOY':
      return `${player}: +${entry.count} ${name(entry.territory)}`;
    case 'ATTACK':
      return `${player}: ${name(entry.from)} → ${name(entry.to)} · ${entry.attackRolls.join('/')} vs ${entry.defendRolls.join('/')} · −${entry.attackerLoss}/−${entry.defenderLoss}${entry.conquered ? ' · EROBERT' : ''}`;
    case 'FORTIFY':
      return `${player}: ${entry.count} ${name(entry.from)} → ${name(entry.to)}`;
    case 'TRADE_SET':
      return `${player}: Kartensatz abgegeben (+${entry.value})`;
    case 'CARD_TERRITORY_BONUS':
      return `${player}: Karten-Bonus +${entry.count} auf ${name(entry.territory)}`;
    case 'CARD_DRAWN':
      return `${player} zieht eine Karte`;
    case 'ELIMINATED':
      return `${PLAYER_NAMES[entry.player] ?? entry.player} wurde ausgeschaltet`;
    case 'VICTORY':
      return `SIEG: ${PLAYER_NAMES[entry.winner] ?? entry.winner}`;
    case 'PHASE':
      return `— ${entry.phase} (${PLAYER_NAMES[entry.player] ?? entry.player})`;
    default:
      return null;
  }
}

export function computeStats(game) {
  let attacks = 0;
  let conquests = 0;
  const losses = Object.fromEntries(game.playerIds.map((id) => [id, 0]));
  let turns = 0;
  for (const entry of game.log) {
    if (entry.type === 'ATTACK') {
      attacks += 1;
      if (entry.conquered) conquests += 1;
      const attacker = entry.player;
      if (losses[attacker] !== undefined) losses[attacker] += entry.attackerLoss;
      const defenderId = entry.conqueredFrom ?? game.owners[entry.to];
      if (!entry.conquered && defenderId && losses[defenderId] !== undefined) {
        losses[defenderId] += entry.defenderLoss;
      }
    }
    if (entry.type === 'PHASE' && (entry.phase === 'REINFORCE' || entry.phase === 'SETUP_PLACE')) turns += 1;
  }
  const territories = {};
  for (const id of game.playerIds) territories[id] = 0;
  for (const owner of Object.values(game.owners)) {
    if (owner && territories[owner] !== undefined) territories[owner] += 1;
  }
  return {
    commands: game.commands.length,
    attacks,
    conquests,
    losses,
    territories,
    turns,
  };
}
