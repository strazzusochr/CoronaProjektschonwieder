// Strategische 2D-Übersicht (Hilfsansicht, Masterplan 3.1 Abschnitt 2). Liest denselben
// Spielstand wie die 3D-Welt und ändert ihn nie.
import { TERRITORIES, CONNECTIONS, CONTINENTS } from '../world/territories.js';
import { createEarthCanvas } from './earthTexture.js';

export function createMap2D(container, { onSelect } = {}) {
  const canvas = document.createElement('canvas');
  canvas.id = 'map-2d';
  const W = 1280;
  const H = 640;
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = 'min(92vw, 1100px)';
  canvas.style.height = 'auto';
  const ctx = canvas.getContext('2d');

  const bg = createEarthCanvas(2048, 1024);
  ctx.drawImage(bg, 0, 0, W, H);

  const px = (t) => [((t.lon + 180) / 360) * W, ((90 - t.lat) / 180) * H];

  function draw(state, selectedId) {
    ctx.drawImage(bg, 0, 0, W, H);
    for (const [a, b, kind] of CONNECTIONS) {
      const ta = TERRITORIES.find((t) => t.id === a);
      const tb = TERRITORIES.find((t) => t.id === b);
      const [x1, y1] = px(ta);
      const [x2, y2] = px(tb);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.setLineDash(kind === 'sea' ? [6, 5] : []);
      ctx.strokeStyle = selectedId && (a === selectedId || b === selectedId) ? '#ffd166' : 'rgba(200,220,240,0.35)';
      ctx.lineWidth = selectedId && (a === selectedId || b === selectedId) ? 3 : 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const t of TERRITORIES) {
      const [x, y] = px(t);
      const owner = state.owners[t.id];
      const color = owner === null ? '#8a8f98' : owner === 'red' ? '#d8453c' : owner === 'blue' ? '#3c78d8' : '#8a8f98';
      const selected = t.id === selectedId;
      ctx.beginPath();
      ctx.arc(x, y, selected ? 13 : 9, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(10,14,20,0.8)';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(state.armies[t.id] ?? 0), x, y + 4);
      ctx.fillStyle = 'rgba(232,236,242,0.85)';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(t.name, x, y + 24);
    }
  }

  canvas.addEventListener('click', (event) => {
    if (!onSelect) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const mx = (event.clientX - rect.left) * scaleX;
    const my = (event.clientY - rect.top) * scaleY;
    let best = null;
    let bestDist = Infinity;
    for (const t of TERRITORIES) {
      const [x, y] = px(t);
      const d = (x - mx) ** 2 + (y - my) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (best && bestDist < 40 ** 2) onSelect(best.id);
  });

  container.appendChild(canvas);
  return { canvas, draw };
}
