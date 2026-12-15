// Prozedurale Siedlungen: Gebäudecluster als Platzhalter für die regionale 3D-Darstellung.
// Blueprint: wiederverwendbare Assets; ersetzt die gebietsspezifische Architektur aus Phase 3.
import * as THREE from 'three';

export function createCityCluster(color, seed = 1) {
  const group = new THREE.Group();
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x54483d, roughness: 0.9 });
  const accentMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });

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

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 0.4 + rand() * 0.3, 4), roofMat);
    roof.position.copy(box.position);
    roof.position.y = box.position.y + h / 2 + roof.geometry.parameters.height / 2;
    roof.rotation.y = box.rotation.y + Math.PI / 4;
    group.add(roof);

    if (i === 0) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 6), accentMat);
      spire.position.set(roof.position.x, roof.position.y + 0.6, roof.position.z);
      group.add(spire);
    }
  }
  return group;
}
