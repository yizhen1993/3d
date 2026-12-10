import * as THREE from 'three';

export const ARENA_RADIUS = 13.5;

/**
 * Builds the Koi Pond Shrine Island arena, water, trees, lanterns, and collision props.
 */
export function buildPondArena(scene) {
  const worldGroup = new THREE.Group();
  const obstacles = [];

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(140, 24, 16);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d');
  const grad = skyCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.55, '#bae6fd');
  grad.addColorStop(1, '#fef3c7');
  skyCtx.fillStyle = grad;
  skyCtx.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false });
  worldGroup.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Shimmering Pond Water Plane
  const waterGeo = new THREE.CircleGeometry(95, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -0.38;
  water.receiveShadow = true;
  worldGroup.add(water);

  // 3. Main Grassy Island Platform
  const islandGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 0.5, ARENA_RADIUS + 1.4, 0.9, 48);
  const islandMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.85,
    metalness: 0.02,
  });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.y = -0.45;
  island.receiveShadow = true;
  worldGroup.add(island);

  // Inner garden stone plaza ring
  const plazaGeo = new THREE.CylinderGeometry(4.4, 4.6, 0.06, 36);
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.8 });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = 0.01;
  plaza.receiveShadow = true;
  worldGroup.add(plaza);

  // Decorative wooden rim / stepping stones around edge
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  const rimCount = 28;
  for (let i = 0; i < rimCount; i++) {
    const angle = (i / rimCount) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), stoneMat);
    stone.scale.set(1.2, 0.45, 0.9);
    stone.position.set(
      Math.cos(angle) * (ARENA_RADIUS + 0.25),
      -0.02,
      Math.sin(angle) * (ARENA_RADIUS + 0.25)
    );
    stone.rotation.y = -angle;
    stone.castShadow = true;
    stone.receiveShadow = true;
    worldGroup.add(stone);
  }

  // 4. Four Stone Lantern Pillars (navigable obstacles)
  const lanternAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  const lanternBaseMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.8 });

  lanternAngles.forEach((angle) => {
    const r = 7.2;
    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;

    const lantern = new THREE.Group();
    lantern.position.set(lx, 0, lz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.4, 8), lanternBaseMat);
    base.position.y = 0.2;
    base.castShadow = true;
    base.receiveShadow = true;
    lantern.add(base);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.0, 8), lanternBaseMat);
    post.position.y = 0.9;
    post.castShadow = true;
    lantern.add(post);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.56), glowMat);
    box.position.y = 1.65;
    lantern.add(box);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.48, 4), roofMat);
    roof.position.y = 2.15;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    lantern.add(roof);

    worldGroup.add(lantern);
    obstacles.push({ x: lx, z: lz, radius: 0.85 });
  });

  // 5. Sakura Blossom Trees along outer perimeter
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.75 });
  const blossomAltMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.75 });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.18;
    const r = ARENA_RADIUS - 0.65;
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const puffs = [
      { x: 0, y: 2.6, z: 0, s: 1.25, mat: blossomMat },
      { x: 0.65, y: 2.3, z: 0.35, s: 0.85, mat: blossomAltMat },
      { x: -0.6, y: 2.35, z: -0.35, s: 0.9, mat: blossomMat },
    ];
    puffs.forEach((p) => {
      const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(p.s, 1), p.mat);
      canopy.position.set(p.x, p.y, p.z);
      canopy.castShadow = true;
      tree.add(canopy);
    });

    worldGroup.add(tree);
    obstacles.push({ x: tx, z: tz, radius: 0.6 });
  }

  // 6. Floating Lily Pads in the surrounding water
  const lilyPads = [];
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
    const dist = ARENA_RADIUS + 3.2 + (i % 3) * 2.3;
    const padGroup = new THREE.Group();
    padGroup.position.set(Math.cos(angle) * dist, -0.34, Math.sin(angle) * dist);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 14, 1, false, 0, Math.PI * 1.82), lilyMat);
    pad.rotation.y = angle;
    padGroup.add(pad);

    if (i % 3 === 0) {
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.32, 6), lotusMat);
      lotus.position.y = 0.16;
      lotus.rotation.x = Math.PI;
      padGroup.add(lotus);
    }

    worldGroup.add(padGroup);
    lilyPads.push({ mesh: padGroup, phase: i * 0.8, baseY: -0.34 });
  }

  // 7. Drifting Soft Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const angle = (i / 8) * Math.PI * 2;
    const dist = 34 + (i % 3) * 12;
    cloud.position.set(Math.cos(angle) * dist, 15 + (i % 3) * 3.5, Math.sin(angle) * dist);

    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.7 - j * 0.25, 10, 8), cloudMat);
      puff.position.set((j - 1) * 1.4, j === 1 ? 0.35 : 0, 0);
      puff.scale.set(1.2, 0.72, 0.9);
      cloud.add(puff);
    }
    worldGroup.add(cloud);
    clouds.push({ mesh: cloud, angle, dist, speed: 0.025 + (i % 3) * 0.008 });
  }

  scene.add(worldGroup);

  return {
    obstacles,
    update(time) {
      lilyPads.forEach((l) => {
        l.mesh.position.y = l.baseY + Math.sin(time * 1.5 + l.phase) * 0.04;
      });
      clouds.forEach((c) => {
        c.angle += c.speed * 0.016;
        c.mesh.position.x = Math.cos(c.angle) * c.dist;
        c.mesh.position.z = Math.sin(c.angle) * c.dist;
        c.mesh.lookAt(0, c.mesh.position.y, 0);
      });
    },
  };
}

/**
 * Creates a collectible snack mesh: 'fish' (Cat favorite), 'cucumber' (Kappa favorite), or 'star' (+3 bonus).
 */
export function createSnackMesh(type) {
  const group = new THREE.Group();

  if (type === 'fish') {
    const fishMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.55,
      clearcoat: 0.7,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), fishMat);
    body.scale.set(0.65, 0.78, 1.35);
    body.castShadow = true;
    group.add(body);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 4), fishMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.58;
    group.add(tail);
  } else if (type === 'cucumber') {
    const cucMat = new THREE.MeshPhysicalMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      clearcoat: 0.5,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.68, 6, 12), cucMat);
    body.rotation.z = Math.PI / 4;
    body.castShadow = true;
    group.add(body);
  } else {
    const starMat = new THREE.MeshPhysicalMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      metalness: 0.7,
      clearcoat: 1.0,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), starMat);
    gem.castShadow = true;
    group.add(gem);
  }

  // Glowing ground ring
  const ringColor = type === 'fish' ? 0xfbbf24 : type === 'cucumber' ? 0x4ade80 : 0xf472b6;
  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = -0.52;
  group.add(ring);

  return group;
}
