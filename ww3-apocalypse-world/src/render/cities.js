// Prozedurale Siedlungen mit kontinentspezifischer Architektur (Phase-3-Blueprint).
// Wiederverwendbare Assets in Stil-Varianten; ersetzt die finale, individuell gebaute
// Architektur nicht, macht die Regionen aber visuell unterscheidbar.
import * as THREE from 'three';

const STYLES = {
  northAmerica: { wall: 0x9aa0a8, roof: 0x4a5158, accent: 0xd8453c, spires: true },
  southAmerica: { wall: 0xc9a179, roof: 0x9c5a3c, accent: 0xcf5f9a, spires: true },
  europe: { wall: 0xb8ab94, roof: 0x8a3d2e, accent: 0x6fa8dc, spires: true },
  africa: { wall: 0xd3b98a, roof: 0x9a7b4f, accent: 0xb5834b, spires: false },
  asia: { wall: 0x8f7f74, roof: 0x5e3a34, accent: 0xd9a441, spires: true },
  australia: { wall: 0xb0a58f, roof: 0x6f7d6a, accent: 0x9d7fd4, spires: false },
};

export function createCityCluster(continentId, seed = 1) {
  const style = STYLES[continentId] ?? STYLES.europe;
  const group = new THREE.Group();
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const wallMat = new THREE.MeshStandardMaterial({ color: style.wall, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: style.roof, roughness: 0.9 });
  const accentMat = new THREE.MeshStandardMaterial({ color: style.accent, roughness: 0.5 });

  const buildings = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < buildings; i++) {
    const w = 0.5 + rand() * 0.7;
    const d = 0.5 + rand() * 0.7;
    const h = 0.4 + rand() * (i === 0 ? 1.6 : 0.9);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    box.position.set((rand() - 0.5) * 5, h / 2, (rand() - 0.5) * 5);
    box.rotation.y = rand() * Math.PI;
    box.castShadow = true;
    group.add(box);

    let roof;
    if (continentId === 'asia') {
      roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.95, 0.35 + rand() * 0.25, 4), roofMat);
      roof.scale.set(1, 1, 0.55);
    } else {
      roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 0.4 + rand() * 0.3, 4), roofMat);
    }
    roof.position.copy(box.position);
    roof.position.y = box.position.y + h / 2 + roof.geometry.parameters.height / 2;
    roof.rotation.y = box.rotation.y + Math.PI / 4;
    group.add(roof);

    if (i === 0 && style.spires) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 6), accentMat);
      spire.position.set(roof.position.x, roof.position.y + 0.6, roof.position.z);
      group.add(spire);
    }
    if (i === 1 && !style.spires) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), accentMat);
      dome.position.copy(box.position);
      dome.position.y = box.position.y + h / 2;
      group.add(dome);
    }
  }
  return group;
}
