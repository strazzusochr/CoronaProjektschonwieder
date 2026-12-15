// Erzeugt die Erd-Textur (Equirectangular) mit Ozean, Landmassen, Eis und feiner Schattierung.
import { LANDMASSES } from './coastlines.js';

export function createEarthCanvas(width = 4096, height = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#0b1d33');
  ocean.addColorStop(0.5, '#123a5c');
  ocean.addColorStop(1, '#0b1d33');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  const px = (lon, lat) => [((lon + 180) / 360) * width, ((90 - lat) / 180) * height];

  // Tiefen-Variation im Ozean
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 20 + Math.random() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(20,70,110,0.10)');
    g.addColorStop(1, 'rgba(20,70,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Landmassen
  for (const poly of LANDMASSES) {
    ctx.beginPath();
    poly.forEach(([lon, lat], i) => {
      const [x, y] = px(lon, lat);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#33452f';
    ctx.fill();
    ctx.strokeStyle = '#1c2a1a';
    ctx.lineWidth = Math.max(2, width / 1200);
    ctx.stroke();
  }

  // Terrain-Noise auf dem Land (grünlich-braune Flecken für Biom-Variation)
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 6 + Math.random() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = Math.random() < 0.5;
    g.addColorStop(0, warm ? 'rgba(122,102,60,0.20)' : 'rgba(70,110,64,0.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Polkappen
  for (const cap of [{ lat: 78, dir: -1 }, { lat: -66, dir: 1 }]) {
    ctx.beginPath();
    const yStart = ((90 - cap.lat) / 180) * height;
    if (cap.dir < 0) {
      ctx.rect(0, 0, width, yStart);
    } else {
      ctx.rect(0, yStart, width, height - yStart);
    }
    ctx.fillStyle = 'rgba(225,235,245,0.85)';
    ctx.fill();
  }

  return canvas;
}

import * as THREE from 'three';

export function buildTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCloudTexture(width = 2048, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const rx = 30 + Math.random() * 130;
    const ry = rx * (0.3 + Math.random() * 0.4);
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(255,255,255,${0.10 + Math.random() * 0.16})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return buildTexture(canvas);
}
