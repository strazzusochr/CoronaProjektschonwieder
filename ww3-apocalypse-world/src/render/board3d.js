// 3D-Brettübersicht („alles in 3D“): abnehmbares Tisch-Brett im Monopoly-Plus-Stil –
// extrudierte Gebietsplatten mit Besitzfarben, Truppenhöhe, Namens- und Zahlen-Labels,
// Verbindungen als Linien. Liest denselben Spielstand wie die 3D-Welt und ändert ihn nie.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TERRITORIES, CONNECTIONS } from '../world/territories.js';
import { boardPosition, BOARD_W, BOARD_H } from './boardLayout.js';

const PLAYER_HEX = {
  red: 0xd8453c, blue: 0x3c78d8, green: 0x3f9d4f, yellow: 0xd9a441, neutral: 0x8a8f98,
};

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
  return { sprite, canvas, ctx, worldHeight };
}

export function createBoard3D(container, { onSelect } = {}) {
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
  scene.background = new THREE.Color(0x0a0e15);
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 2000);
  camera.position.set(0, 150, 115);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 60;
  controls.maxDistance = 340;

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(60, 160, 40);
  scene.add(dir);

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

  const tiles = new Map();
  const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
  for (const t of TERRITORIES) {
    const { x, z } = boardPosition(t);
    const radius = 1.2 + t.r * 0.16;
    const mesh = new THREE.Mesh(unitCylinder, new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.5 }));
    mesh.position.set(x, 0.5, z);
    mesh.scale.set(radius, 1, radius);
    mesh.userData.territoryId = t.id;
    scene.add(mesh);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.07, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    ring.position.set(x, 0, z);
    scene.add(ring);
    const label = makeTextSprite(t.name, 1.7);
    label.sprite.position.set(x, 2.6, z);
    scene.add(label.sprite);
    const count = makeTextSprite('0', 2.1, '#ffffff');
    count.sprite.position.set(x, 4.2, z);
    scene.add(count.sprite);
    tiles.set(t.id, { mesh, ring, label, count, radius });
  }

  const connectionLines = [];
  const defaultConnColor = new THREE.Color(0xc8dcf0);
  const activeConnColor = new THREE.Color(0xffd166);
  for (const [a, b] of CONNECTIONS) {
    const pa = boardPosition(TERRITORIES.find((t) => t.id === a));
    const pb = boardPosition(TERRITORIES.find((t) => t.id === b));
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(pa.x, 0.15, pa.z),
      new THREE.Vector3(pb.x, 0.15, pb.z),
    ]);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: defaultConnColor.clone(), transparent: true, opacity: 0.35 }));
    scene.add(line);
    connectionLines.push({ a, b, line });
  }

  function draw(game, selectedId) {
    for (const t of TERRITORIES) {
      const tile = tiles.get(t.id);
      const owner = game.owners[t.id];
      const armies = game.armies[t.id] ?? 0;
      const selected = t.id === selectedId;
      const h = 0.8 + Math.min(armies, 20) * 0.14;
      tile.mesh.material.color.setHex(PLAYER_HEX[owner ?? 'neutral'] ?? 0x8a8f98);
      tile.mesh.scale.set(tile.radius, h, tile.radius);
      tile.mesh.position.y = h / 2;
      tile.ring.visible = selected;
      tile.ring.scale.set(tile.radius * 1.25, tile.radius * 1.25, 1);
      tile.ring.position.y = h + 0.06;
      tile.label.sprite.position.y = h + 1.5;
      tile.count.sprite.position.y = h + 3.1;
      drawTextOnCanvas(tile.count.ctx, String(armies), '#ffffff');
      tile.count.sprite.material.map.needsUpdate = true;
    }
    for (const { a, b, line } of connectionLines) {
      const active = selectedId && (a === selectedId || b === selectedId);
      line.material.color.copy(active ? activeConnColor : defaultConnColor);
      line.material.opacity = active ? 0.95 : 0.35;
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
    const hits = raycaster.intersectObjects([...tiles.values()].map((t) => t.mesh), false);
    if (hits.length) onSelect(hits[0].object.userData.territoryId);
  });

  let running = true;
  function loop() {
    if (running) requestAnimationFrame(loop);
    if (container.classList.contains('hidden')) return;
    controls.update();
    renderer.render(scene, camera);
  }
  loop();

  return {
    draw,
    domElement: renderer.domElement,
    dispose() {
      running = false;
      renderer.dispose();
    },
  };
}
