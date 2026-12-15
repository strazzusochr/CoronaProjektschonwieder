// Low-Poly-Figuren: Soldaten-Trupps und Banner pro Gebiet. Reine Darstellung –
// Anzahl/Truppenstärke kommt immer aus dem Regelkern (Masterplan 3.1, Abschnitt 3).
import * as THREE from 'three';

const SOLDIER_MATERIALS = new Map();

function soldierMaterials(color) {
  if (!SOLDIER_MATERIALS.has(color)) {
    SOLDIER_MATERIALS.set(color, {
      body: new THREE.MeshStandardMaterial({ color: 0x3d4048, roughness: 0.8 }),
      accent: new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xc9a17e, roughness: 0.9 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.9 }),
    });
  }
  return SOLDIER_MATERIALS.get(color);
}

export function createSoldier(color) {
  const m = soldierMaterials(color);
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.62, 8), m.body);
  body.position.y = 0.45;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.2, 8), m.accent);
  chest.position.y = 0.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), m.skin);
  head.position.y = 0.88;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.accent);
  helmet.position.y = 0.9;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), m.dark);
  backpack.position.set(0, 0.55, -0.16);
  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.55), m.dark);
  rifle.position.set(0.2, 0.55, 0.1);
  rifle.rotation.x = 0.5;

  for (const mesh of [body, chest, head, helmet, backpack, rifle]) mesh.castShadow = true;
  g.add(body, chest, head, helmet, backpack, rifle);
  return g;
}

export function layoutFormation(count, spacing) {
  const positions = [];
  if (count <= 0) return positions;
  if (count === 1) return [[0, 0]];
  const cols = Math.ceil(Math.sqrt(count));
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    positions.push([(c - (cols - 1) / 2) * spacing, r * spacing]);
  }
  return positions;
}

export function createBanner(color) {
  const m = soldierMaterials(color);
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), m.dark);
  pole.position.y = 1.1;
  const flagGeo = new THREE.PlaneGeometry(1.0, 0.6, 8, 4);
  flagGeo.translate(0.5, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: 0.7,
  }));
  flag.position.y = 1.85;
  flag.castShadow = true;
  g.add(pole, flag);
  g.userData.flag = flag;
  return g;
}

export function animateFigures(figureGroups, time) {
  for (const g of figureGroups) {
    const phase = g.userData.phase ?? 0;
    g.position.y = (g.userData.baseY ?? 0) + Math.sin(time * 1.6 + phase) * 0.035;
    g.rotation.y = (g.userData.baseRot ?? 0) + Math.sin(time * 0.8 + phase) * 0.05;
    const flag = g.userData.flag;
    if (flag) {
      const pos = flag.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(time * 5 + x * 4 + phase) * 0.06 * Math.max(0, x));
      }
      pos.needsUpdate = true;
    }
  }
}
