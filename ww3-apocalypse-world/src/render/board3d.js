// 3D-Spielwelt im Monopoly-Plus-Stil (Referenz LbyvtfIu0YQ): abnehmbares Tisch-Brett
// mit kleinen Häusern auf jeder Gebietsplatte (Anzahl = Truppen), Besitzfarbe als
// Platten- und Kantenfarbe, Tag/Nacht-Zyklus mit leuchtenden Fenstern und Laternen,
// Kamera-Schwenk. Liest denselben Spielstand wie der Globus und ändert ihn nie.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TERRITORIES, CONNECTIONS } from '../world/territories.js';
import { boardPosition, buildingsFor, tileRadius, BOARD_W, BOARD_H } from './boardLayout.js';

const PLAYER_HEX = {
  red: 0xd8453c, blue: 0x3c78d8, green: 0x3f9d4f, yellow: 0xd9a441, neutral: 0x8a8f98,
};
const DAY_SKY = new THREE.Color(0x7795b8);
const NIGHT_SKY = new THREE.Color(0x0a0e15);
const DAY_LENGTH = 90;

function drawTextOnCanvas(ctx, text, color = '#e8ecf2') {
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(5,8,14,0.9)';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 32);
}

function makeTextSprite(text, worldHeight = 2, color = '#e8ecf2') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  drawTextOnCanvas(ctx, text, color);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(worldHeight * 4, worldHeight, 1);
  return { sprite, canvas, ctx };
}

export function createBoard3D(container, { onSelect, daynightEnabled } = {}) {
  const W = 1000;
  const H = 520;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.width = 'min(92vw, 1000px)';
  renderer.domElement.style.height = 'auto';
  renderer.domElement.id = 'board-3d';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = DAY_SKY.clone();
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 2000);
  camera.position.set(0, 150, 115);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 60;
  controls.maxDistance = 340;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.55;

  const ambient = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.2);
  sun.position.set(60, 160, 40);
  scene.add(sun);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_W + 26, 4, BOARD_H + 26),
    new THREE.MeshStandardMaterial({ color: 0x2a1f14, roughness: 0.9 }),
  );
  table.position.y = -2.4;
  scene.add(table);
  const ocean = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_W + 2, 2, BOARD_H + 2),
    new THREE.MeshStandardMaterial({ color: 0x1c3a5e, roughness: 0.55 }),
  );
  ocean.position.y = -1;
  scene.add(ocean);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe6ddc8, roughness: 0.8, emissive: 0xffb45e, emissiveIntensity: 0,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8a4a3c, roughness: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d0, emissive: 0xffd9a0, emissiveIntensity: 0,
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x30384a, roughness: 0.6 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const roofGeo = new THREE.ConeGeometry(0.62, 0.45, 4);

  const tiles = new Map();
  for (const t of TERRITORIES) {
    const { x, z } = boardPosition(t);
    const r = tileRadius(t);
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.userData.territoryId = t.id;
    scene.add(group);

    const plate = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: 0x24303f, roughness: 0.6 }));
    plate.scale.set(r * 2, 0.35, r * 2);
    plate.position.y = 0.175;
    group.add(plate);

    const bar = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.45 }));
    bar.scale.set(r * 1.7, 0.14, 0.5);
    bar.position.set(0, 0.42, r - 0.25);
    group.add(bar);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.35, 0.09, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    ring.position.y = 0.08;
    group.add(ring);

    const cluster = new THREE.Group();
    group.add(cluster);

    const label = makeTextSprite(t.name, 1.7);
    label.sprite.position.set(0, 2.6, 0);
    group.add(label.sprite);
    const count = makeTextSprite('0', 2.1, '#ffffff');
    count.sprite.position.set(0, 4.2, 0);
    group.add(count.sprite);

    tiles.set(t.id, { group, plate, bar, ring, cluster, label, count, r, tR: t.r, lastArmies: null });
  }

  const connectionLines = [];
  const defaultConnColor = new THREE.Color(0xc8dcf0);
  const activeConnColor = new THREE.Color(0xffd166);
  for (const [a, b] of CONNECTIONS) {
    const pa = boardPosition(TERRITORIES.find((t) => t.id === a));
    const pb = boardPosition(TERRITORIES.find((t) => t.id === b));
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(pa.x, 0.45, pa.z),
      new THREE.Vector3(pb.x, 0.45, pb.z),
    ]);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: defaultConnColor.clone(), transparent: true, opacity: 0.3 }));
    scene.add(line);
    connectionLines.push({ a, b, line });
  }

  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * Math.PI * 2;
    const lx = Math.cos(ang) * (BOARD_W / 2 + 8);
    const lz = Math.sin(ang) * (BOARD_H / 2 + 8);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4, 8), poleMat);
    pole.position.set(lx, 2, lz);
    scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), lampMat);
    bulb.position.set(lx, 4.3, lz);
    scene.add(bulb);
  }

  function rebuildCluster(tile, armies) {
    tile.cluster.clear();
    for (const p of buildingsFor({ id: tile.group.userData.territoryId, r: tile.tR }, armies)) {
      const body = new THREE.Mesh(unitBox, wallMat);
      body.scale.set(p.w, p.h, p.w);
      body.position.set(p.dx, 0.35 + p.h / 2, p.dz);
      tile.cluster.add(body);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.scale.set(p.w / 0.62, 1, p.w / 0.62);
      roof.position.set(p.dx, 0.35 + p.h + 0.22, p.dz);
      roof.rotation.y = Math.PI / 4;
      tile.cluster.add(roof);
    }
  }

  function draw(game, selectedId) {
    for (const t of TERRITORIES) {
      const tile = tiles.get(t.id);
      const owner = game.owners[t.id];
      const armies = game.armies[t.id] ?? 0;
      const selected = t.id === selectedId;
      tile.bar.material.color.setHex(PLAYER_HEX[owner ?? 'neutral'] ?? 0x8a8f98);
      tile.plate.material.color.setHex(owner ? (PLAYER_HEX[owner] ?? 0x24303f) : 0x24303f);
      tile.ring.visible = selected;
      if (tile.lastArmies !== armies) {
        tile.lastArmies = armies;
        rebuildCluster(tile, armies);
        const top = tile.cluster.children.length
          ? Math.max(...tile.cluster.children.filter((c) => c.geometry === unitBox).map((c) => c.position.y + c.scale.y / 2))
          : 0.35;
        tile.label.sprite.position.y = top + 1.3;
        tile.count.sprite.position.y = top + 2.9;
      }
      drawTextOnCanvas(tile.count.ctx, String(armies), '#ffffff');
      tile.count.sprite.material.map.needsUpdate = true;
    }
    for (const { a, b, line } of connectionLines) {
      const active = selectedId && (a === selectedId || b === selectedId);
      line.material.color.copy(active ? activeConnColor : defaultConnColor);
      line.material.opacity = active ? 0.95 : 0.3;
    }
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  renderer.domElement.addEventListener('click', (event) => {
    if (!onSelect) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const meshes = [];
    for (const tile of tiles.values()) meshes.push(tile.plate, tile.bar, ...tile.cluster.children);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj && obj.userData.territoryId === undefined) obj = obj.parent;
      if (obj) onSelect(obj.userData.territoryId);
    }
  });

  let running = true;
  function loop(now) {
    if (running) requestAnimationFrame(loop);
    if (container.classList.contains('hidden')) return;
    const cycle = daynightEnabled?.() ?? true;
    const nf = cycle ? 0.5 + 0.5 * Math.cos((now / 1000 / DAY_LENGTH) * Math.PI * 2) : 0;
    scene.background.copy(NIGHT_SKY).lerp(DAY_SKY, 1 - nf);
    sun.intensity = 0.25 + 1.0 * (1 - nf);
    ambient.intensity = 0.35 + 0.4 * (1 - nf);
    sun.position.set(Math.cos((now / 1000 / DAY_LENGTH) * Math.PI * 2) * 160, 40 + 120 * (1 - nf), 60);
    wallMat.emissiveIntensity = nf * 0.85;
    lampMat.emissiveIntensity = nf;
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  return {
    draw,
    domElement: renderer.domElement,
    dispose() {
      running = false;
      renderer.dispose();
    },
  };
}
