// Der 3D-Weltaufbau: Globus, 42 Gebietsflecken, Verbindungen, Städte, Figuren, Labels.
// Alle Zustände, die hier dargestellt werden, stammen aus dem Regelkern (game.js).
import * as THREE from 'three';
import { TERRITORIES, CONNECTIONS, CONTINENTS, territoryById } from '../world/territories.js';
import { createEarthCanvas, buildTexture, createCloudTexture } from './earthTexture.js';
import { createSoldier, layoutFormation, createBanner, animateFigures } from './figures.js';
import { createCityCluster } from './cities.js';
import { biomeColors } from './biomes.js';
import { createTerritoryRaster } from './territoryRaster.js';
import { TERRITORIES as ALL_TERRITORIES } from '../world/territories.js';
import { createWeather } from './weather.js';

export const GLOBE_RADIUS = 100;

export function latLonToVec3(lat, lon, radius = GLOBE_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export const PLAYER_COLORS = {
  neutral: 0x8a8f98,
  red: 0xd8453c,
  blue: 0x3c78d8,
  green: 0x3f9d4f,
  yellow: 0xd9a441,
};

export function colorFor(owner) {
  return PLAYER_COLORS[owner] ?? PLAYER_COLORS.neutral;
}

function makeLabelTexture(title, subText, accentCss) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8,12,18,0.82)';
  roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 28);
  ctx.fill();
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 8;
  roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 28);
  ctx.stroke();
  ctx.fillStyle = '#e8ecf2';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(truncate(title, 18), canvas.width / 2, 78);
  ctx.fillStyle = accentCss;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(subText, canvas.width / 2, 150);
  const tex = buildTexture(canvas);
  return tex;
}

function truncate(s, n) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function buildWorld(scene) {
  const world = {
    territoryNodes: new Map(),
    connectionLines: [],
    figureGroups: [],
    seaRoutes: [],
    ships: [],
    cloudMesh: null,
    highlightId: null,
    highlightNeighbors: [],
    setTerritoryState,
    highlight,
    setAdjacencyVisible,
    setLabelsVisible,
    setCloudsVisible,
    updateAnimations,
    updateOverlay,
    territoryAtUv,
    setWeatherFocus,
    updateWeather,
    disposeAll,
  };

  buildGlobe(scene);
  buildStars(scene);
  buildClouds(scene);
  buildTerritories(scene);
  buildConnections(scene);
  buildTerritoryOverlay(scene);

  const weather = createWeather();
  scene.add(weather.points);
  let weatherFocusId = null;

  world.setWeatherFocus = (territoryId) => {
    weatherFocusId = territoryId;
    if (!territoryId) {
      weather.points.visible = false;
      weather.setMode('none');
      return;
    }
    const node = world.territoryNodes.get(territoryId);
    if (!node) return;
    weather.points.position.copy(node.node.position).normalize().multiplyScalar(GLOBE_RADIUS * 1.004);
    const normal = weather.points.position.clone().normalize();
    weather.points.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  };

  world.updateWeather = (mode, dt) => {
    weather.setMode(mode);
    if (mode !== 'none') weather.update(dt);
  };

  function buildGlobe(sceneRef) {
    const earthCanvas = createEarthCanvas();
    const earthTex = buildTexture(earthCanvas);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS, 96, 64),
      new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.95, metalness: 0.0 }),
    );
    sceneRef.add(globe);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.045, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x3a6ea8, transparent: true, opacity: 0.16, side: THREE.BackSide }),
    );
    sceneRef.add(glow);
  }

  function buildStars(sceneRef) {
    const count = 1600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(1400 + Math.random() * 400);
      positions.set([v.x, v.y, v.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sceneRef.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9fb3c8, size: 2.2, sizeAttenuation: false })));
  }

  function buildClouds(sceneRef) {
    const tex = createCloudTexture();
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.015, 64, 48),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 }),
    );
    clouds.rotation.y = 0;
    sceneRef.add(clouds);
    world.cloudMesh = clouds;
  }

  function buildTerritoryOverlay(sceneRef) {
    const raster = createTerritoryRaster(2048, 1024);
    world.raster = raster;
    const canvas = document.createElement('canvas');
    canvas.width = raster.width;
    canvas.height = raster.height;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(raster.width, raster.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const overlay = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.002, 96, 64),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
    );
    overlay.renderOrder = 1;
    sceneRef.add(overlay);
    world.overlayMesh = overlay;

    function updateOverlay() {
      const neighborSet = new Set(world.highlightNeighbors);
      const selected = world.highlightId;
      const table = new Array(ALL_TERRITORIES.length);
      for (let idx = 0; idx < ALL_TERRITORIES.length; idx++) {
        const node = world.territoryNodes.get(ALL_TERRITORIES[idx].id);
        if (!node) continue;
        const owned = node.owner && node.owner !== 'neutral';
        const c = new THREE.Color(owned ? colorFor(node.owner) : biomeColors(node.id).ground);
        if (owned) c.lerp(new THREE.Color(biomeColors(node.id).ground), 0.38);
        if (node.id === selected) c.lerp(new THREE.Color(0xffffff), 0.45);
        else if (neighborSet.has(node.id)) c.lerp(new THREE.Color(0xffffff), 0.2);
        table[idx] = [(c.r * 255) | 0, (c.g * 255) | 0, (c.b * 255) | 0];
      }
      const data = imageData.data;
      const { labels, borders } = world.raster;
      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        if (!l) continue;
        const o = i * 4;
        if (borders[i]) {
          data[o] = 14; data[o + 1] = 18; data[o + 2] = 24; data[o + 3] = 235;
        } else {
          const cc = table[l - 1];
          data[o] = cc[0]; data[o + 1] = cc[1]; data[o + 2] = cc[2]; data[o + 3] = 205;
        }
      }
      ctx.putImageData(imageData, 0, 0);
      texture.needsUpdate = true;
    }

    function territoryAtUv(uv) {
      const px = Math.min(raster.width - 1, Math.max(0, Math.floor(uv.x * raster.width)));
      const py = Math.min(raster.height - 1, Math.max(0, Math.floor((1 - uv.y) * raster.height)));
      const l = raster.labels[py * raster.width + px];
      return l ? ALL_TERRITORIES[l - 1].id : null;
    }

    world.updateOverlay = updateOverlay;
    world.territoryAtUv = territoryAtUv;
  }

  function patchRadiusDeg(t) {
    return (t.r * Math.PI) / 180 * GLOBE_RADIUS;
  }

  function buildTerritories(sceneRef) {
    for (const t of TERRITORIES) {
      const rDeg = patchRadiusDeg(t);
      const node = new THREE.Group();
      const center = latLonToVec3(t.lat, t.lon, GLOBE_RADIUS * 1.003);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rDeg * 0.24, rDeg * 0.32, 40),
        new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
      );

      node.position.copy(center);
      node.lookAt(center.clone().multiplyScalar(2));
      node.add(ring);

      const label = makeSprite(t, 0);
      label.position.set(0, 0, rDeg * 0.9 + 2.2);
      node.add(label);

      const city = createCityCluster(t.continent, hash(t.id));
      city.rotation.x = -Math.PI / 2;
      city.position.set(0, 0.4, -rDeg * 0.25);
      city.scale.setScalar(Math.max(0.55, rDeg / 9));
      node.add(city);

      const figures = new THREE.Group();
      figures.position.set(0, 0.4, rDeg * 0.35);
      node.add(figures);

      sceneRef.add(node);
      world.territoryNodes.set(t.id, {
        id: t.id, node, ring, label, figures, city,
        territory: t, owner: null, armies: 0, selected: false,
      });
    }
  }

  function hash(str) {
    let h = 7;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h) + 1;
  }

  function makeSprite(t, armies) {
    const continent = CONTINENTS[t.continent];
    const tex = makeLabelTexture(t.name, String(armies), `#${continent.color.toString(16).padStart(6, '0')}`);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    const rDeg = patchRadiusDeg(t);
    sprite.scale.set(Math.max(16, rDeg * 1.7), Math.max(6, rDeg * 1.7 * 0.375), 1);
    return sprite;
  }

  function buildConnections(sceneRef) {
    for (const [a, b, kind] of CONNECTIONS) {
      const ta = territoryById(a);
      const tb = territoryById(b);
      const lift = kind === 'sea' ? 1.05 : 1.012;
      const va = latLonToVec3(ta.lat, ta.lon, GLOBE_RADIUS * lift);
      const vb = latLonToVec3(tb.lat, tb.lon, GLOBE_RADIUS * lift);
      const mid = va.clone().add(vb).multiplyScalar(0.5);
      const arcLift = kind === 'sea' ? 1.16 : 1.06;
      mid.normalize().multiplyScalar(GLOBE_RADIUS * arcLift);
      const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
      const mat = kind === 'sea'
        ? new THREE.LineDashedMaterial({ color: 0x6fb3e0, transparent: true, opacity: 0.5, dashSize: 2.4, gapSize: 1.8 })
        : new THREE.LineBasicMaterial({ color: 0x93a7bb, transparent: true, opacity: 0.35 });
      const line = new THREE.Line(geo, mat);
      if (kind === 'sea') line.computeLineDistances();
      line.userData = { from: a, to: b, kind: kind ?? 'land' };
      sceneRef.add(line);
      world.connectionLines.push(line);
      if (kind === 'sea') world.seaRoutes.push(curve);
    }
    buildShips(sceneRef);
  }

  function buildShips(sceneRef) {
    const hullGeo = new THREE.ConeGeometry(0.55, 1.8, 5);
    hullGeo.rotateX(Math.PI / 2);
    const sailGeo = new THREE.PlaneGeometry(0.9, 1.1);
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.9 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, side: THREE.DoubleSide, roughness: 0.8 });
    world.seaRoutes.forEach((curve, i) => {
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat);
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.y = 0.8;
      ship.add(hull, sail);
      ship.scale.setScalar(0.9);
      sceneRef.add(ship);
      world.ships.push({ ship, curve, offset: (i * 0.37) % 1, speed: 0.02 + (i % 5) * 0.006 });
    });
  }

  function setTerritoryState(id, owner, armies) {
    const node = world.territoryNodes.get(id);
    if (!node) return;
    node.owner = owner;
    node.armies = armies;
    const color = colorFor(owner);
    const owned = owner && owner !== 'neutral';
    node.ring.material.color.setHex(owned ? color : 0xdfe6ee);

    node.node.remove(node.label);
    node.label.material.map.dispose();
    node.label.material.dispose();
    node.label = makeSprite(node.territory, armies);
    node.label.position.set(0, 0, patchRadiusDeg(node.territory) * 0.9 + 2.2);
    node.node.add(node.label);

    rebuildFigures(node, color);
  }

  function rebuildFigures(node, color) {
    for (const child of [...node.figures.children]) {
      node.figures.remove(child);
      child.traverse?.((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    const shown = Math.min(node.armies, 12);
    const spacing = Math.max(1.1, patchRadiusDeg(node.territory) / 5);
    const spots = layoutFormation(shown, spacing);
    spots.forEach(([x, z], i) => {
      const soldier = createSoldier(color);
      soldier.position.set(x, 0, z);
      soldier.rotation.y = Math.PI + (i % 2 ? 0.1 : -0.1);
      soldier.userData = { phase: i * 1.7, baseY: 0, baseRot: soldier.rotation.y };
      node.figures.add(soldier);
      world.figureGroups.push(soldier);
    });
    if (shown > 0) {
      const banner = createBanner(color);
      banner.position.set(spots[0][0] - spacing, 0, 0);
      banner.scale.setScalar(Math.max(0.6, patchRadiusDeg(node.territory) / 8));
      banner.userData = { phase: 2.3, baseY: 0, baseRot: 0 };
      node.figures.add(banner);
      world.figureGroups.push(banner);
    }
  }

  function highlight(id, neighborIds = []) {
    world.highlightId = id;
    world.highlightNeighbors = neighborIds;
    for (const [tid, node] of world.territoryNodes) {
      node.ring.material.opacity = tid === id ? 1 : neighborIds.includes(tid) ? 0.9 : 0.55;
    }
    for (const line of world.connectionLines) {
      const active = id && (line.userData.from === id || line.userData.to === id);
      line.material.opacity = active ? 0.95 : line.userData.kind === 'sea' ? 0.5 : 0.35;
    }
    updateOverlay();
  }

  function setAdjacencyVisible(visible) {
    for (const line of world.connectionLines) line.visible = visible;
  }

  function setLabelsVisible(visible) {
    for (const node of world.territoryNodes.values()) node.label.visible = visible;
  }

  function setCloudsVisible(visible) {
    world.cloudMesh.visible = visible;
  }

  function updateAnimations(time) {
    animateFigures(world.figureGroups, time);
    if (world.cloudMesh) world.cloudMesh.rotation.y = Math.PI + time * 0.004;
    for (const { ship, curve, offset, speed } of world.ships) {
      const t = (offset + time * speed) % 1;
      const pos = curve.getPointAt(Math.min(0.98, Math.max(0.02, t)));
      const ahead = curve.getPointAt(Math.min(1, t + 0.01));
      ship.position.copy(pos);
      ship.lookAt(ahead);
    }
  }

  function disposeAll() {
    for (const node of world.territoryNodes.values()) {
      node.ring.geometry.dispose();
      node.ring.material.dispose();
    }
  }

  return world;
}
