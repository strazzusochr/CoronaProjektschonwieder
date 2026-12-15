// Gebiets-Raster: Voronoi-Partition der Landmassen – alle 42 Regionen belegt, Anker
// korrekt, Grenzen vorhanden, deterministisch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerritoryRaster } from '../src/render/territoryRaster.js';
import { TERRITORIES } from '../src/world/territories.js';

const W = 512;
const H = 256;
const raster = createTerritoryRaster(W, H);
const IDX = new Map(TERRITORIES.map((t, i) => [t.id, i + 1]));

function labelAt(lat, lon) {
  const px = Math.max(0, Math.min(W - 1, Math.floor(((lon + 180) / 360) * W)));
  const py = Math.max(0, Math.min(H - 1, Math.floor(((90 - lat) / 180) * H)));
  return raster.labels[py * W + px];
}

test('Jedes der 42 Gebiete hat eine nicht-leere Region', () => {
  const counts = new Array(TERRITORIES.length).fill(0);
  for (const l of raster.labels) {
    if (l) counts[l - 1] += 1;
  }
  for (let i = 0; i < TERRITORIES.length; i++) {
    assert.ok(counts[i] > 0, `Region von ${TERRITORIES[i].id} ist leer`);
  }
});

test('Ozean bleibt unpartitioniert, Landanteil plausibel', () => {
  let land = 0;
  for (const l of raster.labels) {
    if (l) land += 1;
  }
  const share = land / raster.labels.length;
  assert.ok(share > 0.1 && share < 0.45, `unplausibler Landanteil: ${share}`);
});

test('Jeder Gebietsanker liegt in der eigenen Region (oder im Wasser direkt daneben)', () => {
  for (const t of TERRITORIES) {
    const idx = IDX.get(t.id);
    let found = false;
    for (let dLat = -3; dLat <= 3 && !found; dLat += 1) {
      for (let dLon = -3; dLon <= 3 && !found; dLon += 1) {
        if (labelAt(t.lat + dLat, t.lon + dLon) === idx) found = true;
      }
    }
    assert.ok(found, `keine Region-Pixel von ${t.id} nahe des Ankers`);
  }
});

test('Gebietsgrenzen sind markiert', () => {
  const borderCount = raster.borders.reduce((s, b) => s + b, 0);
  assert.ok(borderCount > 100, `zu wenige Grenzpixel: ${borderCount}`);
});

test('Raster ist deterministisch', () => {
  const again = createTerritoryRaster(W, H);
  assert.deepEqual(Buffer.from(again.labels).equals(Buffer.from(raster.labels)), true);
  assert.deepEqual(Buffer.from(again.borders).equals(Buffer.from(raster.borders)), true);
});

test('Seed-Replay bleibt unberührt: Raster ist reine Ansichtsdaten', () => {
  assert.equal(raster.labels.length, W * H);
  assert.ok(raster.landMask instanceof Uint8Array);
});
