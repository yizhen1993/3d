import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadNormalizedAnimal } from './modelLoader.js';
import { buildPondArena, createSnackMesh, ARENA_RADIUS } from './world.js';
import { sfx } from './audio.js';

const ANIMALS = {
  cat: {
    id: 'cat',
    name: 'Cute Cat',
    url: '/models/cute_cat.glb',
    approxBytes: 6813736,
    favorite: 'fish',
    favoriteLabel: 'Golden Fish (+2)',
    color: '#fbbf24',
    speed: 9.6,
    jumpVel: 10.5,
  },
  kappa: {
    id: 'kappa',
    name: 'Kappa',
    url: '/models/kappa.glb',
    approxBytes: 38632544,
    favorite: 'cucumber',
    favoriteLabel: 'Fresh Cucumber (+2)',
    color: '#4ade80',
    speed: 9.4,
    jumpVel: 10.8,
  },
};

const ROUND_DURATION = 60;
const MAX_SNACKS = 9;
const DASH_COOLDOWN = 2.2;
const DASH_DURATION = 0.24;
const COMBO_WINDOW = 3.5;

// DOM references
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const loadingLabel = document.getElementById('loading-label');
const titleScreen = document.getElementById('title-screen');
const resultsScreen = document.getElementById('results-screen');
const hud = document.getElementById('hud');
const touchControls = document.getElementById('touch-controls');
const floatingLayer = document.getElementById('floating-layer');

const btnPlayCat = document.getElementById('btn-play-cat');
const btnPlayKappa = document.getElementById('btn-play-kappa');
const btnStart = document.getElementById('btn-start');
const btnMute = document.getElementById('btn-mute');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnSwitchAnimal = document.getElementById('btn-switch-animal');
const btnJump = document.getElementById('btn-jump');
const btnDash = document.getElementById('btn-dash');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');

const playerNameEl = document.getElementById('hud-player-name');
const playerScoreEl = document.getElementById('hud-player-score');
const rivalNameEl = document.getElementById('hud-rival-name');
const rivalScoreEl = document.getElementById('hud-rival-score');
const timerEl = document.getElementById('hud-timer');
const comboBadgeEl = document.getElementById('combo-badge');
const dashFillEl = document.getElementById('dash-fill');

const resWinnerEl = document.getElementById('results-winner');
const resSubtitleEl = document.getElementById('results-subtitle');
const resPlayerScoreEl = document.getElementById('res-player-score');
const resRivalScoreEl = document.getElementById('res-rival-score');
const resPlayerLabelEl = document.getElementById('res-player-label');
const resRivalLabelEl = document.getElementById('res-rival-label');
const resBestComboEl = document.getElementById('res-best-combo');
const resBoopsEl = document.getElementById('res-boops');

// Renderer & Scene
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc7e8f9, 0.009);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);
camera.position.set(0, 12, 17);

const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x365314, 0.85);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfffbeb, 2.1);
sun.position.set(16, 26, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -18;
sun.shadow.camera.right = 18;
sun.shadow.camera.top = 18;
sun.shadow.camera.bottom = -18;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 65;
sun.shadow.bias = -0.0004;
scene.add(sun);

const world = buildPondArena(scene);

// Game State
const loadedAssets = {};
let selectedId = 'cat';
let gameState = 'loading'; // 'loading' | 'menu' | 'playing' | 'gameover'
let timeLeft = ROUND_DURATION;
let player = null;
let rival = null;
let snacks = [];
let particles = [];
let snackSpawnTimer = 0;

// Input State
const keys = new Set();
const joyVec = { x: 0, z: 0 };

function createFighterState(id, isPlayer) {
  const cfg = ANIMALS[id];
  const root = new THREE.Group();
  const modelClone = loadedAssets[id].group.clone(true);
  root.add(modelClone);

  // Colored ground aura ring to distinguish Player vs Rival cleanly
  const ringGeo = new THREE.RingGeometry(0.9, 1.08, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0x38bdf8 : 0xf43f5e,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(ringGeo, ringMat);
  auraRing.position.y = 0.03;
  root.add(auraRing);

  scene.add(root);

  return {
    id,
    cfg,
    isPlayer,
    root,
    mesh: modelClone,
    x: isPlayer ? -3.2 : 3.2,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: isPlayer ? Math.PI * 0.5 : -Math.PI * 0.5,
    grounded: true,
    dashTimer: 0,
    dashCooldown: 0,
    boopImmunity: 0,
    stunTimer: 0,
    squash: 1,
    hopPhase: 0,
    spinTimer: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    boops: 0,
    aiTarget: null,
    aiRetargetTimer: 0,
  };
}

function clearActorsAndSnacks() {
  if (player) {
    scene.remove(player.root);
    player = null;
  }
  if (rival) {
    scene.remove(rival.root);
    rival = null;
  }
  snacks.forEach((s) => scene.remove(s.mesh));
  snacks = [];
  particles.forEach((p) => scene.remove(p.mesh));
  particles = [];
  floatingLayer.innerHTML = '';
}

function setupMenuShowcase() {
  clearActorsAndSnacks();
  player = createFighterState(selectedId, true);
  rival = createFighterState(selectedId === 'cat' ? 'kappa' : 'cat', false);
  player.root.position.set(-2.6, 0, 0.8);
  player.root.rotation.y = 0.35;
  rival.root.position.set(2.6, 0, 0.8);
  rival.root.rotation.y = -0.35;
}

function startRound() {
  sfx.ensureContext();
  clearActorsAndSnacks();

  const rivalId = selectedId === 'cat' ? 'kappa' : 'cat';
  player = createFighterState(selectedId, true);
  rival = createFighterState(rivalId, false);

  player.x = -3.8;
  player.z = 1.2;
  rival.x = 3.8;
  rival.z = -1.2;

  timeLeft = ROUND_DURATION;
  snackSpawnTimer = 0;

  for (let i = 0; i < MAX_SNACKS; i++) {
    spawnSnack(i === 0 ? 'star' : undefined);
  }

  playerNameEl.textContent = `YOU · ${player.cfg.name}`;
  rivalNameEl.textContent = `RIVAL · ${rival.cfg.name}`;
  updateHUD();

  titleScreen.hidden = true;
  resultsScreen.hidden = true;
  hud.hidden = false;
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820) {
    touchControls.hidden = false;
  }

  gameState = 'playing';
}

function spawnSnack(forcedType) {
  let type = forcedType;
  if (!type) {
    const r = Math.random();
    if (r < 0.42) type = 'fish';
    else if (r < 0.84) type = 'cucumber';
    else type = 'star';
  }

  let sx = 0;
  let sz = 0;
  for (let attempt = 0; attempt < 15; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.8 + Math.random() * (ARENA_RADIUS - 3.0);
    sx = Math.cos(angle) * dist;
    sz = Math.sin(angle) * dist;

    const hitsObstacle = world.obstacles.some((o) => Math.hypot(sx - o.x, sz - o.z) < o.radius + 1.0);
    if (!hitsObstacle) break;
  }

  const mesh = createSnackMesh(type);
  mesh.position.set(sx, 0.55, sz);
  scene.add(mesh);

  snacks.push({
    type,
    x: sx,
    z: sz,
    mesh,
    phase: Math.random() * Math.PI * 2,
  });
}

function spawnParticles(x, y, z, color, count = 10, speed = 5.5) {
  const geo = new THREE.SphereGeometry(0.12, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.65) * speed;
    particles.push({
      mesh,
      vx: Math.cos(angle) * spd,
      vy: 2.2 + Math.random() * 4.5,
      vz: Math.sin(angle) * spd,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      geo,
      mat,
    });
  }
}

function showFloatingText(worldX, worldY, worldZ, text, color = '#fde047') {
  const pos = new THREE.Vector3(worldX, worldY, worldZ).project(camera);
  if (pos.z > 1) return;

  const el = document.createElement('div');
  el.className = 'float-popup';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${(pos.x * 0.5 + 0.5) * window.innerWidth}px`;
  el.style.top = `${(-pos.y * 0.5 + 0.5) * window.innerHeight}px`;
  floatingLayer.appendChild(el);

  setTimeout(() => el.remove(), 850);
}

function triggerJump(fighter) {
  if (!fighter.grounded || fighter.stunTimer > 0) return;
  fighter.vy = fighter.cfg.jumpVel;
  fighter.grounded = false;
  fighter.squash = 1.28;
  if (fighter.isPlayer) sfx.playJump();
  spawnParticles(fighter.x, 0.15, fighter.z, 0xe2e8f0, 6, 3.0);
}

function triggerDash(fighter) {
  if (fighter.dashCooldown > 0 || fighter.stunTimer > 0) return;
  fighter.dashTimer = DASH_DURATION;
  fighter.dashCooldown = DASH_COOLDOWN;
  fighter.squash = 1.32;
  if (fighter.isPlayer) sfx.playDash();
  spawnParticles(fighter.x, 0.4, fighter.z, fighter.isPlayer ? 0x38bdf8 : 0xf43f5e, 10, 4.5);
}

function updateFighter(fighter, dirX, dirZ, dt) {
  if (fighter.dashCooldown > 0) fighter.dashCooldown = Math.max(0, fighter.dashCooldown - dt);
  if (fighter.boopImmunity > 0) fighter.boopImmunity = Math.max(0, fighter.boopImmunity - dt);
  if (fighter.spinTimer > 0) fighter.spinTimer = Math.max(0, fighter.spinTimer - dt);

  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) fighter.combo = 0;
  }

  let moveX = dirX;
  let moveZ = dirZ;
  const len = Math.hypot(moveX, moveZ);
  if (len > 1e-4) {
    moveX /= len;
    moveZ /= len;
  }

  if (fighter.stunTimer > 0) {
    fighter.stunTimer -= dt;
    fighter.vx *= Math.exp(-6 * dt);
    fighter.vz *= Math.exp(-6 * dt);
  } else if (fighter.dashTimer > 0) {
    fighter.dashTimer -= dt;
    const dashSpeed = fighter.cfg.speed * 2.25;
    fighter.vx = Math.sin(fighter.yaw) * dashSpeed;
    fighter.vz = Math.cos(fighter.yaw) * dashSpeed;
  } else {
    const targetVx = moveX * fighter.cfg.speed;
    const targetVz = moveZ * fighter.cfg.speed;
    const accel = 1 - Math.exp(-14 * dt);
    fighter.vx += (targetVx - fighter.vx) * accel;
    fighter.vz += (targetVz - fighter.vz) * accel;

    if (len > 0.05) {
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - fighter.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      fighter.yaw += diff * (1 - Math.exp(-14 * dt));
    }
  }

  // Gravity & jump
  if (!fighter.grounded) {
    fighter.vy -= 26 * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.grounded = true;
      fighter.squash = 0.78;
      spawnParticles(fighter.x, 0.1, fighter.z, 0xd9f99d, 5, 2.4);
    }
  }

  fighter.x += fighter.vx * dt;
  fighter.z += fighter.vz * dt;

  // Obstacle collisions
  const fighterRadius = 0.75;
  for (const obs of world.obstacles) {
    const dx = fighter.x - obs.x;
    const dz = fighter.z - obs.z;
    const dist = Math.hypot(dx, dz);
    const minDist = fighterRadius + obs.radius;
    if (dist < minDist && dist > 1e-5) {
      const push = minDist - dist;
      fighter.x += (dx / dist) * push;
      fighter.z += (dz / dist) * push;
    }
  }

  // Keep inside arena rim
  const distCenter = Math.hypot(fighter.x, fighter.z);
  const maxR = ARENA_RADIUS - 0.85;
  if (distCenter > maxR) {
    fighter.x = (fighter.x / distCenter) * maxR;
    fighter.z = (fighter.z / distCenter) * maxR;
  }

  // Procedural bounce, tilt & squash-stretch
  const speedNow = Math.hypot(fighter.vx, fighter.vz);
  if (speedNow > 0.6 && fighter.grounded) {
    fighter.hopPhase += dt * (8 + speedNow * 0.65);
  } else {
    fighter.hopPhase += dt * 2.2;
  }

  const hopOffset = fighter.grounded && speedNow > 0.6
    ? Math.abs(Math.sin(fighter.hopPhase)) * 0.24
    : Math.sin(fighter.hopPhase) * 0.03;

  fighter.squash += (1 - fighter.squash) * (1 - Math.exp(-12 * dt));
  const invSq = 1 / Math.sqrt(Math.max(0.5, fighter.squash));

  fighter.root.position.set(fighter.x, fighter.y, fighter.z);
  fighter.mesh.position.y = hopOffset;
  fighter.mesh.scale.set(invSq, fighter.squash, invSq);

  const forwardTilt = Math.min(0.24, speedNow * 0.02);
  fighter.mesh.rotation.x = forwardTilt;
  fighter.mesh.rotation.z = Math.sin(fighter.hopPhase) * (speedNow > 0.6 ? 0.07 : 0.01);

  const spinOffset = fighter.spinTimer > 0 ? (fighter.spinTimer / 0.35) * Math.PI * 2 : 0;
  fighter.root.rotation.y = fighter.yaw + spinOffset;
}

function updateAI(dt) {
  rival.aiRetargetTimer -= dt;
  if (!rival.aiTarget || !snacks.includes(rival.aiTarget) || rival.aiRetargetTimer <= 0) {
    rival.aiRetargetTimer = 0.6;
    let best = null;
    let bestScore = -Infinity;
    for (const s of snacks) {
      const dist = Math.hypot(s.x - rival.x, s.z - rival.z);
      const val = s.type === 'star' ? 3.5 : s.type === rival.cfg.favorite ? 2.2 : 1.0;
      const rank = val * 5.5 - dist;
      if (rank > bestScore) {
        bestScore = rank;
        best = s;
      }
    }
    rival.aiTarget = best;
  }

  let dx = 0;
  let dz = 0;
  if (rival.aiTarget) {
    dx = rival.aiTarget.x - rival.x;
    dz = rival.aiTarget.z - rival.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.1) {
      dx /= dist;
      dz /= dist;
    }

    // Obstacle avoidance steering
    for (const obs of world.obstacles) {
      const odx = rival.x - obs.x;
      const odz = rival.z - obs.z;
      const od = Math.hypot(odx, odz);
      if (od < obs.radius + 1.8 && od > 0.01) {
        dx += (odx / od) * 1.3;
        dz += (odz / od) * 1.3;
      }
    }

    if (dist > 5.5 && rival.dashCooldown <= 0 && Math.random() < 0.03) {
      triggerDash(rival);
    }
  }

  updateFighter(rival, dx, dz, dt);
}

function handleFighterCollisions() {
  const dx = player.x - rival.x;
  const dz = player.z - rival.z;
  const dist = Math.hypot(dx, dz);
  const minDist = 1.45;

  if (dist < minDist && dist > 1e-4) {
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;
    player.x += nx * overlap * 0.5;
    player.z += nz * overlap * 0.5;
    rival.x -= nx * overlap * 0.5;
    rival.z -= nz * overlap * 0.5;

    // Dash Boop!
    if (player.dashTimer > 0 && rival.boopImmunity <= 0) {
      rival.boopImmunity = 1.8;
      rival.stunTimer = 0.45;
      rival.vx = -nx * 11;
      rival.vz = -nz * 11;
      rival.squash = 0.65;
      player.score += 2;
      player.boops += 1;
      sfx.playBump();
      spawnParticles((player.x + rival.x) * 0.5, 0.9, (player.z + rival.z) * 0.5, 0x38bdf8, 14, 6.5);
      showFloatingText(rival.x, 2.2, rival.z, 'BOOP! +2', '#38bdf8');
      updateHUD();
    } else if (rival.dashTimer > 0 && player.boopImmunity <= 0) {
      player.boopImmunity = 1.8;
      player.stunTimer = 0.45;
      player.vx = nx * 11;
      player.vz = nz * 11;
      player.squash = 0.65;
      rival.score += 2;
      sfx.playBump();
      spawnParticles((player.x + rival.x) * 0.5, 0.9, (player.z + rival.z) * 0.5, 0xf43f5e, 14, 6.5);
      showFloatingText(player.x, 2.2, player.z, 'BOOPED! +2', '#fb7185');
      updateHUD();
    }
  }
}

function collectSnacksFor(fighter) {
  for (let i = snacks.length - 1; i >= 0; i--) {
    const s = snacks[i];
    const dist = Math.hypot(fighter.x - s.x, fighter.z - s.z);
    if (dist < 1.35 && fighter.y < 1.8) {
      const basePts = s.type === 'star' ? 3 : s.type === fighter.cfg.favorite ? 2 : 1;
      fighter.combo = fighter.comboTimer > 0 ? fighter.combo + 1 : 1;
      fighter.comboTimer = COMBO_WINDOW;
      fighter.bestCombo = Math.max(fighter.bestCombo, fighter.combo);

      const streakBonus = fighter.combo >= 3 ? 1 : 0;
      const totalPts = basePts + streakBonus;
      fighter.score += totalPts;
      fighter.spinTimer = 0.35;

      const burstColor = s.type === 'fish' ? 0xfbbf24 : s.type === 'cucumber' ? 0x4ade80 : 0xf472b6;
      spawnParticles(s.x, 0.7, s.z, burstColor, 12, 5.2);

      if (fighter.isPlayer) {
        sfx.playCollect(totalPts);
        const label = streakBonus > 0 ? `+${totalPts} COMBO x${fighter.combo}!` : `+${totalPts}`;
        showFloatingText(s.x, 1.8, s.z, label, s.type === 'star' ? '#f472b6' : '#fde047');
      }

      scene.remove(s.mesh);
      snacks.splice(i, 1);
      updateHUD();
    }
  }
}

function updateHUD() {
  if (!player || !rival) return;
  playerScoreEl.textContent = String(player.score);
  rivalScoreEl.textContent = String(rival.score);
  timerEl.textContent = `${Math.ceil(timeLeft)}s`;

  if (player.combo >= 2 && player.comboTimer > 0) {
    comboBadgeEl.hidden = false;
    comboBadgeEl.textContent = `🔥 Streak x${player.combo}`;
  } else {
    comboBadgeEl.hidden = true;
  }

  const readyPct = Math.max(0, Math.min(100, (1 - player.dashCooldown / DASH_COOLDOWN) * 100));
  dashFillEl.style.width = `${readyPct}%`;
  dashFillEl.classList.toggle('ready', readyPct >= 99.9);
}

function endRound() {
  gameState = 'gameover';
  hud.hidden = true;
  touchControls.hidden = true;

  const won = player.score > rival.score;
  const tie = player.score === rival.score;
  sfx.playVictory(!tie && won);

  resWinnerEl.textContent = tie ? "It's a Tie!" : won ? `${player.cfg.name} Wins!` : `${rival.cfg.name} Wins!`;
  resSubtitleEl.textContent = tie
    ? 'Both pond pals matched snack for snack!'
    : won
      ? 'You ruled the Koi Pond Shrine!'
      : `${rival.cfg.name} snatched the crown — rematch!`;

  resPlayerLabelEl.textContent = `YOU (${player.cfg.name})`;
  resRivalLabelEl.textContent = `RIVAL (${rival.cfg.name})`;
  resPlayerScoreEl.textContent = String(player.score);
  resRivalScoreEl.textContent = String(rival.score);
  resBestComboEl.textContent = `x${Math.max(1, player.bestCombo)}`;
  resBoopsEl.textContent = String(player.boops);

  if (won) {
    spawnParticles(player.x, 2.0, player.z, 0xfbbf24, 24, 8);
    spawnParticles(player.x, 2.0, player.z, 0xf472b6, 20, 7.5);
  }

  resultsScreen.hidden = false;
}

// Input Listeners
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (gameState !== 'playing' || !player) return;
  if (e.code === 'Space') {
    e.preventDefault();
    triggerJump(player);
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
    triggerDash(player);
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

// Touch Joystick & Buttons
let joyPointerId = null;
joystickZone.addEventListener('pointerdown', (e) => {
  joyPointerId = e.pointerId;
  joystickZone.setPointerCapture(e.pointerId);
  updateJoystick(e);
});
joystickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyPointerId) updateJoystick(e);
});
function resetJoystick() {
  joyPointerId = null;
  joyVec.x = 0;
  joyVec.z = 0;
  joystickKnob.style.transform = 'translate(0px, 0px)';
}
joystickZone.addEventListener('pointerup', resetJoystick);
joystickZone.addEventListener('pointercancel', resetJoystick);

function updateJoystick(e) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec.x = dx / maxR;
  joyVec.z = dy / maxR;
}

btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (gameState === 'playing' && player) triggerJump(player);
});
btnDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (gameState === 'playing' && player) triggerDash(player);
});

// UI Buttons
function selectAnimal(id) {
  selectedId = id;
  btnPlayCat.classList.toggle('selected', id === 'cat');
  btnPlayKappa.classList.toggle('selected', id === 'kappa');
  if (gameState === 'menu') setupMenuShowcase();
}
btnPlayCat.addEventListener('click', () => selectAnimal('cat'));
btnPlayKappa.addEventListener('click', () => selectAnimal('kappa'));
btnStart.addEventListener('click', startRound);
btnPlayAgain.addEventListener('click', startRound);
btnSwitchAnimal.addEventListener('click', () => {
  resultsScreen.hidden = true;
  titleScreen.hidden = false;
  gameState = 'menu';
  setupMenuShowcase();
});
btnMute.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  btnMute.textContent = muted ? '🔇 Muted' : '🔊 Sound';
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// Main Loop
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  world.update(elapsed);

  if (gameState === 'menu' && player && rival) {
    player.mesh.position.y = Math.sin(elapsed * 2.5) * 0.08;
    rival.mesh.position.y = Math.sin(elapsed * 2.5 + 1.5) * 0.08;
    const camAngle = elapsed * 0.18;
    camera.position.set(Math.sin(camAngle) * 10.5, 4.8, Math.cos(camAngle) * 10.5);
    camera.lookAt(0, 1.0, 0);
  } else if (gameState === 'playing' && player && rival) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHUD();
      endRound();
    } else {
      let ix = joyVec.x;
      let iz = joyVec.z;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

      updateFighter(player, ix, iz, dt);
      updateAI(dt);
      handleFighterCollisions();
      collectSnacksFor(player);
      collectSnacksFor(rival);

      snackSpawnTimer += dt;
      if (snacks.length < MAX_SNACKS && snackSpawnTimer > 0.75) {
        snackSpawnTimer = 0;
        spawnSnack();
      }

      snacks.forEach((s) => {
        s.mesh.position.y = 0.55 + Math.sin(elapsed * 3.2 + s.phase) * 0.14;
        s.mesh.rotation.y += dt * 1.9;
      });

      // Smooth follow camera
      const targetCamX = player.x * 0.65;
      const targetCamY = 10.5 + player.y * 0.4;
      const targetCamZ = player.z * 0.65 + 13.5;
      const camLerp = 1 - Math.exp(-6.5 * dt);
      camera.position.x += (targetCamX - camera.position.x) * camLerp;
      camera.position.y += (targetCamY - camera.position.y) * camLerp;
      camera.position.z += (targetCamZ - camera.position.z) * camLerp;
      camera.lookAt(player.x * 0.72, 0.85, player.z * 0.72);

      updateHUD();
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
    p.mesh.position.z += p.vz * dt;
    const s = p.life / p.maxLife;
    p.mesh.scale.setScalar(s);
  }

  renderer.render(scene, camera);
}

// Preload both animal models from /models/
async function boot() {
  const progressMap = { cat: 0, kappa: 0 };
  const totalApprox = ANIMALS.cat.approxBytes + ANIMALS.kappa.approxBytes;

  function refreshProgress() {
    const sum = progressMap.cat + progressMap.kappa;
    const pct = Math.min(99, Math.round((sum / totalApprox) * 100));
    loadingBar.style.width = `${pct}%`;
    loadingLabel.textContent = `Loading Cute Cat & Kappa (${pct}%)...`;
  }

  try {
    const [catAsset, kappaAsset] = await Promise.all([
      loadNormalizedAnimal(ANIMALS.cat.url, {
        targetHeight: 1.9,
        onProgress: (loaded) => {
          progressMap.cat = Math.min(loaded, ANIMALS.cat.approxBytes);
          refreshProgress();
        },
      }),
      loadNormalizedAnimal(ANIMALS.kappa.url, {
        targetHeight: 2.0,
        onProgress: (loaded) => {
          progressMap.kappa = Math.min(loaded, ANIMALS.kappa.approxBytes);
          refreshProgress();
        },
      }),
    ]);

    loadedAssets.cat = catAsset;
    loadedAssets.kappa = kappaAsset;

    loadingBar.style.width = '100%';
    loadingLabel.textContent = 'Ready!';
    loadingScreen.hidden = true;
    titleScreen.hidden = false;
    gameState = 'menu';
    setupMenuShowcase();
  } catch (err) {
    console.error('Failed to load animal models:', err);
    loadingLabel.textContent = `Error loading models: ${err.message}`;
  }
}

boot();
animate();
