// Reine Layout-Mathematik der 3D-Brettübersicht: Equirectangular-Projektion der
// 42 Ankerpunkte auf eine rechteckige Tischplatte. Kein DOM, kein three, node-testbar.
import { TERRITORIES, CONNECTIONS } from '../world/territories.js';

export const BOARD_W = 200;
export const BOARD_H = 100;

export function boardPosition(t) {
  return {
    x: ((t.lon + 180) / 360) * BOARD_W - BOARD_W / 2,
    z: ((90 - t.lat) / 180) * BOARD_H - BOARD_H / 2,
  };
}

export function boardConnections() {
  return CONNECTIONS.map(([a, b, kind]) => ({ a, b, kind }));
}

export function boardTerritories() {
  return TERRITORIES.map((t) => ({ ...t, ...boardPosition(t) }));
}
