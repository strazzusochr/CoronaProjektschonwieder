// Einstieg: Szene, Kamera, Auswahl, Kameraflüge, kompletter Spielablauf über den Regelkern.
// Views ändern nie den Spielstand – sie stellen ihn nur dar (Masterplan 3.1, Abschnitt 3).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWorld, latLonToVec3, GLOBE_RADIUS } from './render/world.js';
import { neighborsOf, CONTINENTS, territoryById } from './world/territories.js';
import {
  createGame, applyCommand, validateCommand, PHASES, computeReinforcements,
  mustTrade, findSet, setSetValue,
} from './rules/game.js';
import { aiTakeTurn } from './rules/ai.js';
import { saveToStorage, loadFromStorage, serialize, deserialize } from './rules/persistence.js';
import { createBoard3D } from './render/board3d.js';
import { setSoundEnabled, playDice, playDefend, playConquest, playPhase, playVictory } from './render/audio.js';
import { setAnimationsEnabled, animationsEnabled, defaultAnimationsPreference } from './render/effects.js';
import { createSoldier } from './render/figures.js';
import { colorFor } from './render/world.js';
import { biomeFor } from './render/biomes.js';
import { weatherModeFor } from './render/weather.js';
import { formatLogEntry, computeStats } from './render/history.js';
import { buildHelpHtml } from './render/help.js';
import { computeContinentStatus, formatContinentStatus } from './render/continentStatus.js';
import { battleOdds } from './render/odds.js';

const PHASE_LABELS = {
  [PHASES.SETUP_CLAIM]: 'Aufstellung: Gebiete beanspruchen (Klick auf neutrales Gebiet)',
  [PHASES.SETUP_PLACE]: 'Aufstellung: verbleibende Truppen setzen (Klick auf eigene Gebiete)',
  [PHASES.REINFORCE]: 'Verstärkung: Truppen setzen (Klick auf eigene Gebiete)',
  [PHASES.ATTACK]: 'Angriff: eigenes Gebiet, dann angrenzendes feindliches anklicken',
  [PHASES.FORTIFY]: 'Verlegen: eigenes Gebiet, dann verbündetes anklicken (1 Truppe)',
  [PHASES.GAME_OVER]: 'Partie beendet',
};

const PLAYER_NAMES = { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb' };
const PLAYER_HEX = { red: '#d8453c', blue: '#3c78d8', green: '#3f9d4f', yellow: '#d9a441', neutral: '#8a8f98' };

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
controls.minDistance = 3;
controls.maxDistance = 600;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;
let userIsInteracting = false;
let lastInteraction = 0;
renderer.domElement.addEventListener('pointerdown', () => { userIsInteracting = true; });
renderer.domElement.addEventListener('pointerup', () => {
  userIsInteracting = false;
  lastInteraction = performance.now();
});

scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x1a2330, 0.85));
const sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
sun.position.set(400, 200, 160);
scene.add(sun);

const world = buildWorld(scene);

setAnimationsEnabled(defaultAnimationsPreference());
$('chk-anim').checked = animationsEnabled();
$('chk-anim').addEventListener('change', (e) => setAnimationsEnabled(e.target.checked));
$('chk-sound').addEventListener('change', (e) => setSoundEnabled(e.target.checked));

const state = {
  game: null,
  selected: null,
  pendingAttackFrom: null,
  pendingFortifyFrom: null,
  flyAnimation: null,
  board3d: null,
  mapVisible: false,
};

const $ = (id) => document.getElementById(id);

function startGame(playerCount, seed) {
  const ids = ['red', 'blue', 'green', 'yellow'].slice(0, playerCount);
  state.game = createGame({ seed, playerIds: ids });
  state.selected = null;
  syncAll();
  toast(`Neue Partie gestartet (Seed ${seed}, ${playerCount} Spieler).`);
}

function syncAll() {
  const game = state.game;
  if (!game) return;
  for (const [id] of world.territoryNodes) {
    world.setTerritoryState(id, game.owners[id] ?? 'neutral', game.armies[id] ?? 0);
  }
  world.updateOverlay();
  world.highlight(state.selected, state.selected ? neighborsOf(state.selected) : []);
  if (state.board3d) state.board3d.draw(game, state.selected);
  updateHud();
  maybeRunAI();
}

function maybeRunAI() {
  const game = state.game;
  if (!game || game.winner) return;
  const aiEnabled = $('chk-ai').checked && game.playerIds.length >= 2;
  if (!aiEnabled || game.currentPlayer !== game.playerIds[1]) return;
  aiTakeTurn(game);
  syncAllAfterAI();
}

function syncAllAfterAI() {
  const game = state.game;
  for (const [id] of world.territoryNodes) {
    world.setTerritoryState(id, game.owners[id] ?? 'neutral', game.armies[id] ?? 0);
  }
  world.updateOverlay();
  if (state.board3d) state.board3d.draw(game, state.selected);
  updateHud();
  checkVictory();
}

function updateHud() {
  const game = state.game;
  if (!game) return;
  $('hud-phase').textContent = PHASE_LABELS[game.phase] ?? game.phase;
  $('hud-player').textContent = PLAYER_NAMES[game.currentPlayer] ?? game.currentPlayer;
  $('hud-player').style.color = PLAYER_HEX[game.currentPlayer] ?? '#fff';
  if (game.phase === PHASES.SETUP_CLAIM || game.phase === PHASES.SETUP_PLACE) {
    $('hud-pool-label').textContent = 'Unplatziert';
    $('hud-reserves').textContent = String(game.unplaced[game.currentPlayer] ?? 0);
  } else {
    $('hud-pool-label').textContent = 'Reserven';
    $('hud-reserves').textContent = String(game.reserves[game.currentPlayer] ?? 0);
  }
  const hand = game.players.find((p) => p.id === game.currentPlayer).cards;
  $('hud-cards').textContent = String(hand.length);
  $('btn-trade').classList.toggle('hidden', !(game.phase === PHASES.REINFORCE && findSet(hand)));
  renderCardsPanel(hand);
  renderHistory(game);
  renderContinents(game);
  if (game.phase === PHASES.REINFORCE) {
    const reinf = computeReinforcements(game, game.currentPlayer);
    $('hud-phase').textContent += ` (+${reinf.total})`;
  }
  if (game.phase === PHASES.REINFORCE && mustTrade(game, game.currentPlayer)) {
    $('hud-phase').textContent += ' · SATZ PFLICHT';
  }
}

function renderCardsPanel(hand) {
  const panel = $('cards-panel');
  if (!hand || hand.length === 0) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  const list = $('cards-list');
  list.innerHTML = '';
  for (const card of hand) {
    const el = document.createElement('span');
    el.className = 'card-chip';
    el.textContent = card.territory
      ? `${territoryById(card.territory).name} · ${card.symbol}`
      : `Joker`;
    list.appendChild(el);
  }
}

function renderHistory(game) {
  const stats = computeStats(game);
  const parts = [
    `Runde ${stats.turns}`,
    `${stats.territories[game.currentPlayer] ?? 0} Gebiete`,
    `${stats.attacks} Angriffe`,
    `${stats.conquests} Eroberungen`,
  ];
  $('history-stats').textContent = parts.join(' · ');
  const list = $('history-list');
  list.innerHTML = '';
  const entries = game.log.slice(-14).reverse();
  for (const entry of entries) {
    const text = formatLogEntry(entry);
    if (!text) continue;
    const el = document.createElement('div');
    el.className = 'history-entry';
    if (entry.player) el.style.borderLeftColor = PLAYER_HEX[entry.player] ?? '#3d5275';
    el.textContent = text;
    list.appendChild(el);
  }
}

function renderContinents(game) {
  const list = $('continents-list');
  list.innerHTML = '';
  for (const entry of computeContinentStatus(game.owners)) {
    const el = document.createElement('div');
    el.className = 'continent-entry';
    if (entry.owner) {
      el.classList.add('held');
      el.style.borderLeftColor = PLAYER_HEX[entry.owner] ?? '#3d5275';
    }
    el.textContent = formatContinentStatus(entry);
    list.appendChild(el);
  }
}

$('btn-replay').addEventListener('click', () => {
  if (!state.game) return;
  const json = serialize(state.game);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ww3-replay-seed${state.game.seed}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast('Replay heruntergeladen.');
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('click', (event) => {
  if (!state.game) return;
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(world.overlayMesh, false);
  const id = hits.length && hits[0].uv ? world.territoryAtUv(hits[0].uv) : null;
  if (!id) {
    select(null);
    return;
  }
  handleTerritoryClick(id);
});

function handleTerritoryClick(id) {
  const game = state.game;
  const owner = game.owners[id];
  const cur = game.currentPlayer;
  if (game.phase === PHASES.SETUP_CLAIM && owner === null) {
    tryApply({ type: 'CLAIM', territory: id });
    select(id);
    return;
  }
  if (game.phase === PHASES.SETUP_PLACE && owner === cur) {
    tryApply({ type: 'DEPLOY', territory: id, count: 1 });
    select(id);
    return;
  }
  if (game.phase === PHASES.REINFORCE && owner === cur) {
    tryApply({ type: 'DEPLOY', territory: id, count: 1 });
    select(id);
    return;
  }
  if (game.phase === PHASES.ATTACK && owner === cur && game.armies[id] >= 2) {
    state.pendingAttackFrom = id;
    select(id);
    return;
  }
  if (game.phase === PHASES.ATTACK && state.pendingAttackFrom
      && owner !== cur && neighborsOf(state.pendingAttackFrom).includes(id)) {
    const from = state.pendingAttackFrom;
    tryApply({
      type: 'ATTACK', from, to: id,
      dice: Math.min(3, game.armies[from] - 1),
      defendDice: Math.min(2, game.armies[id]),
      occupyWith: Math.max(Math.min(3, game.armies[from] - 1), Math.ceil(game.armies[from] / 2)),
    });
    state.pendingAttackFrom = from;
    return;
  }
  if (game.phase === PHASES.FORTIFY && owner === cur) {
    if (!state.pendingFortifyFrom) {
      state.pendingFortifyFrom = id;
      select(id);
      return;
    }
    if (state.pendingFortifyFrom !== id) {
      tryApply({ type: 'FORTIFY', from: state.pendingFortifyFrom, to: id, count: 1 });
      state.pendingFortifyFrom = null;
      return;
    }
  }
  select(id);
}

function tryApply(cmd) {
  const game = state.game;
  const check = validateCommand(game, cmd);
  if (!check.ok) {
    const hints = {
      'must-trade-set': 'Zuerst einen Kartensatz abgeben (Button „Satz abgeben“).',
      'empty-pool': 'Keine Truppen mehr verfügbar.',
      'already-fortified': 'Verlegen wurde in dieser Runde bereits genutzt.',
    };
    toast(hints[check.code] ?? `Ungültig: ${check.code}`);
    return false;
  }
  applyCommand(game, cmd);
  const last = game.log[game.log.length - 1];
  if (last.type === 'ATTACK') {
    playDice();
    if (last.conquered) {
      playConquest();
      conquestEffect(last.from, last.to);
    } else {
      playDefend();
    }
    if (animationsEnabled()) {
      flashTerritory(last.to);
      attackEffect(last.from, last.to);
    }
    toast(`Würfel ${last.attackRolls.join('/')} vs ${last.defendRolls.join('/')} · Verluste ${last.attackerLoss}/${last.defenderLoss}${last.conquered ? ' · EROBERT' : ''}${last.conquered ? ' · Karte gezogen' : ''}`);
  }
  if (last.type === 'ELIMINATED') toast(`${PLAYER_NAMES[last.player]} wurde ausgeschaltet!`);
  if (last.type === 'CARD_TERRITORY_BONUS') toast(`Karten-Bonus: +2 auf ${territoryById(last.territory).name}`);
  syncAll();
  checkVictory();
  return true;
}

function conquestEffect(from, to) {
  if (!animationsEnabled()) return;
  const fa = world.territoryNodes.get(from);
  const fb = world.territoryNodes.get(to);
  if (!fa || !fb) return;
  const color = colorFor(state.game.owners[to]);
  const va = fa.node.position.clone().normalize().multiplyScalar(GLOBE_RADIUS * 1.02);
  const vb = fb.node.position.clone().normalize().multiplyScalar(GLOBE_RADIUS * 1.02);
  const mid = va.clone().add(vb).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS * 1.1);
  const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
  const movers = [];
  for (let i = 0; i < 3; i++) {
    const soldier = createSoldier(color);
    soldier.scale.setScalar(1.4);
    scene.add(soldier);
    movers.push({ soldier, offset: i * 0.09 });
  }
  const start = performance.now();
  function step() {
    const t = (performance.now() - start) / 900;
    if (t >= 1) {
      for (const m of movers) scene.remove(m.soldier);
      return;
    }
    for (const m of movers) {
      const tt = Math.min(1, Math.max(0, t * 1.15 - m.offset));
      m.soldier.position.copy(curve.getPoint(tt));
      m.soldier.up.copy(m.soldier.position).normalize();
      m.soldier.lookAt(curve.getPoint(Math.min(1, tt + 0.02)));
    }
    requestAnimationFrame(step);
  }
  step();
}

function checkVictory() {
  const game = state.game;
  if (game && game.winner) {
    playVictory();
    $('victory-text').textContent = `Sieg: ${PLAYER_NAMES[game.winner] ?? game.winner}`;
    $('victory-sub').textContent = `Seed ${game.seed} · ${game.commands.length} Befehle · Replay-fähig`;
    $('victory-overlay').classList.remove('hidden');
  }
}

function select(id) {
  state.selected = id;
  const game = state.game;
  const neighborIds = id ? neighborsOf(id) : [];
  world.highlight(id, neighborIds);
  const panel = $('territory-info');
  if (!id) {
    panel.classList.add('hidden');
    return;
  }
  const t = territoryById(id);
  const continent = CONTINENTS[t.continent];
  const owner = game.owners[id];
  panel.classList.remove('hidden');
  $('t-name').textContent = t.name;
  $('t-continent').textContent = `${continent.name} · Kontinent-Bonus +${continent.bonus}`;
  $('t-owner').textContent = owner ? (PLAYER_NAMES[owner] ?? owner) : 'Neutral';
  $('t-owner').style.color = PLAYER_HEX[owner ?? 'neutral'];
  $('t-armies').textContent = String(game.armies[id] ?? 0);
  $('btn-immersive').disabled = false;
  const reinf = computeReinforcements(game, owner ?? game.currentPlayer);
  $('t-reinf').textContent = reinf.ownedContinents.includes(t.continent)
    ? `Kontinent gehalten (+${continent.bonus})` : '–';
  const neighborsEl = $('t-neighbors');
  neighborsEl.innerHTML = '';
  for (const n of neighborIds) {
    const btn = document.createElement('button');
    btn.className = 'neighbor-link';
    btn.textContent = `${territoryById(n).name} (${game.armies[n]})`;
    btn.dataset.id = n;
    neighborsEl.appendChild(btn);
  }
  const oddsEl = $('t-odds');
  oddsEl.innerHTML = '';
  const canAttack = owner === game.currentPlayer
    && game.phase === PHASES.ATTACK
    && (game.armies[id] ?? 0) >= 2;
  if (canAttack) {
    const lines = [];
    for (const n of neighborIds) {
      const defender = game.owners[n];
      if (!defender || defender === owner) continue;
      const odds = battleOdds((game.armies[id] ?? 0) - 1, game.armies[n] ?? 0);
      lines.push(
        `${territoryById(n).name}: ${Math.round(odds.conquerProb * 100)} % Eroberung · Ø −${odds.expectedAttackerLoss.toFixed(1)}`,
      );
    }
    oddsEl.textContent = lines.length ? lines.join(' · ') : '';
    oddsEl.classList.toggle('hidden', lines.length === 0);
  } else {
    oddsEl.classList.add('hidden');
  }
}

$('t-neighbors').addEventListener('click', (event) => {
  const id = event.target?.dataset?.id;
  if (id) {
    select(id);
    flyTo(id);
  }
});

$('btn-fly').addEventListener('click', () => {
  if (state.selected) flyTo(state.selected);
});
$('btn-immersive').addEventListener('click', () => {
  if (state.selected) flyToImmersive(state.selected);
});
$('btn-overview')?.addEventListener('click', flyToOverview);
$('btn-end-phase').addEventListener('click', () => {
  const game = state.game;
  if (!game) return;
  if (game.phase === PHASES.SETUP_PLACE && game.unplaced[game.currentPlayer] > 0) {
    toast('Zuerst alle Truppen platzieren.');
    return;
  }
  state.pendingAttackFrom = null;
  state.pendingFortifyFrom = null;
  playPhase();
  tryApply({ type: 'END_PHASE' });
});
$('btn-trade').addEventListener('click', () => {
  const game = state.game;
  const hand = game.players.find((p) => p.id === game.currentPlayer).cards;
  const set = findSet(hand);
  if (!set) {
    toast('Kein gültiger Satz auf der Hand.');
    return;
  }
  const value = setSetValue(game.tradedSets);
  tryApply({ type: 'TRADE_SET', cardIndexes: set });
  toast(`Satz abgegeben: +${value} Reserven.`);
});
$('chk-adjacency').addEventListener('change', (e) => world.setAdjacencyVisible(e.target.checked));
$('chk-labels').addEventListener('change', (e) => world.setLabelsVisible(e.target.checked));
$('chk-clouds').addEventListener('change', (e) => world.setCloudsVisible(e.target.checked));
$('chk-ai').addEventListener('change', () => syncAll());
$('btn-map').addEventListener('click', () => {
  state.mapVisible = !state.mapVisible;
  $('map-2d-container').classList.toggle('hidden', !state.mapVisible);
  if (state.mapVisible && !state.board3d) {
    state.board3d = createBoard3D($('map-2d-container'), {
      onSelect: (id) => { select(id); },
      daynightEnabled: () => $('chk-daynight').checked,
    });
  }
  if (state.board3d) state.board3d.draw(state.game, state.selected);
});
$('btn-save').addEventListener('click', () => {
  if (!state.game) return;
  const ok = saveToStorage(state.game);
  toast(ok ? 'Partie im Browser gespeichert.' : 'Speichern nicht möglich (kein localStorage).');
});
$('btn-load').addEventListener('click', () => {
  const loaded = loadFromStorage();
  if (!loaded) {
    toast('Kein gespeichertes Spiel gefunden.');
    return;
  }
  state.game = loaded;
  state.selected = null;
  $('setup-overlay').classList.add('hidden');
  syncAll();
  toast('Partie geladen.');
});
$('btn-new').addEventListener('click', () => $('setup-overlay').classList.remove('hidden'));
$('btn-again').addEventListener('click', () => {
  $('victory-overlay').classList.add('hidden');
  $('setup-overlay').classList.remove('hidden');
});
$('btn-start').addEventListener('click', () => {
  const count = Number($('sel-players').value);
  const seed = Number($('inp-seed').value) || 1;
  $('setup-overlay').classList.add('hidden');
  $('victory-overlay').classList.add('hidden');
  startGame(count, seed);
});
$('btn-continue').addEventListener('click', () => {
  const loaded = loadFromStorage();
  if (!loaded) {
    toast('Kein gespeichertes Spiel gefunden.');
    return;
  }
  state.game = loaded;
  state.selected = null;
  $('setup-overlay').classList.add('hidden');
  syncAll();
  toast('Partie geladen.');
});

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
  const mat = new THREE.LineBasicMaterial({ color: 0xff7043, transparent: true, opacity: 0.95 });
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
  animateCamera(target.clone().normalize().multiplyScalar(GLOBE_RADIUS + dist), target);
}

function flyToImmersive(id) {
  const t = territoryById(id);
  const surface = latLonToVec3(t.lat, t.lon, GLOBE_RADIUS);
  const normal = surface.clone().normalize();
  const eye = surface.clone().add(normal.clone().multiplyScalar(5.5));
  const east = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
  if (!Number.isFinite(east.x) || east.lengthSq() < 0.01) {
    east.set(1, 0, 0);
  }
  const lookAhead = surface.clone().add(east.multiplyScalar(14)).normalize().multiplyScalar(GLOBE_RADIUS);
  animateCamera(eye, lookAhead);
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

let toastTimer = null;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function toggleHelp() {
  const overlay = $('help-overlay');
  const showing = overlay.classList.toggle('hidden') === false;
  if (showing) $('help-content').innerHTML = buildHelpHtml();
}

$('btn-help').addEventListener('click', toggleHelp);
$('btn-help-close').addEventListener('click', toggleHelp);

// Tastatursteuerung (Barrierefreiheit): funktioniert nicht in Eingabefeldern.
window.addEventListener('keydown', (event) => {
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  switch (event.key.toLowerCase()) {
    case 'e':
    case 'enter':
      $('btn-end-phase').click();
      break;
    case 'k':
      $('btn-trade').click();
      break;
    case 'm':
      $('btn-map').click();
      break;
    case 'h':
      toggleHelp();
      break;
    case 's':
      if (!event.ctrlKey && !event.metaKey) $('btn-save').click();
      break;
    case 'l':
      $('btn-load').click();
      break;
    case 'n':
      $('btn-new').click();
      break;
    case 'i':
      if (state.selected) flyToImmersive(state.selected);
      break;
    case 'escape':
      if (!$('help-overlay').classList.contains('hidden')) {
        toggleHelp();
      } else if (state.selected) {
        state.pendingAttackFrom = null;
        state.pendingFortifyFrom = null;
        select(null);
      } else {
        flyToOverview();
      }
      break;
    case '+':
    case '=':
      controls.dollyIn(0.85);
      break;
    case '-':
      controls.dollyOut(0.85);
      break;
    default:
      return;
  }
  event.preventDefault();
});

let lastFrameNow = null;
function loop(now) {
  requestAnimationFrame(loop);
  stepFlyAnimation(now);
  const zoomedOut = camera.position.length() > GLOBE_RADIUS * 1.7;
  const idle = !userIsInteracting && (performance.now() - lastInteraction > 2500);
  controls.autoRotate = animationsEnabled() && zoomedOut && idle && !state.flyAnimation;
  controls.update();
  world.updateAnimations(animationsEnabled() ? now / 1000 : 0);
  if ($('chk-daynight').checked) {
    const angle = (now / 1000) * 0.03;
    sun.position.set(Math.cos(angle) * 420, 140, Math.sin(angle) * 420);
  } else {
    sun.position.set(400, 200, 160);
  }
  const dt = lastFrameNow === null ? 0.016 : Math.min(0.05, (now - lastFrameNow) / 1000);
  lastFrameNow = now;
  const weatherActive = animationsEnabled()
    && state.selected
    && camera.position.length() < GLOBE_RADIUS * 1.35;
  world.setWeatherFocus(weatherActive ? state.selected : null);
  world.updateWeather(weatherActive ? weatherModeFor(biomeFor(state.selected)) : 'none', dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);

// Welt-Aufbau abgeschlossen: Ladebildschirm ausblenden.
document.getElementById('loading-overlay')?.classList.add('hidden');
