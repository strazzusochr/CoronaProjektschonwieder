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

export function tileRadius(t) {
  return 1.2 + (t.r ?? 8) * 0.16;
}

function hashSeed(str) {
  let h = 2166136261;
  for (const c of str) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministische Häuser-Cluster (Monopoly-Plus-Look): bis zu 12 kleine Gebäude
// in gestaffelten Ringen auf der Platte, Größe/Höhe variieren pro Gebiet.
export function buildingsFor(t, armies) {
  const count = Math.max(0, Math.min(armies ?? 0, 12));
  const rand = mulberry32(hashSeed(t.id));
  const r = tileRadius(t);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const ring = Math.floor(i / 5);
    const idx = i % 5;
    const ang = (idx / 5) * Math.PI * 2 + ring * (Math.PI / 5) + (rand() - 0.5) * 0.2;
    const dist = r * (0.36 + 0.2 * ring);
    out.push({
      dx: Math.cos(ang) * dist,
      dz: Math.sin(ang) * dist,
      w: 0.35 + rand() * 0.25,
      h: 0.7 + rand() * 1.3 + (i === 0 ? 0.6 : 0),
    });
  }
  return out;
}

export function boardTerritories() {
  return TERRITORIES.map((t) => ({ ...t, ...boardPosition(t) }));
}
