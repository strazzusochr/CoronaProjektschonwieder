// Einstieg: Szene, Kamera, Auswahl, Kameraflüge und Anbindung des Minimal-Regelkerns.
// Views ändern nie den Spielstand – sie stellen ihn nur dar (Masterplan 3.1, Abschnitt 3).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWorld, latLonToVec3, colorFor, GLOBE_RADIUS } from './render/world.js';
import { neighborsOf, CONTINENTS, territoryById } from './world/territories.js';
import { createGame, applyCommand, validateCommand, PHASES } from './rules/game.js';

const PHASE_LABELS = {
  [PHASES.DEPLOY]: 'Aufstellung (Klick: beanspruchen / 1 Truppe setzen)',
  [PHASES.ATTACK]: 'Angriff (eigenes Gebiet, dann angrenzendes feindliches anklicken)',
  [PHASES.FORTIFY]: 'Verlegen (eigenes Gebiet, dann verbündetes anklicken – 1 Truppe)',
  [PHASES.GAME_OVER]: 'Partie beendet',
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070c);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 5000);
camera.position.set(0, 90, 260);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.getElementById('app').appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 8;
controls.maxDistance = 600;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;
renderer.domElement.addEventListener('pointerdown', () => {
  userIsInteracting = true;
});
renderer.domElement.addEventListener('pointerup', () => {
  userIsInteracting = false;
  lastInteraction = performance.now();
});
let userIsInteracting = false;
let lastInteraction = 0;

scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a2330, 0.85));
const sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
sun.position.set(400, 200, 160);
scene.add(sun);

const world = buildWorld(scene);

const game = createGame({ seed: 20240117, playerIds: ['red', 'blue'] });
seedOpeningPosition();

function seedOpeningPosition() {
  const ids = [...world.territoryNodes.keys()];
  let i = 0;
  for (const id of ids) {
    const owner = game.playerIds[i % 2];
    applyCommand(game, { type: 'CLAIM', territory: id });
    applyCommand(game, { type: 'DEPLOY', territory: id, count: 1 + ((i * 7) % 5) });
    i++;
  }
  syncWorldFromRules();
}

function syncWorldFromRules() {
  for (const [id] of world.territoryNodes) {
    world.setTerritoryState(id, game.owners[id] ?? 'neutral', game.armies[id] ?? 0);
  }
  updateHud();
}

const state = {
  selected: null,
  pendingAttackFrom: null,
  pendingFortifyFrom: null,
  flyAnimation: null,
};

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('click', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const patches = [...world.territoryNodes.values()].map((n) => n.patch);
  const hits = raycaster.intersectObjects(patches, false);
  if (!hits.length) {
    select(null);
    return;
  }
  const id = hits[0].object.userData.territoryId;
  handleTerritoryClick(id);
});

function handleTerritoryClick(id) {
  const owners = game.owners[id];
  if (game.phase === PHASES.DEPLOY) {
    if (owners === null && game.reserves[game.currentPlayer] > 0) {
      applyCommand(game, { type: 'CLAIM', territory: id });
      syncWorldFromRules();
      select(id);
      return;
    }
    if (owners === game.currentPlayer && game.reserves[game.currentPlayer] > 0) {
      applyCommand(game, { type: 'DEPLOY', territory: id, count: 1 });
      syncWorldFromRules();
      select(id);
      return;
    }
  }
  if (game.phase === PHASES.ATTACK && owners === game.currentPlayer && (game.armies[id] ?? 0) >= 2) {
    state.pendingAttackFrom = id;
    select(id);
    return;
  }
  if (game.phase === PHASES.ATTACK && state.pendingAttackFrom
      && owners !== game.currentPlayer
      && neighborsOf(state.pendingAttackFrom).includes(id)) {
    tryAttack(state.pendingAttackFrom, id);
    return;
  }
  if (game.phase === PHASES.FORTIFY && owners === game.currentPlayer) {
    if (!state.pendingFortifyFrom) {
      state.pendingFortifyFrom = id;
      select(id);
      return;
    }
    if (state.pendingFortifyFrom !== id) {
      tryFortify(state.pendingFortifyFrom, id);
      return;
    }
  }
  select(id);
}

function tryAttack(from, to) {
  const cmd = {
    type: 'ATTACK', from, to,
    dice: Math.min(3, game.armies[from] - 1),
    defendDice: game.owners[to] !== null ? Math.min(2, game.armies[to]) : 0,
    occupyWith: 1,
  };
  if (!validateCommand(game, cmd).ok) {
    toast('Ungültiger Angriff.');
    return;
  }
  applyCommand(game, cmd);
  syncWorldFromRules();
  flashTerritory(to);
  attackEffect(from, to);
  const last = game.log[game.log.length - 1];
  toast(`Würfel: ${last.attackRolls.join('/')} gegen ${last.defendRolls.join('/') || '–'} · Verluste: ${last.attackerLoss}/${last.defenderLoss}${last.conquered ? ' · EROBERT' : ''}`);
  state.pendingAttackFrom = from;
  if (game.phase === PHASES.GAME_OVER) toast(`Sieg: ${game.winner}`);
}

function tryFortify(from, to) {
  const cmd = { type: 'FORTIFY', from, to, count: 1 };
  if (!validateCommand(game, cmd).ok) {
    toast('Verlegen nicht möglich (nur über eigene, verbundene Gebiete).');
    return;
  }
  applyCommand(game, cmd);
  syncWorldFromRules();
  state.pendingFortifyFrom = null;
}

function select(id) {
  state.selected = id;
  const neighborIds = id ? neighborsOf(id) : [];
  world.highlight(id, neighborIds);
  const panel = document.getElementById('territory-info');
  if (!id) {
    panel.classList.add('hidden');
    return;
  }
  const t = territoryById(id);
  const continent = CONTINENTS[t.continent];
  const owner = game.owners[id];
  panel.classList.remove('hidden');
  document.getElementById('t-name').textContent = t.name;
  document.getElementById('t-continent').textContent = `${continent.name} · Bonus +${continent.bonus}`;
  const ownerLabel = owner ? (owner === 'red' ? 'Rote Fraktion' : 'Blaue Fraktion') : 'Neutral';
  document.getElementById('t-owner').textContent = ownerLabel;
  document.getElementById('t-owner').style.color = `#${colorFor(owner).toString(16).padStart(6, '0')}`;
  document.getElementById('t-armies').textContent = String(game.armies[id] ?? 0);
  const neighborsEl = document.getElementById('t-neighbors');
  neighborsEl.innerHTML = '';
  for (const n of neighborIds) {
    const btn = document.createElement('button');
    btn.className = 'neighbor-link';
    btn.textContent = territoryById(n).name;
    btn.dataset.id = n;
    neighborsEl.appendChild(btn);
  }
}

document.getElementById('t-neighbors').addEventListener('click', (event) => {
  const id = event.target?.dataset?.id;
  if (id) {
    select(id);
    flyTo(id);
  }
});

document.getElementById('btn-fly').addEventListener('click', () => {
  if (state.selected) flyTo(state.selected);
});
document.getElementById('btn-overview').addEventListener('click', flyToOverview);
document.getElementById('btn-end-phase').addEventListener('click', () => {
  applyCommand(game, { type: 'END_PHASE' });
  state.pendingAttackFrom = null;
  state.pendingFortifyFrom = null;
  if (game.phase === PHASES.DEPLOY && game.reserves[game.currentPlayer] <= 0) {
    applyCommand(game, { type: 'END_PHASE' });
  }
  syncWorldFromRules();
  toast(`Phase: ${game.phase} · am Zug: ${game.currentPlayer === 'red' ? 'Rot' : 'Blau'}`);
});
document.getElementById('chk-adjacency').addEventListener('change', (e) => world.setAdjacencyVisible(e.target.checked));
document.getElementById('chk-labels').addEventListener('change', (e) => world.setLabelsVisible(e.target.checked));
document.getElementById('chk-clouds').addEventListener('change', (e) => world.setCloudsVisible(e.target.checked));

function flashTerritory(id) {
  const node = world.territoryNodes.get(id);
  if (!node) return;
  const start = performance.now();
  const originalScale = node.ring.scale.x;
  function step() {
    const t = (performance.now() - start) / 500;
    if (t >= 1) {
      node.ring.scale.setScalar(originalScale);
      return;
    }
    node.ring.scale.setScalar(originalScale + Math.sin(t * Math.PI) * 0.35);
    requestAnimationFrame(step);
  }
  step();
}

function attackEffect(from, to) {
  const fa = world.territoryNodes.get(from);
  const fb = world.territoryNodes.get(to);
  if (!fa || !fb) return;
  const va = fa.node.position.clone().normalize().multiplyScalar(GLOBE_RADIUS * 1.01);
  const vb = fb.node.position.clone().normalize().multiplyScalar(GLOBE_RADIUS * 1.01);
  const mid = va.clone().add(vb).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS * 1.12);
  const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
  const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(40));
  const mat = new THREE.LineBasicMaterial({
    color: 0xff7043, transparent: true, opacity: 0.95, linewidth: 2,
  });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  const start = performance.now();
  function step() {
    const t = (performance.now() - start) / 700;
    if (t >= 1) {
      scene.remove(line);
      geo.dispose();
      mat.dispose();
      return;
    }
    mat.opacity = 0.95 * (1 - t);
    requestAnimationFrame(step);
  }
  step();
}

function flyTo(id) {
  const t = territoryById(id);
  const target = latLonToVec3(t.lat, t.lon, GLOBE_RADIUS);
  const rDeg = (t.r * Math.PI) / 180 * GLOBE_RADIUS;
  const dist = Math.max(14, rDeg * 4.2);
  const eye = target.clone().normalize().multiplyScalar(GLOBE_RADIUS + dist);
  animateCamera(eye, target);
}

function flyToOverview() {
  animateCamera(new THREE.Vector3(0, 90, 260), new THREE.Vector3(0, 0, 0));
}

function animateCamera(eye, target) {
  state.flyAnimation = {
    fromEye: camera.position.clone(),
    toEye: eye,
    fromTarget: controls.target.clone(),
    toTarget: target,
    start: performance.now(),
    duration: 1100,
  };
}

function stepFlyAnimation(now) {
  const fly = state.flyAnimation;
  if (!fly) return;
  const raw = Math.min(1, (now - fly.start) / fly.duration);
  const ease = raw < 0.5 ? 2 * raw * raw : 1 - ((-2 * raw + 2) ** 2) / 2;
  camera.position.lerpVectors(fly.fromEye, fly.toEye, ease);
  controls.target.lerpVectors(fly.fromTarget, fly.toTarget, ease);
  if (raw >= 1) state.flyAnimation = null;
}

function updateHud() {
  document.getElementById('hud-phase').textContent = PHASE_LABELS[game.phase] ?? game.phase;
  document.getElementById('hud-player').textContent = game.currentPlayer === 'red' ? 'Rote Fraktion' : 'Blaue Fraktion';
  document.getElementById('hud-reserves').textContent = String(game.reserves[game.currentPlayer] ?? 0);
}

let toastTimer = null;
function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function loop(now) {
  requestAnimationFrame(loop);
  stepFlyAnimation(now);
  const zoomedOut = camera.position.length() > GLOBE_RADIUS * 1.7;
  const idle = !userIsInteracting && (performance.now() - lastInteraction > 2500);
  controls.autoRotate = zoomedOut && idle && !state.flyAnimation;
  controls.update();
  world.updateAnimations(now / 1000);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

syncWorldFromRules();
toast('Blaupause-Welt geladen: 42 Gebiete, 6 Kontinente. Klicke ein Gebiet an.');
