// Wetter-Effekte (Phase 3): Biomabhängige Partikel über dem fokussierten Gebiet.
// Reine Präsentation – ohne Einfluss auf Regeln, Zustand oder KI.
import * as THREE from 'three';

export const WEATHER_MODES = ['none', 'rain', 'snow', 'dust'];

const MODE_FOR_BIOME = {
  eis: 'snow',
  taiga: 'snow',
  gebirge: 'snow',
  laubwald: 'rain',
  mediterran: 'rain',
  dschungel: 'rain',
  insel: 'rain',
  wueste: 'dust',
  steppe: 'none',
  savanne: 'none',
};

export function weatherModeFor(biomeId) {
  return MODE_FOR_BIOME[biomeId] ?? 'none';
}

const STYLE = {
  rain: { color: 0x9fc4e8, size: 0.16, opacity: 0.55 },
  snow: { color: 0xffffff, size: 0.26, opacity: 0.85 },
  dust: { color: 0xc9a86a, size: 0.3, opacity: 0.5 },
};

export function createWeather({ count = 420, spread = 20, height = 16 } = {}) {
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff, size: 0.22, transparent: true, opacity: 0.7, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  points.frustumCulled = false;

  let mode = 'none';
  let frame = 0;

  function scatter() {
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = Math.random() * height;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  function setMode(next) {
    if (!WEATHER_MODES.includes(next)) next = 'none';
    if (next === mode) return;
    mode = next;
    points.visible = mode !== 'none';
    if (mode !== 'none') {
      const style = STYLE[mode];
      material.color.setHex(style.color);
      material.size = style.size;
      material.opacity = style.opacity;
      scatter();
    }
  }

  function update(dt) {
    if (mode === 'none') return;
    for (let i = 0; i < count; i++) {
      if (mode === 'dust') {
        positions[i * 3] += dt * 2.4;
        if (positions[i * 3] > spread / 2) positions[i * 3] = -spread / 2;
        positions[i * 3 + 1] += dt * Math.sin(frame * 0.07 + i) * 0.5;
        if (positions[i * 3 + 1] < 0) positions[i * 3 + 1] = height;
        if (positions[i * 3 + 1] > height) positions[i * 3 + 1] = 0;
      } else {
        positions[i * 3 + 1] -= dt * (mode === 'rain' ? 13 : 2.4);
        if (mode === 'snow') positions[i * 3] += dt * Math.sin(frame * 0.12 + i) * 0.7;
        if (positions[i * 3 + 1] < 0) {
          positions[i * 3 + 1] = height;
          positions[i * 3] = (Math.random() - 0.5) * spread;
          positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
        }
      }
    }
    frame += 1;
    geometry.attributes.position.needsUpdate = true;
  }

  return {
    points,
    setMode,
    update,
    get mode() {
      return mode;
    },
  };
}
