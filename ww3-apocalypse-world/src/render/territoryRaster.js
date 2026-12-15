// Sphärische Voronoi-Partition der Landmassen: Jeder Landpixel wird dem nächstgelegenen
// der 42 Gebietsanker zugeordnet (Great-Circle-Distanz über Einheitsvektoren). Ergebnis:
// zusammenhängende, geografisch plausible Gebietsregionen auf dem Globus.
// Reine Mathematik ohne DOM/THREE – node-testbar.
import { LANDMASSES } from './coastlines.js';
import { TERRITORIES } from '../world/territories.js';

function pointInPolygon(lon, lat, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > lat) !== (yj > lat)) {
      const xCross = ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
      if (lon < xCross) inside = !inside;
    }
  }
  return inside;
}

export function buildLandMask(width, height) {
  const bboxes = LANDMASSES.map((poly) => {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const [lon, lat] of poly) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
    return { minLon, maxLon, minLat, maxLat };
  });

  const mask = new Uint8Array(width * height);
  for (let py = 0; py < height; py++) {
    const lat = 90 - ((py + 0.5) / height) * 180;
    for (let px = 0; px < width; px++) {
      const lon = ((px + 0.5) / width) * 360 - 180;
      for (let k = 0; k < LANDMASSES.length; k++) {
        const b = bboxes[k];
        if (lon < b.minLon || lon > b.maxLon || lat < b.minLat || lat > b.maxLat) continue;
        if (pointInPolygon(lon, lat, LANDMASSES[k])) {
          mask[py * width + px] = 1;
          break;
        }
      }
    }
  }
  return mask;
}

const D2R = Math.PI / 180;

function anchorVectors() {
  return TERRITORIES.map((t) => {
    const latR = t.lat * D2R;
    const lonR = t.lon * D2R;
    return {
      x: -Math.cos(latR) * Math.cos(lonR),
      y: Math.sin(latR),
      z: Math.cos(latR) * Math.sin(lonR),
    };
  });
}

export function buildTerritoryLabels(width, height, landMask) {
  const anchors = anchorVectors();
  const n = anchors.length;
  // Pro Anker und Spalte vorberechnen: -x*cos(lon) + z*sin(lon)
  const colTerm = new Float32Array(n * width);
  for (let a = 0; a < n; a++) {
    for (let px = 0; px < width; px++) {
      const lonR = ((px + 0.5) / width) * 2 * Math.PI - Math.PI;
      colTerm[a * width + px] = -anchors[a].x * Math.cos(lonR) + anchors[a].z * Math.sin(lonR);
    }
  }

  const labels = new Uint8Array(width * height);
  for (let py = 0; py < height; py++) {
    const latR = (90 - ((py + 0.5) / height) * 180) * D2R;
    const cosLat = Math.cos(latR);
    const sinLat = Math.sin(latR);
    for (let px = 0; px < width; px++) {
      const i = py * width + px;
      if (!landMask[i]) continue;
      let best = 0;
      let bestDot = -Infinity;
      for (let a = 0; a < n; a++) {
        const dot = cosLat * colTerm[a * width + px] + anchors[a].y * sinLat;
        if (dot > bestDot) {
          bestDot = dot;
          best = a;
        }
      }
      labels[i] = best + 1;
    }
  }
  return labels;
}

export function markBorders(labels, width, height) {
  const borders = new Uint8Array(width * height);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const i = py * width + px;
      const l = labels[i];
      if (!l) continue;
      const right = labels[py * width + ((px + 1) % width)];
      const down = py + 1 < height ? labels[(py + 1) * width + px] : 0;
      const left = labels[py * width + ((px - 1 + width) % width)];
      const up = py > 0 ? labels[(py - 1) * width + px] : 0;
      if ((right && right !== l) || (down && down !== l) || (left && left !== l) || (up && up !== l)) {
        borders[i] = 1;
      }
    }
  }
  return borders;
}

export function createTerritoryRaster(width = 2048, height = 1024) {
  const landMask = buildLandMask(width, height);
  const labels = buildTerritoryLabels(width, height, landMask);
  const borders = markBorders(labels, width, height);
  return { width, height, landMask, labels, borders };
}
