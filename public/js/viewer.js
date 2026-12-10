import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';

const canvas = document.getElementById('canvas');
const modelListEl = document.getElementById('model-list');
const modelCountEl = document.getElementById('model-count');
const searchInput = document.getElementById('search-input');
const activeTitleEl = document.getElementById('active-title');
const activeMetaEl = document.getElementById('active-meta');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const errorBanner = document.getElementById('error-banner');
const animBar = document.getElementById('anim-bar');
const animSelect = document.getElementById('anim-select');
const btnAnimToggle = document.getElementById('btn-anim-toggle');
const btnReset = document.getElementById('btn-reset');
const btnRotate = document.getElementById('btn-rotate');
const btnGrid = document.getElementById('btn-grid');
const btnWireframe = document.getElementById('btn-wireframe');
const btnCopyUrl = document.getElementById('btn-copy-url');
const btnRefresh = document.getElementById('btn-refresh');

// Renderer setup
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene & lighting
const scene = new THREE.Scene();
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);
camera.position.set(3.5, 2.4, 4.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;

const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.7);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
dirLight.position.set(5, 8, 5);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const gridHelper = new THREE.GridHelper(16, 32, 0x38bdf8, 0x1e293b);
scene.add(gridHelper);

// Loaders
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const fbxLoader = new FBXLoader();
const objLoader = new OBJLoader();
const stlLoader = new STLLoader();
const plyLoader = new PLYLoader();

// State
let allModels = [];
let activeModelPath = null;
let currentRoot = null;
let mixer = null;
let currentAction = null;
let animClips = [];
let animPaused = false;
let wireframeEnabled = false;
let placeholderMesh = null;

function disposeMaterial(mat) {
  if (!mat) return;
  mat.dispose();
  for (const key of Object.keys(mat)) {
    const val = mat[key];
    if (val && typeof val === 'object' && 'minFilter' in val) {
      val.dispose();
    }
  }
}

function disposeObject(root) {
  if (!root) return;
  root.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(child.material);
      }
    }
  });
}

function clearCurrentModel() {
  if (mixer) {
    mixer.stopAllAction();
    mixer = null;
  }
  currentAction = null;
  animClips = [];
  animBar.hidden = true;

  if (currentRoot) {
    scene.remove(currentRoot);
    disposeObject(currentRoot);
    currentRoot = null;
    placeholderMesh = null;
  }
}

function createStarterScene() {
  clearCurrentModel();
  const group = new THREE.Group();

  const geo = new THREE.IcosahedronGeometry(1.05, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.75,
    flatShading: true,
    wireframe: wireframeEnabled,
  });
  const crystal = new THREE.Mesh(geo, mat);
  crystal.position.y = 1.25;
  crystal.castShadow = true;
  group.add(crystal);

  const ringGeo = new THREE.TorusGeometry(1.55, 0.035, 16, 80);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x818cf8,
    emissive: 0x312e81,
    roughness: 0.3,
    metalness: 0.8,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 1.25;
  ring.rotation.x = Math.PI * 0.35;
  group.add(ring);

  placeholderMesh = { crystal, ring };
  currentRoot = group;
  scene.add(group);
  frameObject(group);

  activeTitleEl.textContent = 'Three.js Sandbox Ready';
  activeMetaEl.textContent = 'Drop models into /home/ubuntu/3d/models/ to inspect them here';
  btnCopyUrl.hidden = true;
}

function frameObject(object) {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  // Move object so its bottom rests at y=0 and X/Z centered
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box.min.y;

  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  const scale = maxDim > 10 || maxDim < 0.25 ? 3 / maxDim : 1;
  if (scale !== 1) {
    object.scale.multiplyScalar(scale);
    object.position.multiplyScalar(scale);
  }

  const scaledBox = new THREE.Box3().setFromObject(object);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  const scaledSize = scaledBox.getSize(new THREE.Vector3());
  const radius = Math.max(scaledSize.x, scaledSize.y, scaledSize.z) * 0.85;

  const dist = Math.max(radius / Math.tan((camera.fov * Math.PI) / 360), 1.5) * 1.45;
  camera.position.set(
    scaledCenter.x + dist * 0.72,
    scaledCenter.y + dist * 0.45,
    scaledCenter.z + dist * 0.85
  );
  camera.near = Math.max(0.01, dist * 0.005);
  camera.far = Math.max(500, dist * 40);
  camera.updateProjectionMatrix();

  controls.target.copy(scaledCenter);
  controls.update();
}

function computeStats(root) {
  let meshes = 0;
  let triangles = 0;
  root.traverse((obj) => {
    if (obj.isMesh) {
      meshes += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const geo = obj.geometry;
      if (geo) {
        triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => { m.wireframe = wireframeEnabled; });
      }
    }
  });
  return { meshes, triangles: Math.round(triangles) };
}

function setupAnimations(clips, root) {
  if (!clips || clips.length === 0) {
    animBar.hidden = true;
    return;
  }
  animClips = clips;
  mixer = new THREE.AnimationMixer(root);
  animSelect.innerHTML = '';
  clips.forEach((clip, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = clip.name || `Animation ${idx + 1}`;
    animSelect.appendChild(opt);
  });

  playClip(0);
  animBar.hidden = false;
}

function playClip(index) {
  if (!mixer || !animClips[index]) return;
  if (currentAction) currentAction.stop();
  currentAction = mixer.clipAction(animClips[index]);
  currentAction.play();
  animPaused = false;
  btnAnimToggle.textContent = 'Pause';
}

async function loadModel(model) {
  errorBanner.hidden = true;
  loadingText.textContent = `Loading ${model.path}...`;
  loadingOverlay.hidden = false;

  activeModelPath = model.path;
  renderModelList();

  try {
    clearCurrentModel();
    let root = null;
    let clips = [];

    if (model.ext === 'glb' || model.ext === 'gltf') {
      const gltf = await gltfLoader.loadAsync(model.url);
      root = gltf.scene;
      clips = gltf.animations || [];
    } else if (model.ext === 'fbx') {
      root = await fbxLoader.loadAsync(model.url);
      clips = root.animations || [];
    } else if (model.ext === 'obj') {
      root = await objLoader.loadAsync(model.url);
    } else if (model.ext === 'stl') {
      const geo = await stlLoader.loadAsync(model.url);
      geo.computeVertexNormals();
      root = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.2 }));
    } else if (model.ext === 'ply') {
      const geo = await plyLoader.loadAsync(model.url);
      geo.computeVertexNormals();
      const hasColor = Boolean(geo.attributes.color);
      root = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: hasColor ? 0xffffff : 0xcbd5e1,
        vertexColors: hasColor,
        roughness: 0.5,
      }));
    }

    currentRoot = root;
    scene.add(root);
    frameObject(root);
    const stats = computeStats(root);
    setupAnimations(clips, root);

    activeTitleEl.textContent = model.path;
    activeMetaEl.textContent = `${model.ext.toUpperCase()} · ${formatSize(model.sizeBytes)} · ${stats.meshes} meshes · ${stats.triangles.toLocaleString()} tris`;
    btnCopyUrl.hidden = false;
  } catch (err) {
    console.error(err);
    errorBanner.textContent = `Failed to load ${model.path}: ${err.message || err}`;
    errorBanner.hidden = false;
    createStarterScene();
  } finally {
    loadingOverlay.hidden = true;
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderModelList() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = allModels.filter((m) => m.path.toLowerCase().includes(q));
  modelCountEl.textContent = String(allModels.length);

  if (allModels.length === 0) {
    modelListEl.innerHTML = `<div class="empty-list">No models yet.<br>Drop files into <code>/home/ubuntu/3d/models/</code> and click Refresh.</div>`;
    return;
  }

  if (filtered.length === 0) {
    modelListEl.innerHTML = `<div class="empty-list">No matching models.</div>`;
    return;
  }

  modelListEl.innerHTML = '';
  for (const model of filtered) {
    const btn = document.createElement('button');
    btn.className = `model-item${model.path === activeModelPath ? ' active' : ''}`;
    btn.innerHTML = `
      <span class="model-name">${escapeHtml(model.path)}</span>
      <span class="model-meta">
        <span class="ext-badge">${escapeHtml(model.ext)}</span>
        <span>${formatSize(model.sizeBytes)}</span>
      </span>
    `;
    btn.addEventListener('click', () => loadModel(model));
    modelListEl.appendChild(btn);
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

async function fetchModels(autoLoadFirst = false) {
  try {
    const res = await fetch('/api/models', { cache: 'no-store' });
    const data = await res.json();
    allModels = data.models || [];
    renderModelList();

    if (autoLoadFirst && allModels.length > 0 && !activeModelPath) {
      await loadModel(allModels[0]);
    } else if (allModels.length === 0 && !currentRoot) {
      createStarterScene();
    }
  } catch (err) {
    console.error('Failed to fetch models:', err);
    if (!currentRoot) createStarterScene();
  }
}

// UI listeners
searchInput.addEventListener('input', renderModelList);
btnRefresh.addEventListener('click', () => fetchModels(false));

btnReset.addEventListener('click', () => {
  if (currentRoot) frameObject(currentRoot);
});

btnRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnRotate.classList.toggle('active', controls.autoRotate);
});

btnGrid.addEventListener('click', () => {
  gridHelper.visible = !gridHelper.visible;
  btnGrid.classList.toggle('active', gridHelper.visible);
});

btnWireframe.addEventListener('click', () => {
  wireframeEnabled = !wireframeEnabled;
  btnWireframe.classList.toggle('active', wireframeEnabled);
  if (currentRoot) {
    currentRoot.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => { m.wireframe = wireframeEnabled; });
      }
    });
  }
});

btnCopyUrl.addEventListener('click', async () => {
  const model = allModels.find((m) => m.path === activeModelPath);
  if (!model) return;
  const fullUrl = `${window.location.origin}${model.url}`;
  await navigator.clipboard.writeText(fullUrl);
  const prev = btnCopyUrl.textContent;
  btnCopyUrl.textContent = 'Copied!';
  setTimeout(() => { btnCopyUrl.textContent = prev; }, 1400);
});

animSelect.addEventListener('change', (e) => playClip(Number(e.target.value)));
btnAnimToggle.addEventListener('click', () => {
  if (!currentAction) return;
  animPaused = !animPaused;
  currentAction.paused = animPaused;
  btnAnimToggle.textContent = animPaused ? 'Play' : 'Pause';
});

function resize() {
  const wrap = canvas.parentElement;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.1);
  if (mixer) mixer.update(delta);
  if (placeholderMesh) {
    placeholderMesh.crystal.rotation.y += delta * 0.45;
    placeholderMesh.ring.rotation.z += delta * 0.7;
  }
  controls.update();
  renderer.render(scene, camera);
}

createStarterScene();
fetchModels(true);
animate();
