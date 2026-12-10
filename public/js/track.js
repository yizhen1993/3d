import * as THREE from 'three';

export const LANE_WIDTH = 2.85;
export const LANES = [-LANE_WIDTH, 0, LANE_WIDTH];
export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 8;

// Shared geometries and materials to keep 60 FPS with zero GC churn
const MATS = {
  ballast: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 }),
  tie: new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 }),
  platform: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }),
  yellowLine: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
  gantry: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 }),
  barrierRed: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
  barrierWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
  barrierDark: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 }),
  rampYellow: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 }),
  coin: new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.9,
    clearcoat: 0.6,
  }),
  trainRoof: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.5 }),
  trainWindow: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 }),
  headlight: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  buildingMats: [
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.8 }),
  ],
  neonColors: [0x38bdf8, 0xf472b6, 0x4ade80, 0xfbbf24],
  trainColors: [
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.45, metalness: 0.35 }),
  ],
};

const GEOS = {
  ballast: new THREE.BoxGeometry(LANE_WIDTH * 3 + 2.2, 0.4, CHUNK_LENGTH),
  tie: new THREE.BoxGeometry(1.75, 0.1, 0.28),
  rail: new THREE.BoxGeometry(0.1, 0.12, CHUNK_LENGTH),
  platform: new THREE.BoxGeometry(3.4, 0.85, CHUNK_LENGTH),
  yellowLine: new THREE.BoxGeometry(0.22, 0.02, CHUNK_LENGTH),
  post: new THREE.BoxGeometry(0.32, 6.4, 0.32),
  beam: new THREE.BoxGeometry(LANE_WIDTH * 3 + 3.4, 0.32, 0.36),
  coin: new THREE.CylinderGeometry(0.38, 0.38, 0.1, 16),
  lowBar: new THREE.BoxGeometry(2.15, 0.52, 0.25),
  lowLeg: new THREE.BoxGeometry(0.16, 1.05, 0.22),
  highSign: new THREE.BoxGeometry(2.2, 1.35, 0.3),
  highPost: new THREE.BoxGeometry(0.18, 2.75, 0.22),
  tallSign: new THREE.BoxGeometry(2.2, 2.7, 0.32),
  trainBody: new THREE.BoxGeometry(2.28, 2.55, 11.4),
  trainRoof: new THREE.BoxGeometry(2.12, 0.24, 11.2),
  trainFrontGlass: new THREE.BoxGeometry(1.8, 0.72, 0.08),
  headlight: new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12),
  ramp: new THREE.BoxGeometry(2.15, 0.2, 5.2),
  powerCore: new THREE.OctahedronGeometry(0.45, 0),
  powerRing: new THREE.TorusGeometry(0.62, 0.06, 8, 24),
};
GEOS.coin.rotateX(Math.PI / 2);
GEOS.headlight.rotateX(Math.PI / 2);

const POWER_COLORS = {
  magnet: 0xef4444,
  jetpack: 0x38bdf8,
  sneakers: 0x4ade80,
  multiplier: 0xa855f7,
};

function createTrainMesh(colorIdx, hasRamp, moving) {
  const group = new THREE.Group();
  const bodyMat = MATS.trainColors[colorIdx % MATS.trainColors.length];

  const body = new THREE.Mesh(GEOS.trainBody, bodyMat);
  body.position.y = 1.38;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roof = new THREE.Mesh(GEOS.trainRoof, MATS.trainRoof);
  roof.position.y = 2.74;
  roof.receiveShadow = true;
  group.add(roof);

  // Front windshield & headlights facing +Z (towards the runner)
  const glass = new THREE.Mesh(GEOS.trainFrontGlass, MATS.trainWindow);
  glass.position.set(0, 1.95, 5.71);
  group.add(glass);

  const lLight = new THREE.Mesh(GEOS.headlight, MATS.headlight);
  lLight.position.set(-0.68, 0.85, 5.71);
  group.add(lLight);

  const rLight = new THREE.Mesh(GEOS.headlight, MATS.headlight);
  rLight.position.set(0.68, 0.85, 5.71);
  group.add(rLight);

  if (hasRamp && !moving) {
    const ramp = new THREE.Mesh(GEOS.ramp, MATS.rampYellow);
    ramp.position.set(0, 1.32, 7.9);
    ramp.rotation.x = 0.56;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
  }

  return group;
}

function createBarrierMesh(kind) {
  const group = new THREE.Group();
  if (kind === 'low') {
    const legL = new THREE.Mesh(GEOS.lowLeg, MATS.barrierDark);
    legL.position.set(-0.9, 0.52, 0);
    legL.castShadow = true;
    const legR = new THREE.Mesh(GEOS.lowLeg, MATS.barrierDark);
    legR.position.set(0.9, 0.52, 0);
    legR.castShadow = true;
    const bar = new THREE.Mesh(GEOS.lowBar, MATS.barrierRed);
    bar.position.y = 0.88;
    bar.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.53, 0.27), MATS.barrierWhite);
    stripe.position.y = 0.88;
    group.add(legL, legR, bar, stripe);
  } else if (kind === 'high') {
    // High sign with 1.25 unit clearance underneath so rolling fits cleanly!
    const postL = new THREE.Mesh(GEOS.highPost, MATS.barrierDark);
    postL.position.set(-1.0, 1.38, 0);
    postL.castShadow = true;
    const postR = new THREE.Mesh(GEOS.highPost, MATS.barrierDark);
    postR.position.set(1.0, 1.38, 0);
    postR.castShadow = true;
    const sign = new THREE.Mesh(GEOS.highSign, MATS.barrierRed);
    sign.position.y = 2.02;
    sign.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 0.32), MATS.barrierWhite);
    stripe.position.y = 2.02;
    group.add(postL, postR, sign, stripe);
  } else {
    const wall = new THREE.Mesh(GEOS.tallSign, MATS.barrierRed);
    wall.position.y = 1.35;
    wall.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.45, 0.34), MATS.barrierWhite);
    band.position.y = 1.5;
    group.add(wall, band);
  }
  return group;
}

function createPowerupMesh(type) {
  const group = new THREE.Group();
  const color = POWER_COLORS[type] || 0xffffff;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.4,
    clearcoat: 0.9,
  });
  const core = new THREE.Mesh(GEOS.powerCore, mat);
  const ring = new THREE.Mesh(GEOS.powerRing, mat);
  group.add(core, ring);
  return group;
}

export class EndlessTrack {
  constructor(scene) {
    this.scene = scene;
    this.chunks = [];
    this.activeObstacles = [];
    this.activeCoins = [];
    this.activePowerups = [];
    this.skyCoins = [];
    this.nextChunkZ = 0;
    this.chunkCounter = 0;

    this.buildSkyAndGround();
    for (let i = 0; i < CHUNK_COUNT; i++) {
      this.chunks.push(this.createStaticChunk());
    }
  }

  buildSkyAndGround() {
    // Sunset-to-blue vibrant city sky gradient
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.55, '#38bdf8');
    g.addColorStop(0.85, '#fed7aa');
    g.addColorStop(1, '#fb7185');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false }));
    this.scene.add(sky);
  }

  createStaticChunk() {
    const group = new THREE.Group();

    // Ballast bed
    const ballast = new THREE.Mesh(GEOS.ballast, MATS.ballast);
    ballast.position.y = -0.22;
    ballast.receiveShadow = true;
    group.add(ballast);

    // Three tracks (ties + rails)
    for (const lx of LANES) {
      for (let z = -CHUNK_LENGTH / 2 + 1; z < CHUNK_LENGTH / 2; z += 1.6) {
        const tie = new THREE.Mesh(GEOS.tie, MATS.tie);
        tie.position.set(lx, 0.01, z);
        tie.receiveShadow = true;
        group.add(tie);
      }
      const railL = new THREE.Mesh(GEOS.rail, MATS.rail);
      railL.position.set(lx - 0.62, 0.08, 0);
      const railR = new THREE.Mesh(GEOS.rail, MATS.rail);
      railR.position.set(lx + 0.62, 0.08, 0);
      group.add(railL, railR);
    }

    // Side concrete subway platforms + yellow safety strips
    for (const side of [-1, 1]) {
      const px = side * (LANE_WIDTH * 1.5 + 2.45);
      const plat = new THREE.Mesh(GEOS.platform, MATS.platform);
      plat.position.set(px, 0.25, 0);
      plat.receiveShadow = true;
      group.add(plat);

      const line = new THREE.Mesh(GEOS.yellowLine, MATS.yellowLine);
      line.position.set(px - side * 1.4, 0.69, 0);
      group.add(line);

      // Skyline buildings outside platforms
      for (let z = -8; z <= 8; z += 8) {
        const h = 8 + Math.random() * 14;
        const w = 4.2 + Math.random() * 2.5;
        const bMat = MATS.buildingMats[Math.floor(Math.random() * MATS.buildingMats.length)];
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6.8), bMat);
        bldg.position.set(side * (LANE_WIDTH * 1.5 + 6.8 + w * 0.4), h * 0.5 - 0.5, z);
        group.add(bldg);

        if (Math.random() < 0.65) {
          const neonColor = MATS.neonColors[Math.floor(Math.random() * MATS.neonColors.length)];
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.2, 1.3, 3.6),
            new THREE.MeshBasicMaterial({ color: neonColor })
          );
          sign.position.set(side * (LANE_WIDTH * 1.5 + 4.3), 3.6 + Math.random() * 3, z);
          group.add(sign);
        }
      }
    }

    // Overhead catenary gantry arch
    const postL = new THREE.Mesh(GEOS.post, MATS.gantry);
    postL.position.set(-(LANE_WIDTH * 1.5 + 1.3), 3.1, 0);
    const postR = new THREE.Mesh(GEOS.post, MATS.gantry);
    postR.position.set(LANE_WIDTH * 1.5 + 1.3, 3.1, 0);
    const beam = new THREE.Mesh(GEOS.beam, MATS.gantry);
    beam.position.set(0, 6.2, 0);
    group.add(postL, postR, beam);

    this.scene.add(group);
    return { group, zCenter: 0 };
  }

  reset() {
    this.activeObstacles.forEach((o) => this.scene.remove(o.mesh));
    this.activeCoins.forEach((c) => this.scene.remove(c.mesh));
    this.activePowerups.forEach((p) => this.scene.remove(p.mesh));
    this.skyCoins.forEach((c) => this.scene.remove(c.mesh));
    this.activeObstacles = [];
    this.activeCoins = [];
    this.activePowerups = [];
    this.skyCoins = [];

    this.chunkCounter = 0;
    this.nextChunkZ = 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const zCenter = -i * CHUNK_LENGTH;
      this.chunks[i].zCenter = zCenter;
      this.chunks[i].group.position.z = zCenter;
      this.nextChunkZ = zCenter - CHUNK_LENGTH;
      // Keep first 2 chunks safe for clean takeoff!
      if (i >= 2) {
        this.populateChunk(zCenter, i);
      } else if (i === 1) {
        this.spawnCoinLine(0, zCenter + 4, zCenter - 8, 5, 0.85);
      }
    }
  }

  populateChunk(zCenter, idx) {
    this.chunkCounter += 1;
    const laneOrder = [0, 1, 2].sort(() => Math.random() - 0.5);
    const pattern = Math.random();

    if (pattern < 0.42) {
      // Trains in 1 or 2 lanes, one lane open or ramp onto roof
      const trainLane = laneOrder[0];
      const hasRamp = Math.random() < 0.62;
      const moving = !hasRamp && idx > 4 && Math.random() < 0.45;
      this.spawnTrain(trainLane, zCenter, hasRamp, moving);

      if (hasRamp) {
        // Arc of bonus coins across the train roof!
        this.spawnCoinLine(trainLane, zCenter + 4.5, zCenter - 4.5, 5, 3.55);
      }

      // Secondary barrier in another lane (leave 1 lane open or jumpable)
      const secondLane = laneOrder[1];
      this.spawnBarrier(secondLane, zCenter - 5, Math.random() < 0.5 ? 'low' : 'high');
      this.spawnCoinLine(laneOrder[2], zCenter + 8, zCenter - 8, 5, 0.85);
    } else if (pattern < 0.78) {
      // Hurdles & high signs across lanes
      const kindA = Math.random() < 0.5 ? 'low' : 'high';
      const kindB = Math.random() < 0.5 ? 'low' : 'tall';
      this.spawnBarrier(laneOrder[0], zCenter + 4, kindA);
      this.spawnBarrier(laneOrder[1], zCenter - 4, kindB);
      if (kindA === 'low') {
        this.spawnCoinArc(laneOrder[0], zCenter + 4);
      }
      this.spawnCoinLine(laneOrder[2], zCenter + 6, zCenter - 6, 4, 0.85);
    } else {
      // Double trains with guaranteed clear/ramp lane
      this.spawnTrain(laneOrder[0], zCenter, true, false);
      this.spawnTrain(laneOrder[1], zCenter - 2, false, Math.random() < 0.35);
      this.spawnCoinLine(laneOrder[0], zCenter + 4, zCenter - 4, 4, 3.55);
      this.spawnCoinLine(laneOrder[2], zCenter + 8, zCenter - 8, 5, 0.85);
    }

    // Periodic Power-Up spawn
    if (this.chunkCounter % 4 === 0) {
      const types = ['magnet', 'jetpack', 'sneakers', 'multiplier'];
      const pType = types[Math.floor(Math.random() * types.length)];
      const openLane = laneOrder[2];
      this.spawnPowerup(pType, openLane, zCenter + 2);
    }
  }

  spawnTrain(lane, zCenter, hasRamp, moving) {
    const colorIdx = Math.floor(Math.random() * MATS.trainColors.length);
    const mesh = createTrainMesh(colorIdx, hasRamp, moving);
    mesh.position.set(LANES[lane], 0, zCenter);
    this.scene.add(mesh);

    this.activeObstacles.push({
      type: 'train',
      lane,
      z: zCenter,
      halfLen: 5.65,
      height: 2.86,
      hasRamp,
      rampZStart: zCenter + 10.2,
      rampZEnd: zCenter + 5.65,
      speed: moving ? 10.5 : 0,
      mesh,
    });
  }

  spawnBarrier(lane, zPos, kind) {
    const mesh = createBarrierMesh(kind);
    mesh.position.set(LANES[lane], 0, zPos);
    this.scene.add(mesh);

    this.activeObstacles.push({
      type: kind, // 'low' | 'high' | 'tall'
      lane,
      z: zPos,
      halfLen: 0.45,
      height: kind === 'low' ? 1.15 : 2.75,
      minPassY: kind === 'high' ? 1.25 : 99,
      speed: 0,
      mesh,
    });
  }

  spawnCoinLine(lane, zStart, zEnd, count, y) {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      const z = zStart + (zEnd - zStart) * t;
      this.addCoin(LANES[lane], y, z, false);
    }
  }

  spawnCoinArc(lane, zCenter) {
    const offsets = [-3.2, -1.6, 0, 1.6, 3.2];
    offsets.forEach((dz, i) => {
      const arch = Math.sin((i / (offsets.length - 1)) * Math.PI) * 1.45;
      this.addCoin(LANES[lane], 0.9 + arch, zCenter + dz, false);
    });
  }

  spawnSkyJetpackCoins(zStart) {
    for (let i = 0; i < 24; i++) {
      const lane = Math.floor(i / 6) % 3;
      this.addCoin(LANES[lane], 6.4, zStart - i * 3.0, true);
    }
  }

  addCoin(x, y, z, isSky) {
    const mesh = new THREE.Mesh(GEOS.coin, MATS.coin);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const list = isSky ? this.skyCoins : this.activeCoins;
    list.push({ mesh, x, y, z, collected: false });
  }

  spawnPowerup(type, lane, z) {
    const mesh = createPowerupMesh(type);
    mesh.position.set(LANES[lane], 1.15, z);
    this.scene.add(mesh);
    this.activePowerups.push({ type, lane, x: LANES[lane], y: 1.15, z, mesh, collected: false });
  }

  update(dt, playerZ, elapsed) {
    // Move oncoming trains
    for (const obs of this.activeObstacles) {
      if (obs.speed > 0 && obs.z < playerZ + 20 && obs.z > playerZ - 140) {
        obs.z += obs.speed * dt;
        obs.mesh.position.z = obs.z;
      }
    }

    // Recycle passed chunks ahead of player
    for (const chunk of this.chunks) {
      if (chunk.zCenter > playerZ + CHUNK_LENGTH * 1.1) {
        chunk.zCenter = this.nextChunkZ;
        chunk.group.position.z = this.nextChunkZ;
        this.populateChunk(this.nextChunkZ, this.chunkCounter);
        this.nextChunkZ -= CHUNK_LENGTH;
      }
    }

    // Spin coins and powerups
    for (const c of this.activeCoins) {
      c.mesh.rotation.y += dt * 3.5;
    }
    for (const c of this.skyCoins) {
      c.mesh.rotation.y += dt * 3.5;
    }
    for (const p of this.activePowerups) {
      p.mesh.rotation.y += dt * 2.5;
      p.mesh.position.y = p.y + Math.sin(elapsed * 4) * 0.16;
    }

    // Cleanup passed objects behind camera
    const pruneZ = playerZ + 18;
    this.activeObstacles = this.activeObstacles.filter((o) => {
      if (o.z > pruneZ) {
        this.scene.remove(o.mesh);
        return false;
      }
      return true;
    });
    this.activeCoins = this.activeCoins.filter((c) => {
      if (c.collected || c.z > pruneZ) {
        this.scene.remove(c.mesh);
        return false;
      }
      return true;
    });
    this.skyCoins = this.skyCoins.filter((c) => {
      if (c.collected || c.z > pruneZ) {
        this.scene.remove(c.mesh);
        return false;
      }
      return true;
    });
    this.activePowerups = this.activePowerups.filter((p) => {
      if (p.collected || p.z > pruneZ) {
        this.scene.remove(p.mesh);
        return false;
      }
      return true;
    });
  }
}
