// Live-Kontinentstatus: wer hält welchen Kontinent vollständig (Bonus) bzw. wie
// ist er aufgeteilt. Rein lesend über game.owners, node-testbar ohne DOM.
import { CONTINENTS, TERRITORIES } from '../world/territories.js';
import { PLAYER_NAMES } from './history.js';

export function computeContinentStatus(owners) {
  const byContinent = {};
  for (const t of TERRITORIES) {
    (byContinent[t.continent] ??= []).push(t.id);
  }
  return Object.values(CONTINENTS).map((c) => {
    const ids = byContinent[c.id] ?? [];
    const counts = {};
    let owned = 0;
    let owner = null;
    for (const id of ids) {
      const p = owners[id];
      if (!p) continue;
      counts[p] = (counts[p] ?? 0) + 1;
      owned += 1;
      if (owner === null) owner = p;
      else if (owner !== p) owner = false;
    }
    return {
      id: c.id,
      name: c.name,
      bonus: c.bonus,
      total: ids.length,
      owned,
      owner: owner === false ? null : owner,
      counts,
    };
  });
}

export function formatContinentStatus(entry) {
  if (entry.owner) {
    const name = PLAYER_NAMES[entry.owner] ?? entry.owner;
    return `${entry.name} +${entry.bonus} — ${name} (${entry.owned}/${entry.total})`;
  }
  return `${entry.name} +${entry.bonus} — geteilt (${entry.owned}/${entry.total})`;
}
