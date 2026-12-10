import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadNormalizedAnimal } from './modelLoader.js';
import { EndlessTrack, LANES } from './track.js';
import { sfx } from './audio.js';

const STORAGE_KEY = 'kopipeng_subway_3d_v1';

const ANIMALS = {
  cat: {
    id: 'cat',
    name: 'Cute Cat',
    url: '/models/cute_cat.glb',
    approxBytes: 6813736,
    tagline: 'Agile alley-cat surfer',
  },
  kappa: {
    id: 'kappa',
    name: 'Kappa',
    url: '/models/kappa.glb',
    approxBytes: 38632544,
    tagline: 'Turbo river-sprite surfer',
  },
};

const UPGRADE_COSTS = [150, 350, 700, 1200, 2000];
const HOVERBOARD_PRICE = 200;

function loadSave() {
  const defaults = {
    highScore: 0,
    totalCoins: 500,
    hoverboards: 3,
    selectedRunner: 'cat',
    upgrades: { magnet: 0, jetpack: 0, sneakers: 0, multiplier: 0 },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
    };
  } catch {
    return defaults;
  }
}

let saveData = loadSave();
function persistSave() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  } catch {}
}

// DOM References
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const loadingLabel = document.getElementById('loading-label');
const titleScreen = document.getElementById('title-screen');
const shopModal = document.getElementById('shop-modal');
const pauseScreen = document.getElementById('pause-screen');
const resultsScreen = document.getElementById('results-screen');
const hud = document.getElementById('hud');

const btnSelectCat = document.getElementById('btn-select-cat');
const btnSelectKappa = document.getElementById('btn-select-kappa');
const btnTapStart = document.getElementById('btn-tap-start');
const btnOpenShop = document.getElementById('btn-open-shop');
const btnCloseShop = document.getElementById('btn-close-shop');
const btnBuyBoard = document.getElementById('btn-buy-board');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnRestartFromPause = document.getElementById('btn-restart-pause');
const btnHoverboard = document.getElementById('btn-hoverboard');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnBackMenu = document.getElementById('btn-back-menu');

const menuHighScoreEl = document.getElementById('menu-high-score');
const menuCoinsEl = document.getElementById('menu-coins');
const menuBoardsEl = document.getElementById('menu-boards');
const shopCoinsEl = document.getElementById('shop-coins');
const shopBoardsEl = document.getElementById('shop-boards');

const hudScoreEl = document.getElementById('hud-score');
const hudMultEl = document.getElementById('hud-mult');
const hudCoinsEl = document.getElementById('hud-coins');
const hudBoardsEl = document.getElementById('hud-boards');
const hudStatusBanner = document.getElementById('hud-status-banner');
const powerupBarsEl = document.getElementById('powerup-bars');

const resReasonEl = document.getElementById('res-reason');
const resScoreEl = document.getElementById('res-score');
const resBestEl = document.getElementById('res-best');
const resCoinsEl = document.getElementById('res-coins');
const resNewRecordEl = document.getElementById('res-new-record');

// Renderer & Scene
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0085);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);
camera.position.set(0, 4.8, 8.6);

scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x1e293b, 0.9));
const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
sun.position.set(14, 24, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 25;
sun.shadow.camera.bottom = -25;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);

const track = new EndlessTrack(scene);

// Runner & Chaser 3D Containers
const loadedAssets = {};
const runnerGroup = new THREE.Group();
const runnerVisual = new THREE.Group();
runnerGroup.add(runnerVisual);
scene.add(runnerGroup);

const chaserGroup = new THREE.Group();
const chaserVisual = new THREE.Group();
chaserGroup.add(chaserVisual);
scene.add(chaserGroup);

// Hoverboard & Jetpack Visual Attachments
const hoverboardMesh = (() => {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.1, 2.2),
    new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.6 })
  );
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.06, 1.5),
    new THREE.MeshBasicMaterial({ color: 0xf472b6 })
  );
  g.add(deck, trim);
  g.position.y = 0.08;
  g.visible = false;
  runnerGroup.add(g);
  return g;
})();

const jetpackMesh = (() => {
  const g = new THREE.Group();
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.7 });
  const nozzleMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const sx of [-0.28, 0.28]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 10), tankMat);
    tank.position.set(sx, 1.0, 0.52);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), nozzleMat);
    nozzle.position.set(sx, 0.5, 0.52);
    nozzle.rotation.x = Math.PI;
    g.add(tank, nozzle);
  }
  g.visible = false;
  runnerGroup.add(g);
  return g;
})();

// Game State
let state = 'loading'; // 'loading' | 'menu' | 'playing' | 'paused' | 'gameover'
let targetLane = 1;
let prevLane = 1;
let playerX = 0;
let playerY = 0;
let playerZ = 0;
let playerVy = 0;
let grounded = true;
let rollTimer = 0;
let stumbleTimer = 0;
let invulnTimer = 0;
let laneSwitchGrace = 0;
let speed = 18;
let distance = 0;
let runCoins = 0;
let runScore = 0;
let runPhase = 0;
let squash = 1;
let shakeTimer = 0;
let lastTapTime = 0;

// Active Power-Up Timers
let magnetTimer = 0;
let jetpackTimer = 0;
let sneakersTimer = 0;
let multiplierTimer = 0;
let hoverboardTimer = 0;
let hoverboardMax = 12;

let particles = [];

function spawnParticles(x, y, z, color, count = 10, speedMag = 6) {
  const geo = new THREE.SphereGeometry(0.13, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    const a = Math.random() * Math.PI * 2;
    const sp = (0.35 + Math.random() * 0.65) * speedMag;
    particles.push({
      mesh: m,
      vx: Math.cos(a) * sp,
      vy: 1.5 + Math.random() * 4.5,
      vz: Math.sin(a) * sp,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75,
    });
  }
}

function attachModels() {
  runnerVisual.clear();
  chaserVisual.clear();

  const runnerId = saveData.selectedRunner;
  const chaserId = runnerId === 'cat' ? 'kappa' : 'cat';

  const rMesh = loadedAssets[runnerId].group.clone(true);
  rMesh.rotation.y = Math.PI; // face -Z down the track
  runnerVisual.add(rMesh);

  const cMesh = loadedAssets[chaserId].group.clone(true);
  cMesh.rotation.y = Math.PI;
  chaserVisual.add(cMesh);

  btnSelectCat.classList.toggle('selected', runnerId === 'cat');
  btnSelectKappa.classList.toggle('selected', runnerId === 'kappa');
}

function showStatusBanner(msg, color = '#fbbf24') {
  hudStatusBanner.textContent = msg;
  hudStatusBanner.style.color = color;
  hudStatusBanner.hidden = false;
  clearTimeout(showStatusBanner._t);
  showStatusBanner._t = setTimeout(() => { hudStatusBanner.hidden = true; }, 1600);
}

function startRun() {
  sfx.ensureContext();
  attachModels();
  track.reset();

  targetLane = 1;
  prevLane = 1;
  playerX = LANES[1];
  playerY = 0;
  playerZ = 0;
  playerVy = 0;
  grounded = true;
  rollTimer = 0;
  stumbleTimer = 0;
  invulnTimer = 0;
  laneSwitchGrace = 0;
  speed = 19;
  distance = 0;
  runCoins = 0;
  runScore = 0;
  squash = 1;
  shakeTimer = 0;

  magnetTimer = 0;
  jetpackTimer = 0;
  sneakersTimer = 0;
  multiplierTimer = 0;
  hoverboardTimer = 0;
  hoverboardMesh.visible = false;
  jetpackMesh.visible = false;

  particles.forEach((p) => scene.remove(p.mesh));
  particles = [];

  runnerGroup.position.set(playerX, 0, 0);
  chaserGroup.position.set(playerX, 0, 5.2);

  titleScreen.hidden = true;
  shopModal.hidden = true;
  pauseScreen.hidden = true;
  resultsScreen.hidden = true;
  hud.hidden = false;

  state = 'playing';
  updateHUD();
}

function switchLane(delta) {
  if (state !== 'playing') return;
  const next = THREE.MathUtils.clamp(targetLane + delta, 0, 2);
  if (next !== targetLane) {
    prevLane = targetLane;
    targetLane = next;
    laneSwitchGrace = 0.22;
    sfx.playLane();
  }
}

function doJump() {
  if (state !== 'playing' || jetpackTimer > 0) return;
  if (grounded) {
    rollTimer = 0;
    grounded = false;
    playerVy = sneakersTimer > 0 ? 15.8 : 11.8;
    squash = 1.3;
    sfx.playJump();
    spawnParticles(playerX, playerY + 0.1, playerZ, 0xe2e8f0, 6, 3);
  }
}

function doRoll() {
  if (state !== 'playing' || jetpackTimer > 0) return;
  if (!grounded) {
    // Fast-drop slam
    playerVy = Math.min(playerVy, -26);
  }
  rollTimer = 0.64;
  squash = 0.6;
  sfx.playRoll();
}

function activateHoverboard() {
  if (state !== 'playing' || hoverboardTimer > 0 || jetpackTimer > 0) return;
  if (saveData.hoverboards <= 0) {
    showStatusBanner('No Hoverboards left! Buy more in Shop', '#fb7185');
    return;
  }
  saveData.hoverboards -= 1;
  persistSave();
  hoverboardTimer = hoverboardMax;
  hoverboardMesh.visible = true;
  squash = 1.25;
  sfx.playHoverboard();
  spawnParticles(playerX, playerY + 0.2, playerZ, 0x38bdf8, 14, 6);
  showStatusBanner('HOVERBOARD ACTIVE!', '#38bdf8');
  updateHUD();
}

function triggerPowerup(type) {
  sfx.playPowerup();
  const lvl = saveData.upgrades[type] || 0;
  if (type === 'magnet') {
    magnetTimer = 9 + lvl * 1.5;
    showStatusBanner('COIN MAGNET!', '#f87171');
  } else if (type === 'jetpack') {
    jetpackTimer = 5.5 + lvl * 1.2;
    grounded = false;
    rollTimer = 0;
    jetpackMesh.visible = true;
    track.spawnSkyJetpackCoins(playerZ - 14);
    showStatusBanner('JETPACK BOOST!', '#38bdf8');
  } else if (type === 'sneakers') {
    sneakersTimer = 10 + lvl * 1.5;
    showStatusBanner('SUPER SNEAKERS!', '#4ade80');
  } else if (type === 'multiplier') {
    multiplierTimer = 11 + lvl * 1.5;
    showStatusBanner('2X MULTIPLIER!', '#c084fc');
  }
}

function handleCrash(reason, obs) {
  if (hoverboardTimer > 0) {
    // Hoverboard absorbs crash and blasts obstacle away!
    hoverboardTimer = 0;
    hoverboardMesh.visible = false;
    invulnTimer = 1.3;
    shakeTimer = 0.35;
    sfx.playShieldBreak();
    spawnParticles(playerX, playerY + 1, playerZ - 1, 0x38bdf8, 22, 9);
    if (obs) {
      scene.remove(obs.mesh);
      const idx = track.activeObstacles.indexOf(obs);
      if (idx !== -1) track.activeObstacles.splice(idx, 1);
    }
    showStatusBanner('SHIELD SAVED YOU!', '#38bdf8');
    updateHUD();
    return;
  }

  // Game Over!
  state = 'gameover';
  sfx.playCrash();
  shakeTimer = 0.45;
  hud.hidden = true;

  const finalScore = Math.floor(runScore);
  const isNewRecord = finalScore > saveData.highScore;
  if (isNewRecord) saveData.highScore = finalScore;
  saveData.totalCoins += runCoins;
  persistSave();

  const chaserName = ANIMALS[saveData.selectedRunner === 'cat' ? 'kappa' : 'cat'].name;
  resReasonEl.textContent = reason === 'caught' ? `Caught by ${chaserName}!` : `Crashed! ${chaserName} caught up!`;
  resScoreEl.textContent = finalScore.toLocaleString();
  resBestEl.textContent = saveData.highScore.toLocaleString();
  resCoinsEl.textContent = `+${runCoins.toLocaleString()}`;
  resNewRecordEl.hidden = !isNewRecord;

  resultsScreen.hidden = false;
  refreshMetaDisplays();
}

function updateHUD() {
  const mult = (multiplierTimer > 0 ? 2 : 1) * (1 + Math.floor(saveData.upgrades.multiplier || 0));
  hudScoreEl.textContent = Math.floor(runScore).toLocaleString().padStart(6, '0');
  hudMultEl.textContent = `x${mult}`;
  hudCoinsEl.textContent = runCoins.toLocaleString();
  hudBoardsEl.textContent = String(saveData.hoverboards);
  btnHoverboard.classList.toggle('active', hoverboardTimer > 0);
  btnHoverboard.disabled = hoverboardTimer > 0 || saveData.hoverboards <= 0;

  const bars = [];
  if (hoverboardTimer > 0) bars.push({ label: '🛹 Board', pct: (hoverboardTimer / hoverboardMax) * 100, color: '#06b6d4' });
  if (magnetTimer > 0) bars.push({ label: '🧲 Magnet', pct: Math.min(100, (magnetTimer / 12) * 100), color: '#ef4444' });
  if (jetpackTimer > 0) bars.push({ label: '🚀 Jetpack', pct: Math.min(100, (jetpackTimer / 8) * 100), color: '#38bdf8' });
  if (sneakersTimer > 0) bars.push({ label: '👟 Sneakers', pct: Math.min(100, (sneakersTimer / 12) * 100), color: '#4ade80' });
  if (multiplierTimer > 0) bars.push({ label: '⭐ 2x Score', pct: Math.min(100, (multiplierTimer / 13) * 100), color: '#a855f7' });

  powerupBarsEl.innerHTML = bars
    .map(
      (b) => `<div class="pw-pill"><span>${b.label}</span><div class="pw-track"><div class="pw-fill" style="width:${b.pct}%;background:${b.color}"></div></div></div>`
    )
    .join('');
}

function refreshMetaDisplays() {
  menuHighScoreEl.textContent = saveData.highScore.toLocaleString();
  menuCoinsEl.textContent = saveData.totalCoins.toLocaleString();
  menuBoardsEl.textContent = String(saveData.hoverboards);
  shopCoinsEl.textContent = saveData.totalCoins.toLocaleString();
  shopBoardsEl.textContent = String(saveData.hoverboards);

  document.querySelectorAll('.upgrade-btn').forEach((btn) => {
    const key = btn.dataset.upgrade;
    const lvl = saveData.upgrades[key] || 0;
    const cost = UPGRADE_COSTS[lvl];
    const lvlEl = document.getElementById(`lvl-${key}`);
    if (lvlEl) lvlEl.textContent = `Lv ${lvl}/5`;
    if (lvl >= 5) {
      btn.textContent = 'MAXED';
      btn.disabled = true;
    } else {
      btn.textContent = `Upgrade (${cost} 🪙)`;
      btn.disabled = saveData.totalCoins < cost;
    }
  });
  btnBuyBoard.textContent = `Buy +1 (${HOVERBOARD_PRICE} 🪙)`;
  btnBuyBoard.disabled = saveData.totalCoins < HOVERBOARD_PRICE;
}

// Keyboard & Swipe Controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'playing') {
      state = 'paused';
      pauseScreen.hidden = false;
    } else if (state === 'paused') {
      state = 'playing';
      pauseScreen.hidden = true;
    }
    return;
  }
  if (state !== 'playing') return;

  if (e.code === 'ArrowLeft' || e.code === 'KeyA') switchLane(-1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') switchLane(1);
  else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
    e.preventDefault();
    doJump();
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') doRoll();
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') activateHoverboard();
});

let swipeStart = null;
canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'playing') return;
  const now = performance.now();
  if (now - lastTapTime < 280) {
    activateHoverboard();
  }
  lastTapTime = now;
  swipeStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (!swipeStart || state !== 'playing') return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  if (Math.hypot(dx, dy) > 30) {
    if (Math.abs(dx) > Math.abs(dy)) {
      switchLane(dx > 0 ? 1 : -1);
    } else {
      if (dy < 0) doJump();
      else doRoll();
    }
    swipeStart = null;
  }
});
canvas.addEventListener('pointerup', () => { swipeStart = null; });

// UI Button Bindings
btnSelectCat.addEventListener('click', () => {
  saveData.selectedRunner = 'cat';
  persistSave();
  if (state === 'menu') attachModels();
});
btnSelectKappa.addEventListener('click', () => {
  saveData.selectedRunner = 'kappa';
  persistSave();
  if (state === 'menu') attachModels();
});
btnTapStart.addEventListener('click', startRun);
btnPlayAgain.addEventListener('click', startRun);
btnBackMenu.addEventListener('click', () => {
  resultsScreen.hidden = true;
  titleScreen.hidden = false;
  state = 'menu';
  attachModels();
});
btnOpenShop.addEventListener('click', () => {
  refreshMetaDisplays();
  shopModal.hidden = false;
});
btnCloseShop.addEventListener('click', () => {
  shopModal.hidden = true;
  refreshMetaDisplays();
});
btnBuyBoard.addEventListener('click', () => {
  if (saveData.totalCoins < HOVERBOARD_PRICE) return;
  saveData.totalCoins -= HOVERBOARD_PRICE;
  saveData.hoverboards += 1;
  persistSave();
  sfx.playPowerup();
  refreshMetaDisplays();
});
document.querySelectorAll('.upgrade-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.upgrade;
    const lvl = saveData.upgrades[key] || 0;
    const cost = UPGRADE_COSTS[lvl];
    if (lvl >= 5 || saveData.totalCoins < cost) return;
    saveData.totalCoins -= cost;
    saveData.upgrades[key] = lvl + 1;
    persistSave();
    sfx.playPowerup();
    refreshMetaDisplays();
  });
});
btnHoverboard.addEventListener('click', activateHoverboard);
btnPause.addEventListener('click', () => {
  if (state === 'playing') {
    state = 'paused';
    pauseScreen.hidden = false;
  }
});
btnResume.addEventListener('click', () => {
  if (state === 'paused') {
    state = 'playing';
    pauseScreen.hidden = true;
  }
});
btnRestartFromPause.addEventListener('click', startRun);
btnMute.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// Main Simulation Loop
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (state === 'menu') {
    runnerGroup.position.set(0, Math.sin(elapsed * 3) * 0.08, 0);
    runnerGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.25;
    chaserGroup.position.set(0, Math.sin(elapsed * 3 + 1) * 0.08, 3.6);
    camera.position.set(Math.sin(elapsed * 0.3) * 3.5, 3.6, 7.6);
    camera.lookAt(0, 1.1, 0);
  } else if (state === 'playing') {
    // Ramp speed smoothly from 19 up to 37
    speed = Math.min(37, 19 + distance * 0.011);
    const stepZ = speed * dt;
    playerZ -= stepZ;
    distance += stepZ;

    const mult = (multiplierTimer > 0 ? 2 : 1) * (1 + (saveData.upgrades.multiplier || 0));
    runScore += stepZ * mult * 1.6;

    // Power-up timers
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (sneakersTimer > 0) sneakersTimer = Math.max(0, sneakersTimer - dt);
    if (multiplierTimer > 0) multiplierTimer = Math.max(0, multiplierTimer - dt);
    if (stumbleTimer > 0) stumbleTimer = Math.max(0, stumbleTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (laneSwitchGrace > 0) laneSwitchGrace = Math.max(0, laneSwitchGrace - dt);
    if (rollTimer > 0) rollTimer = Math.max(0, rollTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    if (hoverboardTimer > 0) {
      hoverboardTimer = Math.max(0, hoverboardTimer - dt);
      if (hoverboardTimer <= 0) hoverboardMesh.visible = false;
    }

    if (jetpackTimer > 0) {
      jetpackTimer = Math.max(0, jetpackTimer - dt);
      playerY += (6.2 - playerY) * (1 - Math.exp(-8 * dt));
      playerVy = 0;
      if (Math.random() < 0.7) {
        spawnParticles(playerX - 0.28, playerY + 0.4, playerZ + 0.5, 0xf97316, 1, 2.5);
        spawnParticles(playerX + 0.28, playerY + 0.4, playerZ + 0.5, 0x38bdf8, 1, 2.5);
      }
      if (jetpackTimer <= 0) {
        jetpackMesh.visible = false;
      }
    }

    // Horizontal lane interpolation
    const targetX = LANES[targetLane];
    const prevX = playerX;
    playerX += (targetX - playerX) * (1 - Math.exp(-18 * dt));
    const bankAngle = THREE.MathUtils.clamp((prevX - playerX) * 2.2, -0.35, 0.35);

    // Track & Obstacles update
    track.update(dt, playerZ, elapsed);

    // Compute floor height under runner (0 or train roof / ramp)
    let floorY = 0;
    let collidingObs = null;

    if (jetpackTimer <= 0) {
      for (const obs of track.activeObstacles) {
        if (Math.abs(playerX - LANES[obs.lane]) > 1.05) continue;

        if (obs.type === 'train') {
          if (obs.hasRamp && playerZ <= obs.rampZStart && playerZ >= obs.rampZEnd) {
            const t = (obs.rampZStart - playerZ) / (obs.rampZStart - obs.rampZEnd);
            floorY = Math.max(floorY, t * obs.height);
          } else if (Math.abs(playerZ - obs.z) <= obs.halfLen) {
            if (playerY >= obs.height - 0.55) {
              floorY = Math.max(floorY, obs.height);
            } else {
              collidingObs = obs;
            }
          }
        } else if (Math.abs(playerZ - obs.z) <= obs.halfLen + 0.35) {
          if (obs.type === 'low') {
            if (playerY < obs.height - 0.2) collidingObs = obs;
          } else if (obs.type === 'high') {
            const runnerTop = playerY + (rollTimer > 0 ? 0.85 : 1.75);
            if (runnerTop > obs.minPassY && playerY < 2.6) collidingObs = obs;
          } else {
            if (playerY < obs.height - 0.15) collidingObs = obs;
          }
        }
      }
    }

    // Gravity
    if (jetpackTimer <= 0) {
      if (playerY > floorY || playerVy > 0) {
        playerVy -= 31 * dt;
        playerY += playerVy * dt;
        if (playerY <= floorY) {
          playerY = floorY;
          playerVy = 0;
          if (!grounded) squash = 0.78;
          grounded = true;
        } else {
          grounded = false;
        }
      } else {
        playerY = floorY;
        grounded = true;
      }
    }

    // Handle obstacle collision (side-clip stumble vs head-on crash)
    if (collidingObs && invulnTimer <= 0) {
      if (collidingObs.type === 'train' && laneSwitchGrace > 0 && hoverboardTimer <= 0) {
        // Side-clip stumble!
        targetLane = prevLane;
        playerX = LANES[prevLane];
        invulnTimer = 0.9;
        shakeTimer = 0.25;
        if (stumbleTimer > 0) {
          handleCrash('caught', collidingObs);
        } else {
          stumbleTimer = 5.0;
          sfx.playStumble();
          showStatusBanner('STUMBLE! Watch out!', '#fb7185');
        }
      } else {
        handleCrash('crash', collidingObs);
      }
    }

    // Coin Collection & Magnet
    const allCoins = [...track.activeCoins, ...track.skyCoins];
    for (const c of allCoins) {
      if (c.collected) continue;
      const dx = playerX - c.x;
      const dy = (playerY + 0.9) - c.y;
      const dz = playerZ - c.z;
      const dist = Math.hypot(dx, dy, dz);

      if (magnetTimer > 0 && dist < 10.5) {
        const pull = 1 - Math.exp(-14 * dt);
        c.x += dx * pull;
        c.y += dy * pull;
        c.z += dz * pull;
        c.mesh.position.set(c.x, c.y, c.z);
      }

      if (dist < 1.55) {
        c.collected = true;
        runCoins += 1;
        runScore += 10 * mult;
        sfx.playCoin();
        spawnParticles(c.x, c.y, c.z, 0xfacc15, 5, 3.2);
      }
    }

    // Power-up Collection
    for (const p of track.activePowerups) {
      if (p.collected) continue;
      if (Math.hypot(playerX - p.x, (playerY + 0.9) - p.y, playerZ - p.z) < 1.65) {
        p.collected = true;
        triggerPowerup(p.type);
        spawnParticles(p.x, p.y, p.z, 0xffffff, 12, 6);
      }
    }

    // Runner visual pose & procedural run animation
    runPhase += dt * (speed * 0.72);
    const hop = grounded && jetpackTimer <= 0 ? Math.abs(Math.sin(runPhase)) * 0.22 : 0;
    const boardBoost = hoverboardTimer > 0 ? 0.22 : 0;
    squash += (1 - squash) * (1 - Math.exp(-12 * dt));

    const rollScaleY = rollTimer > 0 ? 0.52 : squash;
    const rollScaleXZ = rollTimer > 0 ? 1.18 : 1 / Math.sqrt(Math.max(0.5, squash));

    runnerGroup.position.set(playerX, playerY, playerZ);
    runnerGroup.rotation.set(0, 0, bankAngle);
    runnerVisual.position.y = hop + boardBoost;
    runnerVisual.scale.set(rollScaleXZ, rollScaleY, rollScaleXZ);
    runnerVisual.rotation.x = jetpackTimer > 0 ? -0.35 : -0.14;
    runnerVisual.rotation.z = Math.sin(runPhase) * 0.08;

    if (invulnTimer > 0) {
      runnerVisual.visible = Math.floor(elapsed * 20) % 2 === 0;
    } else {
      runnerVisual.visible = true;
    }

    // Chaser pursuit behind player (closer when stumbled!)
    const chaserDist = stumbleTimer > 0 ? 2.5 : 5.6;
    const chaserBob = Math.abs(Math.sin(runPhase + 0.8)) * 0.2;
    chaserGroup.position.x += (playerX - chaserGroup.position.x) * (1 - Math.exp(-8 * dt));
    chaserGroup.position.y = playerY * 0.65;
    chaserGroup.position.z = playerZ + chaserDist;
    chaserVisual.position.y = chaserBob;
    chaserVisual.rotation.x = -0.18;

    // Follow camera + dynamic FOV + screen shake
    const shakeX = shakeTimer > 0 ? (Math.random() - 0.5) * 0.35 : 0;
    const shakeY = shakeTimer > 0 ? (Math.random() - 0.5) * 0.35 : 0;
    camera.position.x += (playerX * 0.62 - camera.position.x) * (1 - Math.exp(-10 * dt)) + shakeX;
    camera.position.y += (playerY * 0.78 + 4.8 - camera.position.y) * (1 - Math.exp(-8 * dt)) + shakeY;
    camera.position.z = playerZ + 8.4;
    camera.lookAt(playerX * 0.45, playerY + 1.5, playerZ - 8);

    sun.position.set(playerX + 14, 24, playerZ + 14);
    sun.target.position.set(playerX, 0, playerZ - 8);

    updateHUD();
  }

  // Particles update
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
    p.mesh.scale.setScalar(p.life / p.maxLife);
  }

  renderer.render(scene, camera);
}

// Preload both models
async function boot() {
  const progressMap = { cat: 0, kappa: 0 };
  const totalApprox = ANIMALS.cat.approxBytes + ANIMALS.kappa.approxBytes;

  function refreshProgress() {
    const pct = Math.min(99, Math.round(((progressMap.cat + progressMap.kappa) / totalApprox) * 100));
    loadingBar.style.width = `${pct}%`;
    loadingLabel.textContent = `Loading Cute Cat & Kappa (${pct}%)...`;
  }

  try {
    const [catAsset, kappaAsset] = await Promise.all([
      loadNormalizedAnimal(ANIMALS.cat.url, {
        targetHeight: 1.75,
        onProgress: (loaded) => {
          progressMap.cat = Math.min(loaded, ANIMALS.cat.approxBytes);
          refreshProgress();
        },
      }),
      loadNormalizedAnimal(ANIMALS.kappa.url, {
        targetHeight: 1.85,
        onProgress: (loaded) => {
          progressMap.kappa = Math.min(loaded, ANIMALS.kappa.approxBytes);
          refreshProgress();
        },
      }),
    ]);

    loadedAssets.cat = catAsset;
    loadedAssets.kappa = kappaAsset;

    track.reset();
    attachModels();
    refreshMetaDisplays();

    loadingBar.style.width = '100%';
    loadingScreen.hidden = true;
    titleScreen.hidden = false;
    state = 'menu';
  } catch (err) {
    console.error(err);
    loadingLabel.textContent = `Failed to load models: ${err.message}`;
  }
}

boot();
animate();
