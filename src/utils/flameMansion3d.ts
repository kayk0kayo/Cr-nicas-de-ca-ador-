import * as THREE from 'three';
import { Vec2XZ } from './thunderMountain3d';
import {
  createChochinLanternTexture,
  createNaturalRockTexture,
  createStoneToroWindowTexture,
} from './textures';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  computeComboSlashPose,
  createUkiyoeSlashPool,
  type UkiyoeSlashQuality,
} from './ukiyoeSlashVfx';

export const FLAME_MANSION_ID = 7;
export const FLAME_MANSION_CENTER: Vec2XZ = { x: -1500, z: 0 }; // 1,500m (1.5 km) straight West of Village 1
export const FLAME_MANSION_WALL_RADIUS = 38.0;
export const FLAME_MANSION_ONI_BAN_RADIUS = 40.5;
export const FLAME_MANSION_EAST_GATE_ANGLE = Math.PI * 0.5; // +X East facing Village 1 trail

// Compound Interior Landmark Coordinates (all inside walled Flame Mansion courtyard)
export const FLAME_MANSION_HOUSE_POS: Vec2XZ = { x: -1514.0, z: 0 };
export const FLAME_MANSION_MASTER_POS: Vec2XZ = { x: -1503.5, z: 2.2 };
export const FLAME_MANSION_TRAINING_CENTER: Vec2XZ = { x: -1488.5, z: -15.5 };
export const FLAME_MANSION_DUMMY_POS: Vec2XZ = { x: -1488.5, z: -15.5 };
export const FLAME_MANSION_SPAWN_POS: Vec2XZ = { x: -1493.5, z: 15.5 };

/**
 * Builds the ~1,500m (1.5 km) guided dirt trail waypoints from Village 1's West Gate
 * straight west through gentle forest curves into the Mansão das Chamas East Gate.
 */
export function buildFlameMansionTrailWaypoints(
  v1Center: Vec2XZ,
  v1Radius: number
): Vec2XZ[] {
  const startX = v1Center.x - (v1Radius + 3.5);
  const startZ = v1Center.z;
  const gateEntryX = FLAME_MANSION_CENTER.x + FLAME_MANSION_WALL_RADIUS + 2.5;
  const gateEntryZ = FLAME_MANSION_CENTER.z;

  const pts: Vec2XZ[] = [
    { x: startX, z: startZ },
    { x: startX - 18, z: startZ },
  ];

  // Gentle sweeping Taishō forest carriage trail over ~1.42 km
  const steps = 34;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const lx = THREE.MathUtils.lerp(startX - 18, gateEntryX, f);
    const envelope = Math.sin(f * Math.PI);
    const swayZ =
      (Math.sin(f * Math.PI * 3.0) * 16 + Math.cos(f * Math.PI * 5.0) * 6.5) * envelope;
    pts.push({
      x: lx,
      z: startZ + swayZ,
    });
  }

  // Straight ceremonial approach through the East Fortress Gate into the stone courtyard
  pts.push({ x: gateEntryX, z: gateEntryZ });
  pts.push({ x: FLAME_MANSION_CENTER.x + 26, z: FLAME_MANSION_CENTER.z });
  pts.push({ x: FLAME_MANSION_CENTER.x + 8, z: FLAME_MANSION_CENTER.z });
  return pts;
}

export interface FlameMansionCompoundResult {
  root: THREE.Group;
  dummyPivot: THREE.Group;
  dummyWorldPos: THREE.Vector3;
  dummyBasePos: THREE.Vector3;
  dummyHitFlashMat: THREE.MeshLambertMaterial;
  spawnShrineWorldPos: THREE.Vector3;
  spawnMarkerMesh: THREE.Mesh;
  spawnOrbMesh: THREE.Mesh;
  spawnOrbMat: THREE.MeshBasicMaterial;
  spawnMarkerBaseY: number;
  spawnOrbBaseY: number;
  brazierFlames: THREE.Mesh[];
  dispose: () => void;
}

function createFlameKanjiBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, 0, 256, 512);

  // Gold embroidered border + flame gradient band
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 484);

  const grad = ctx.createLinearGradient(0, 320, 0, 490);
  grad.addColorStop(0, 'rgba(249,115,22,0)');
  grad.addColorStop(0.55, 'rgba(249,115,22,0.55)');
  grad.addColorStop(1, 'rgba(250,204,21,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(20, 310, 216, 180);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 132px serif';
  ctx.fillText('炎', 128, 188);

  ctx.font = '800 32px serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('煉獄流', 128, 345);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Constructs the Mansão das Chamas compound (~1,500m West of Village 1):
 * - Grand Crimson & Dark Cedar Rengoku Estate with tiered kawara roofs & '炎' calligraphy banners
 * - Crimson cobblestone courtyard & radial stone paths linking East Gate, Mansion, Spawn Shrine, and Dojo
 * - Bronze Flame Braziers flanking the main approach
 * - Interactive Flame Training Yard & Scarred Flame Training Dummy
 * - Interactive Spawn Shrine #7 (Sakura/Crimson Vermilion)
 */
export function buildFlameMansionCompound(
  scene: THREE.Scene,
  groundHeightAt: (x: number, z: number) => number,
  addCircleCollider: (x: number, z: number, radius: number, kind?: 'wall' | 'building' | 'solid') => void,
  addBoxCollider: (minX: number, maxX: number, minZ: number, maxZ: number, kind?: 'wall' | 'building' | 'solid') => void,
  maxAniso: number
): FlameMansionCompoundResult {
  const root = new THREE.Group();
  root.name = 'FlameMansionCompound';
  const staticBatchGroup = new THREE.Group();
  staticBatchGroup.name = 'FlameMansionStaticBatch';
  root.add(staticBatchGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const rockTex = createNaturalRockTexture(maxAniso);
  texs.push(rockTex);
  const bannerTex = createFlameKanjiBannerTexture();
  texs.push(bannerTex);

  // Shared materials
  const stoneCourtyardMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x5c534c, map: rockTex })
  );
  const redStoneWalkMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x6d473f, map: rockTex })
  );
  const darkCedarMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x2f1c14 }));
  const crimsonLacquerMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x8b1e24 }));
  const goldTrimMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xd99b26 }));
  const warmPlasterMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xefe3cb }));
  const slateRoofMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x222630 }));
  const shojiGlowMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xfef3c7,
      emissive: 0xf97316,
      emissiveIntensity: 0.34,
    })
  );
  const bronzeMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x4b3d30 }));
  const bannerMat = trackMat(
    new THREE.MeshLambertMaterial({ map: bannerTex, side: THREE.DoubleSide })
  );
  const flameGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.92 })
  );
  const flameCoreMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.96 })
  );
  const flameChochinTex = createChochinLanternTexture('crimson');
  const flameChochinMat = trackMat(
    new THREE.MeshBasicMaterial({ map: flameChochinTex, color: 0xffedd5 })
  );
  const flameToroWinTex = createStoneToroWindowTexture();
  const flameToroWinMat = trackMat(
    new THREE.MeshBasicMaterial({ map: flameToroWinTex, color: 0xfff7ed })
  );

  const cx = FLAME_MANSION_CENTER.x;
  const cz = FLAME_MANSION_CENTER.z;
  const baseY = groundHeightAt(cx, cz);

  // 1. Central Plaza Cobblestone Disc & Stone Walkways
  const centralDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(11.5, 12.2, 0.14, 24)),
    stoneCourtyardMat
  );
  centralDisc.position.set(cx + 2, baseY + 0.04, cz);
  staticBatchGroup.add(centralDisc);

  // Main East-West ceremonial stone avenue from East Gate (cx + 38) to Mansion steps (cx - 6)
  const mainAve = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(45.0, 0.12, 4.6)),
    redStoneWalkMat
  );
  mainAve.position.set(cx + 16.5, baseY + 0.04, cz);
  staticBatchGroup.add(mainAve);

  // Walkway branch North -> Training Yard (z = -15.5) & South -> Spawn Shrine (z = +15.5)
  const northBranch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 0.12, 16.5)),
    redStoneWalkMat
  );
  northBranch.position.set(FLAME_MANSION_TRAINING_CENTER.x, baseY + 0.04, -7.8);
  staticBatchGroup.add(northBranch);

  const southBranch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 0.12, 16.5)),
    redStoneWalkMat
  );
  southBranch.position.set(FLAME_MANSION_SPAWN_POS.x, baseY + 0.04, 7.8);
  staticBatchGroup.add(southBranch);

  // 2. Grand Two-Tier Crimson Flame Mansion (facing +X East toward the arrival courtyard)
  const hx = FLAME_MANSION_HOUSE_POS.x;
  const hz = FLAME_MANSION_HOUSE_POS.z;
  const hy = groundHeightAt(hx, hz);

  // Raised stone foundation plinth
  const foundation = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12.2, 1.0, 16.4)),
    stoneCourtyardMat
  );
  foundation.position.set(hx, hy + 0.5, hz);
  staticBatchGroup.add(foundation);

  // Wooden Engawa veranda along East front (+X)
  const veranda = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.4, 0.24, 15.6)),
    darkCedarMat
  );
  veranda.position.set(hx + 6.9, hy + 0.94, hz);
  staticBatchGroup.add(veranda);

  // Grand entrance stairs on +X side
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 0.28, 4.8)),
      stoneCourtyardMat
    );
    step.position.set(hx + 8.3 + st * 0.65, hy + 0.72 - st * 0.26, hz);
    staticBatchGroup.add(step);
  }

  // First-floor main mansion body
  const lowerHall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10.8, 3.9, 14.6)),
    warmPlasterMat
  );
  lowerHall.position.set(hx, hy + 2.95, hz);
  staticBatchGroup.add(lowerHall);

  // Crimson corner pillars & structural beams
  const pillarPosZ = [-7.1, -3.5, 3.5, 7.1];
  for (let pi = 0; pi < pillarPosZ.length; pi++) {
    const pz = hz + pillarPosZ[pi];
    const pEast = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 4.1, 0.36)),
      crimsonLacquerMat
    );
    pEast.position.set(hx + 5.45, hy + 3.0, pz);
    staticBatchGroup.add(pEast);

    const pWest = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 4.1, 0.36)),
      crimsonLacquerMat
    );
    pWest.position.set(hx - 5.45, hy + 3.0, pz);
    staticBatchGroup.add(pWest);
  }

  // East Shoji sliding panels (warm inner orange firelight glow)
  for (const sOff of [-4.9, 0, 4.9]) {
    const shoji = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 2.75, 2.65)),
      shojiGlowMat
    );
    shoji.position.set(hx + 5.42, hy + 2.45, hz + sOff);
    staticBatchGroup.add(shoji);
  }

  // Crimson & Gold Hanging '炎' Banners flanking main entrance
  for (const bSign of [-1, 1]) {
    const banner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.15, 2.35)),
      bannerMat
    );
    banner.position.set(hx + 7.75, hy + 3.35, hz + bSign * 2.95);
    banner.rotation.y = Math.PI * 0.5;
    staticBatchGroup.add(banner);
  }

  // First-tier wide curved eaves roof
  const lowerRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(10.8, 2.45, 4)),
    slateRoofMat
  );
  lowerRoof.rotation.y = Math.PI * 0.25;
  lowerRoof.scale.set(1.02, 1.0, 1.24);
  lowerRoof.position.set(hx, hy + 5.85, hz);
  staticBatchGroup.add(lowerRoof);

  // Second-tier upper pavilion
  const upperHall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 2.75, 9.2)),
    crimsonLacquerMat
  );
  upperHall.position.set(hx - 0.3, hy + 7.1, hz);
  staticBatchGroup.add(upperHall);

  const upperShoji = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 1.75, 5.2)),
    shojiGlowMat
  );
  upperShoji.position.set(hx + 3.12, hy + 7.25, hz);
  staticBatchGroup.add(upperShoji);

  // Upper kawara roof & golden flame ridge ornament (Onigawara)
  const upperRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(7.2, 2.65, 4)),
    slateRoofMat
  );
  upperRoof.rotation.y = Math.PI * 0.25;
  upperRoof.scale.set(1.0, 1.0, 1.25);
  upperRoof.position.set(hx - 0.3, hy + 9.45, hz);
  staticBatchGroup.add(upperRoof);

  const roofRidge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.45, 0.45, 5.4)),
    goldTrimMat
  );
  roofRidge.position.set(hx - 0.3, hy + 10.65, hz);
  staticBatchGroup.add(roofRidge);

  for (const sEnd of [-2.8, 2.8]) {
    const ornament = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.42, 0)),
      goldTrimMat
    );
    ornament.position.set(hx - 0.3, hy + 10.95, hz + sEnd);
    staticBatchGroup.add(ornament);
  }

  // Register solid mansion box collider so player stays smoothly on the stairs/veranda edge
  addBoxCollider(hx - 6.2, hx + 6.4, hz - 8.2, hz + 8.2, 'building');

  // 3. Decorative Bronze Fire Braziers along the Courtyard Avenue
  const brazierFlames: THREE.Mesh[] = [];
  const brazierPositions: [number, number][] = [
    [cx + 28, cz - 3.6],
    [cx + 28, cz + 3.6],
    [cx + 12, cz - 4.2],
    [cx + 12, cz + 4.2],
    [hx + 8.6, hz - 3.6],
    [hx + 8.6, hz + 3.6],
  ];
  const brazierPedGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.45, 0.9, 8));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.28, 0.38, 8));
  const brazierFlameGeo = trackGeo(new THREE.ConeGeometry(0.36, 0.95, 7));
  const brazierCoreGeo = trackGeo(new THREE.ConeGeometry(0.2, 0.62, 6));

  brazierPositions.forEach(([bx, bz]) => {
    const by = groundHeightAt(bx, bz);
    const ped = new THREE.Mesh(brazierPedGeo, bronzeMat);
    ped.position.set(bx, by + 0.45, bz);
    staticBatchGroup.add(ped);

    const bowl = new THREE.Mesh(brazierBowlGeo, crimsonLacquerMat);
    bowl.position.set(bx, by + 1.0, bz);
    staticBatchGroup.add(bowl);

    const flameOuter = new THREE.Mesh(brazierFlameGeo, flameGlowMat);
    flameOuter.position.set(bx, by + 1.48, bz);
    root.add(flameOuter);
    brazierFlames.push(flameOuter);

    const flameInner = new THREE.Mesh(brazierCoreGeo, flameCoreMat);
    flameInner.position.set(bx, by + 1.38, bz);
    root.add(flameInner);
    brazierFlames.push(flameInner);

    addCircleCollider(bx, bz, 0.65, 'solid');
  });

  // 3B. Ornate Crimson Hanging Chōchin Lanterns along the Flame Mansion Veranda & Tiered Courtyard Stone Tōrō
  const mansionLanternPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const bulge = Math.sin(t * Math.PI);
    mansionLanternPts.push(new THREE.Vector2(0.16 + bulge * 0.11, (t - 0.5) * 0.58));
  }
  const mansionChochinGeo = trackGeo(new THREE.LatheGeometry(mansionLanternPts, 12));
  const mansionCapGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.07, 10));
  const mansionCordGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6));
  const mansionFinialGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.16, 8));

  [-6.2, -2.55, 2.55, 6.2].forEach((zOff) => {
    const lx = hx + 7.45;
    const lz = hz + zOff;
    const cord = new THREE.Mesh(mansionCordGeo, darkCedarMat);
    cord.position.set(lx, hy + 4.32, lz);
    staticBatchGroup.add(cord);
    const capTop = new THREE.Mesh(mansionCapGeo, darkCedarMat);
    capTop.position.set(lx, hy + 4.08, lz);
    staticBatchGroup.add(capTop);
    const body = new THREE.Mesh(mansionChochinGeo, flameChochinMat);
    body.position.set(lx, hy + 3.78, lz);
    staticBatchGroup.add(body);
    const capBot = new THREE.Mesh(mansionCapGeo, darkCedarMat);
    capBot.position.set(lx, hy + 3.48, lz);
    staticBatchGroup.add(capBot);
    const finial = new THREE.Mesh(mansionFinialGeo, goldTrimMat);
    finial.rotation.x = Math.PI;
    finial.position.set(lx, hy + 3.35, lz);
    staticBatchGroup.add(finial);
  });

  // Sculpted Stone Tōrō Lanterns illuminating Training Yard & Spawn Shrine paths
  const fmToroSpots: [number, number][] = [
    [FLAME_MANSION_TRAINING_CENTER.x - 5.2, FLAME_MANSION_TRAINING_CENTER.z + 5.2],
    [FLAME_MANSION_TRAINING_CENTER.x + 5.2, FLAME_MANSION_TRAINING_CENTER.z + 5.2],
    [FLAME_MANSION_SPAWN_POS.x - 3.6, FLAME_MANSION_SPAWN_POS.z - 3.2],
    [FLAME_MANSION_SPAWN_POS.x + 3.6, FLAME_MANSION_SPAWN_POS.z - 3.2],
  ];
  const fmPlinthGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.24, 0.7));
  const fmPostGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 1.18, 6));
  const fmShelfGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.12, 0.58));
  const fmBoxGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.46, 0.42));
  const fmRoofGeo = trackGeo(new THREE.ConeGeometry(0.6, 0.34, 4));
  const fmOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.1, 0));

  fmToroSpots.forEach(([lx, lz]) => {
    const ly = groundHeightAt(lx, lz);
    const plinth = new THREE.Mesh(fmPlinthGeo, stoneCourtyardMat);
    plinth.position.set(lx, ly + 0.12, lz);
    staticBatchGroup.add(plinth);
    const post = new THREE.Mesh(fmPostGeo, stoneCourtyardMat);
    post.position.set(lx, ly + 0.82, lz);
    staticBatchGroup.add(post);
    const shelf = new THREE.Mesh(fmShelfGeo, bronzeMat);
    shelf.position.set(lx, ly + 1.44, lz);
    staticBatchGroup.add(shelf);
    const box = new THREE.Mesh(fmBoxGeo, flameToroWinMat);
    box.position.set(lx, ly + 1.73, lz);
    staticBatchGroup.add(box);
    const roof = new THREE.Mesh(fmRoofGeo, slateRoofMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(lx, ly + 2.1, lz);
    staticBatchGroup.add(roof);
    const orb = new THREE.Mesh(fmOrbGeo, goldTrimMat);
    orb.position.set(lx, ly + 2.34, lz);
    staticBatchGroup.add(orb);
    addCircleCollider(lx, lz, 0.48, 'solid');
  });

  // 4. Flame Training Yard & Interactive Flame Training Dummy
  const dx = FLAME_MANSION_DUMMY_POS.x;
  const dz = FLAME_MANSION_DUMMY_POS.z;
  const dy = groundHeightAt(dx, dz);

  const dojoSandPad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.8, 7.2, 0.1, 24)),
    trackMat(new THREE.MeshLambertMaterial({ color: 0xc29e74 }))
  );
  dojoSandPad.position.set(dx, dy + 0.03, dz);
  staticBatchGroup.add(dojoSandPad);

  // Decorative wooden weapon rack on north edge of training yard
  const rackPostL = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 1.45, 0.18)),
    darkCedarMat
  );
  rackPostL.position.set(dx - 1.4, dy + 0.72, dz - 4.4);
  staticBatchGroup.add(rackPostL);
  const rackPostR = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 1.45, 0.18)),
    darkCedarMat
  );
  rackPostR.position.set(dx + 1.4, dy + 0.72, dz - 4.4);
  staticBatchGroup.add(rackPostR);
  const rackCross = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.0, 0.14, 0.16)),
    crimsonLacquerMat
  );
  rackCross.position.set(dx, dy + 1.25, dz - 4.4);
  staticBatchGroup.add(rackCross);
  addBoxCollider(dx - 1.65, dx + 1.65, dz - 4.65, dz - 4.15, 'solid');

  // Flame Training Dummy
  const dummyBasePos = new THREE.Vector3(dx, dy, dz);
  const dummyWorldPos = new THREE.Vector3(dx, dy + 1.35, dz);
  const dummyPivot = new THREE.Group();
  dummyPivot.position.copy(dummyBasePos);
  dummyPivot.userData = { isFlameMansionDummy: true };

  const dummyStand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 0.24, 10)),
    darkCedarMat
  );
  dummyStand.position.y = 0.12;
  dummyPivot.add(dummyStand);

  const dummyPole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 1.9, 8)),
    darkCedarMat
  );
  dummyPole.position.y = 0.95;
  dummyPivot.add(dummyPole);

  const dummyHitFlashMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xb97a46 }));
  const dummyTorso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.29, 0.25, 0.92, 10)),
    dummyHitFlashMat
  );
  dummyTorso.position.y = 1.25;
  dummyPivot.add(dummyTorso);

  const dummySash = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.28, 0.045, 6, 14)),
    crimsonLacquerMat
  );
  dummySash.rotation.x = Math.PI * 0.5;
  dummySash.position.y = 1.05;
  dummyPivot.add(dummySash);

  const dummyArms = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 1.18, 8)),
    darkCedarMat
  );
  dummyArms.rotation.z = Math.PI * 0.5;
  dummyArms.position.y = 1.48;
  dummyPivot.add(dummyArms);

  const dummyHead = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.22, 10, 10)),
    dummyHitFlashMat
  );
  dummyHead.position.y = 1.92;
  dummyPivot.add(dummyHead);

  root.add(dummyPivot);
  addCircleCollider(dx, dz, 0.55, 'solid');

  // 5. Interactive Spawn Shrine #7 (Mansão das Chamas)
  const sx = FLAME_MANSION_SPAWN_POS.x;
  const sz = FLAME_MANSION_SPAWN_POS.z;
  const sy = groundHeightAt(sx, sz);

  const shrinePlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.5, 1.8, 0.34, 8)),
    stoneCourtyardMat
  );
  shrinePlinth.position.set(sx, sy + 0.17, sz);
  staticBatchGroup.add(shrinePlinth);

  const shrinePillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.75, 1.55, 0.75)),
    crimsonLacquerMat
  );
  shrinePillar.position.set(sx, sy + 1.08, sz);
  staticBatchGroup.add(shrinePillar);

  const shrineCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.95, 0.55, 4)),
    slateRoofMat
  );
  shrineCap.rotation.y = Math.PI * 0.25;
  shrineCap.position.set(sx, sy + 2.08, sz);
  staticBatchGroup.add(shrineCap);

  const spawnOrbMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
  );
  const spawnOrbBaseY = sy + 2.55;
  const spawnOrbMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.26, 0)),
    spawnOrbMat
  );
  spawnOrbMesh.position.set(sx, spawnOrbBaseY, sz);
  root.add(spawnOrbMesh);

  const spawnMarkerBaseY = sy + 3.08;
  const spawnMarkerMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.18, 0)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 }))
  );
  spawnMarkerMesh.position.set(sx, spawnMarkerBaseY, sz);
  root.add(spawnMarkerMesh);
  addCircleCollider(sx, sz, 1.35, 'solid');

  // Batch static compound geometry cleanly
  batchStaticGroupByMaterial(staticBatchGroup);
  scene.add(root);

  return {
    root,
    dummyPivot,
    dummyWorldPos,
    dummyBasePos,
    dummyHitFlashMat,
    spawnShrineWorldPos: new THREE.Vector3(sx, sy, sz),
    spawnMarkerMesh,
    spawnOrbMesh,
    spawnOrbMat,
    spawnMarkerBaseY,
    spawnOrbBaseY,
    brazierFlames,
    dispose: () => {
      scene.remove(root);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

// ============================================================================
// ZERO-GC 3D DEMON SLAYER FLAME BREATHING COMBAT VFX SYSTEM
// Contoured Crimson/Orange/Solar-Gold Flame Crescents, Vortex Rings,
// Glowing Ember Shards, Flame Tiger Fangs (5th Form), & Rengoku Purgatory Dragon (9th Form)
// ============================================================================

export interface FlameCombatVfxSystem {
  emitBasicFlameSlash: (
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    isHeavy: boolean,
    comboStep: number,
    quality?: string
  ) => void;
  spawnFlameImpactBurst: (pos: THREE.Vector3, quality?: string) => void;
  triggerFlameFormVfx: (
    formIndex: number,
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    quality?: string
  ) => void;
  emitFlameSkillTrail: (
    formIndex: number,
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    progress: number,
    quality?: string
  ) => void;
  triggerFlameDodgeRoll: (
    origin: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality?: string
  ) => void;
  emitFlameDodgeTrail: (
    pos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality?: string,
    prevPos?: THREE.Vector3
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function createOutlinedFlamePlumeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Helper drawing a licking, swirling Ukiyo-e anime flame silhouette
  const drawFlameSilhouette = (scale: number, yShift: number) => {
    ctx.save();
    ctx.translate(128, 224 + yShift);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    // Right swirling incandescent flame lick
    ctx.bezierCurveTo(66, 8, 96, -40, 70, -96);
    ctx.bezierCurveTo(56, -74, 44, -84, 54, -128);
    ctx.bezierCurveTo(36, -106, 24, -150, 30, -190);
    // Central high flickering incandescent tip
    ctx.bezierCurveTo(10, -160, 6, -198, -2, -218);
    ctx.bezierCurveTo(-18, -174, -36, -144, -22, -108);
    // Left curling flame tongue
    ctx.bezierCurveTo(-42, -130, -58, -152, -54, -176);
    ctx.bezierCurveTo(-82, -124, -92, -58, -60, -10);
    ctx.bezierCurveTo(-40, 10, -22, 14, 0, 12);
    ctx.closePath();
    ctx.restore();
  };

  // 1. Bold Sumi-e pitch-black ink outer contour
  drawFlameSilhouette(1.04, 0);
  ctx.fillStyle = '#080505';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#060404';
  ctx.stroke();

  // 2. Crimson-to-vivid-orange blazing flame body
  drawFlameSilhouette(0.93, -2);
  const orangeGrad = ctx.createLinearGradient(128, 228, 128, 20);
  orangeGrad.addColorStop(0, '#b91c1c');
  orangeGrad.addColorStop(0.32, '#ea580c');
  orangeGrad.addColorStop(0.7, '#f97316');
  orangeGrad.addColorStop(1, '#fb923c');
  ctx.fillStyle = orangeGrad;
  ctx.fill();

  // 3. Inner Sumi-e accent contour separating orange & solar-yellow tongues
  drawFlameSilhouette(0.75, -4);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(18, 9, 7, 0.86)';
  ctx.stroke();

  // 4. Incandescent solar-yellow flame tongue
  const yellowGrad = ctx.createLinearGradient(128, 218, 128, 44);
  yellowGrad.addColorStop(0, '#f59e0b');
  yellowGrad.addColorStop(0.45, '#facc15');
  yellowGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = yellowGrad;
  ctx.fill();

  // 5. White-hot incandescent heart + floating ink-ringed fire sparks
  drawFlameSilhouette(0.45, -7);
  const coreGrad = ctx.createRadialGradient(128, 174, 4, 128, 150, 66);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.58, '#fef9c3');
  coreGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fill();

  const sparkPts = [
    [62, 54, 5.2],
    [188, 62, 5.0],
    [94, 28, 4.4],
    [162, 34, 4.6],
    [48, 108, 4.2],
  ];
  for (const [sx, sy, sr] of sparkPts) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr + 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#080505';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOutlinedFlameRibbonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  // Horizontal swept Ukiyo-e trail of licking orange & yellow flames with bold black outlines
  const drawRibbonWave = (yCenter: number, halfH: number, waveAmp: number, phase = 0) => {
    ctx.beginPath();
    const steps = 56;
    // Upper serrated flame edge
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = 12 + f * 488;
      const env = Math.pow(Math.sin(f * Math.PI), 0.52);
      const lick =
        Math.sin(f * Math.PI * 7.5 + phase) * waveAmp * 0.55 +
        Math.abs(Math.sin(f * Math.PI * 12.0 + 0.6)) * waveAmp * 0.68;
      const y = yCenter - (halfH + lick) * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    // Lower serrated flame edge
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const x = 12 + f * 488;
      const env = Math.pow(Math.sin(f * Math.PI), 0.52);
      const lick =
        Math.cos(f * Math.PI * 6.5 + phase) * waveAmp * 0.48 +
        Math.abs(Math.sin(f * Math.PI * 10.0)) * waveAmp * 0.52;
      const y = yCenter + (halfH * 0.85 + lick) * env;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // 1. Thick pitch-black Sumi-e contour
  drawRibbonWave(64, 34, 22);
  ctx.fillStyle = '#080505';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#060404';
  ctx.stroke();

  // 2. Vibrant crimson-orange outer flame stream
  drawRibbonWave(64, 27, 18);
  const orangeStream = ctx.createLinearGradient(14, 64, 498, 64);
  orangeStream.addColorStop(0, '#b91c1c');
  orangeStream.addColorStop(0.24, '#f97316');
  orangeStream.addColorStop(0.74, '#fb923c');
  orangeStream.addColorStop(1, '#dc2626');
  ctx.fillStyle = orangeStream;
  ctx.fill();

  // 3. Secondary dark ink streak separating orange and yellow bands
  drawRibbonWave(64, 17, 12, 0.35);
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = 'rgba(14, 8, 7, 0.82)';
  ctx.stroke();

  // 4. Incandescent golden-yellow core flame stream
  const yellowStream = ctx.createLinearGradient(14, 64, 498, 64);
  yellowStream.addColorStop(0, '#f59e0b');
  yellowStream.addColorStop(0.3, '#facc15');
  yellowStream.addColorStop(0.7, '#fef08a');
  yellowStream.addColorStop(1, '#facc15');
  ctx.fillStyle = yellowStream;
  ctx.fill();

  // 5. Blazing white-yellow incandescent center streak + outlined sparks
  drawRibbonWave(64, 7.5, 5, 0.6);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();

  for (let i = 0; i < 8; i++) {
    const bx = 64 + i * 54;
    const by = i % 2 === 0 ? 20 + (i % 3) * 4 : 104 - (i % 3) * 4;
    const br = 3.0 + (i % 2) * 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, br + 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#080505';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fb923c';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFlameCrescentTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Sumi-e black ink outer rim around fiery jagged crescent arc (Demon Slayer Flame aesthetic)
  ctx.save();
  ctx.translate(128, 128);

  const drawLickArc = (
    rOuter: number,
    rInner: number,
    fillStyle: string | CanvasGradient,
    serration: number,
    strokeStyle?: string,
    lineWidth = 0
  ) => {
    ctx.beginPath();
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = -Math.PI * 0.76 + f * Math.PI * 1.52;
      const taper = Math.pow(Math.sin(f * Math.PI), 0.72);
      const tongue =
        serration > 0
          ? (Math.abs(Math.sin(f * Math.PI * 12)) * 0.75 +
              Math.abs(Math.cos(f * Math.PI * 6.5)) * 0.35) *
            serration *
            taper
          : 0;
      const r = rOuter + tongue;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const a = -Math.PI * 0.76 + f * Math.PI * 1.52;
      const taper = Math.pow(Math.sin(f * Math.PI), 0.72);
      const r = THREE.MathUtils.lerp(rOuter, rInner, taper);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle && lineWidth > 0) {
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = strokeStyle;
      ctx.stroke();
    }
  };

  // 1. Bold black ink border
  drawLickArc(114, 62, 'rgba(12, 7, 7, 0.97)', 13, '#070404', 5);

  // 2. Deep crimson-to-blazing-orange outer fire
  const crimsonGrad = ctx.createRadialGradient(0, 0, 48, 0, 0, 120);
  crimsonGrad.addColorStop(0.42, '#dc2626');
  crimsonGrad.addColorStop(0.72, '#f97316');
  crimsonGrad.addColorStop(0.95, '#ea580c');
  crimsonGrad.addColorStop(1, '#7f1d1d');
  drawLickArc(108, 68, crimsonGrad, 11);

  // 3. Secondary ink flame-separation contour + bright solar-gold core flame
  const goldGrad = ctx.createRadialGradient(0, 0, 62, 0, 0, 104);
  goldGrad.addColorStop(0, '#fffbeb');
  goldGrad.addColorStop(0.45, '#fef08a');
  goldGrad.addColorStop(0.8, '#facc15');
  goldGrad.addColorStop(1, '#f97316');
  drawLickArc(99, 77, goldGrad, 6.5, 'rgba(16, 9, 7, 0.8)', 3);

  // 4. White-hot incandescent inner spine + ink-ringed fire embers
  drawLickArc(92, 85, '#ffffff', 3);
  for (let i = 0; i < 16; i++) {
    const f = i / 15;
    const a = -Math.PI * 0.66 + f * Math.PI * 1.32;
    const r = 106 + (i % 3) * 4.5;
    const rad = 2.6 + (i % 2) * 1.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rad + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#080505';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rad, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fb923c';
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlackOutlinedScorchedEmberTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  // Ragged, scorched ember coal shard + satellite charred flecks with bold pitch-black ink contour
  ctx.beginPath();
  ctx.moveTo(106, 62);
  ctx.lineTo(84, 34);
  ctx.lineTo(66, 40);
  ctx.lineTo(44, 24);
  ctx.lineTo(26, 46);
  ctx.lineTo(34, 62);
  ctx.lineTo(16, 82);
  ctx.lineTo(42, 96);
  ctx.lineTo(64, 86);
  ctx.lineTo(88, 98);
  ctx.lineTo(98, 76);
  ctx.closePath();

  // Thick pitch-black Sumi-e contour (stays near black under instanceColor tinting)
  ctx.strokeStyle = '#070404';
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Scorched/charred dark umber outer edge -> blazing orange -> incandescent gold center
  const emberGrad = ctx.createRadialGradient(64, 64, 4, 62, 62, 46);
  emberGrad.addColorStop(0.0, '#fffbeb');
  emberGrad.addColorStop(0.28, '#fde047');
  emberGrad.addColorStop(0.62, '#f97316');
  emberGrad.addColorStop(0.84, '#9a3412');
  emberGrad.addColorStop(1.0, '#451a03');
  ctx.fillStyle = emberGrad;
  ctx.fill();

  // Inner charred crack/soot strokes for scorched ("chamuscado") look
  ctx.strokeStyle = 'rgba(12, 6, 4, 0.78)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 48);
  ctx.lineTo(54, 60);
  ctx.lineTo(44, 78);
  ctx.moveTo(76, 44);
  ctx.lineTo(68, 62);
  ctx.stroke();

  // Loose flying black-outlined soot/ember flecks around the main coal
  const flecks: Array<[number, number, number, string]> = [
    [22, 24, 5.4, '#f97316'],
    [104, 30, 4.6, '#fde047'],
    [106, 98, 4.8, '#fb923c'],
    [26, 108, 4.2, '#7c2d12'],
  ];
  for (const [fx, fy, fr, fcol] of flecks) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr + 3.0, 0, Math.PI * 2);
    ctx.fillStyle = '#070404';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fillStyle = fcol;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createFlameCombatVfxSystem(scene: THREE.Scene): FlameCombatVfxSystem {
  const root = new THREE.Group();
  root.name = 'FlameCombatVfxRoot';
  scene.add(root);

  const ukiyoeSlashPool = createUkiyoeSlashPool(root, 'flame', 16, 12);

  const crescentTex = createFlameCrescentTexture();
  const crescentGeo = new THREE.PlaneGeometry(3.35, 3.35);
  crescentGeo.rotateX(-Math.PI * 0.5);

  const MAX_CRESCENTS = 28;
  interface CrescentSlot {
    active: boolean;
    age: number;
    maxAge: number;
    startScale: number;
    endScale: number;
    spinRate: number;
    vx: number;
    vy: number;
    vz: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const crescents: CrescentSlot[] = [];
  for (let i = 0; i < MAX_CRESCENTS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: crescentTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(crescentGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    crescents.push({
      active: false,
      age: 0,
      maxAge: 0.35,
      startScale: 0.7,
      endScale: 1.5,
      spinRate: 4,
      vx: 0,
      vy: 0,
      vz: 0,
      mesh,
      mat,
    });
  }
  let crescentCursor = 0;

  // Expanding Fire Vortex Rings
  const MAX_RINGS = 26;
  const ringGeo = new THREE.RingGeometry(0.66, 1.0, 32);
  ringGeo.rotateX(-Math.PI * 0.5);
  interface RingSlot {
    active: boolean;
    age: number;
    maxAge: number;
    startScale: number;
    endScale: number;
    riseSpeed: number;
    spinRate: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const rings: RingSlot[] = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf97316 : 0xfacc15,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    rings.push({
      active: false,
      age: 0,
      maxAge: 0.45,
      startScale: 0.5,
      endScale: 3.5,
      riseSpeed: 0.8,
      spinRate: 0,
      mesh,
      mat,
    });
  }
  let ringCursor = 0;

  // Instanced Velocity-Stretched Incandescent Ember & Helical Spark Pool
  const MAX_EMBERS = 340;
  const emberGeo = new THREE.OctahedronGeometry(0.105, 0);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, MAX_EMBERS);
  emberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  emberMesh.frustumCulled = false;

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _velDir = new THREE.Vector3();
  const FLAME_PALETTE = [0xdc2626, 0xf97316, 0xfacc15, 0xfef08a, 0xfffbeb, 0xea580c];
  for (let i = 0; i < MAX_EMBERS; i++) {
    _dummy.position.set(0, -999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    emberMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHex(FLAME_PALETTE[i % FLAME_PALETTE.length]);
    emberMesh.setColorAt(i, _col);
  }
  if (emberMesh.instanceColor) emberMesh.instanceColor.needsUpdate = true;
  root.add(emberMesh);

  interface EmberSlot {
    active: boolean;
    age: number;
    maxAge: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    scale: number;
    spin: number;
    buoyancy: number;
    swirlRate: number;
    pivotX: number;
    pivotZ: number;
  }
  const embers: EmberSlot[] = Array.from({ length: MAX_EMBERS }, () => ({
    active: false,
    age: 0,
    maxAge: 0.5,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    spin: 0,
    buoyancy: 1.8,
    swirlRate: 0,
    pivotX: 0,
    pivotZ: 0,
  }));
  let emberCursor = 0;

  // Instanced Black-Outlined Scorched Embers (Crossed 2-plane 3D cards for crisp loose scorched basic attack wake)
  const MAX_OUTLINED_EMBERS = 180;
  const outlinedEmberTex = createBlackOutlinedScorchedEmberTexture();
  const oePos = new Float32Array([
    -0.21, -0.21, 0,
     0.21, -0.21, 0,
     0.21,  0.21, 0,
    -0.21,  0.21, 0,
    -0.21, 0, -0.21,
     0.21, 0, -0.21,
     0.21, 0,  0.21,
    -0.21, 0,  0.21,
  ]);
  const oeUvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const outlinedEmberGeo = new THREE.BufferGeometry();
  outlinedEmberGeo.setAttribute('position', new THREE.BufferAttribute(oePos, 3));
  outlinedEmberGeo.setAttribute('uv', new THREE.BufferAttribute(oeUvs, 2));
  outlinedEmberGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const outlinedEmberMat = new THREE.MeshBasicMaterial({
    map: outlinedEmberTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.14,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const outlinedEmberMesh = new THREE.InstancedMesh(
    outlinedEmberGeo,
    outlinedEmberMat,
    MAX_OUTLINED_EMBERS
  );
  outlinedEmberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  outlinedEmberMesh.frustumCulled = false;
  outlinedEmberMesh.renderOrder = 5;
  const OUTLINED_EMBER_TINTS = [0xffffff, 0xfef08a, 0xfdba74, 0xfb923c, 0xc2410c, 0x78350f];
  for (let i = 0; i < MAX_OUTLINED_EMBERS; i++) {
    _dummy.position.set(0, -999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    outlinedEmberMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHex(OUTLINED_EMBER_TINTS[i % OUTLINED_EMBER_TINTS.length]);
    outlinedEmberMesh.setColorAt(i, _col);
  }
  if (outlinedEmberMesh.instanceColor) outlinedEmberMesh.instanceColor.needsUpdate = true;
  root.add(outlinedEmberMesh);

  interface OutlinedEmberSlot {
    active: boolean;
    age: number;
    maxAge: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    scale: number;
    spin: number;
    spinRate: number;
    buoyancy: number;
    tintHex: number;
  }
  const outlinedEmbers: OutlinedEmberSlot[] = Array.from({ length: MAX_OUTLINED_EMBERS }, () => ({
    active: false,
    age: 0,
    maxAge: 0.45,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    spin: 0,
    spinRate: 4,
    buoyancy: 2.2,
    tintHex: 0xffffff,
  }));
  let outlinedEmberCursor = 0;

  // Outlined Incandescent Flame Plumes & Swept Yellow/Orange Flame Ribbons (used in ALL 9 forms & Flame Dash!)
  const dodgePlumeTex = createOutlinedFlamePlumeTexture();
  const dodgeRibbonTex = createOutlinedFlameRibbonTexture();
  const dodgePlumeGeo = new THREE.PlaneGeometry(1.68, 2.18);
  dodgePlumeGeo.translate(0, 0.88, 0);
  const dodgeTrailGeo = new THREE.PlaneGeometry(2.9, 1.38);

  const MAX_DODGE_PLUMES = 58;
  interface DodgePlumeSlot {
    active: boolean;
    age: number;
    maxAge: number;
    startScale: number;
    endScale: number;
    vx: number;
    vy: number;
    vz: number;
    spinZ: number;
    flickerPhase: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const dodgePlumes: DodgePlumeSlot[] = [];
  for (let i = 0; i < MAX_DODGE_PLUMES; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: dodgePlumeTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(dodgePlumeGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    dodgePlumes.push({
      active: false,
      age: 0,
      maxAge: 0.42,
      startScale: 0.65,
      endScale: 1.45,
      vx: 0,
      vy: 1.2,
      vz: 0,
      spinZ: 0,
      flickerPhase: i * 0.8,
      mesh,
      mat,
    });
  }
  let dodgePlumeCursor = 0;

  const MAX_DODGE_TRAILS = 40;
  interface DodgeTrailSlot {
    active: boolean;
    age: number;
    maxAge: number;
    startScaleX: number;
    endScaleX: number;
    startScaleY: number;
    endScaleY: number;
    vx: number;
    vy: number;
    vz: number;
    flickerPhase: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }
  const dodgeTrails: DodgeTrailSlot[] = [];
  for (let i = 0; i < MAX_DODGE_TRAILS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: dodgeRibbonTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(dodgeTrailGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    dodgeTrails.push({
      active: false,
      age: 0,
      maxAge: 0.44,
      startScaleX: 0.9,
      endScaleX: 1.38,
      startScaleY: 0.85,
      endScaleY: 1.3,
      vx: 0,
      vy: 0.45,
      vz: 0,
      flickerPhase: i * 0.9,
      mesh,
      mat,
    });
  }
  let dodgeTrailCursor = 0;

  const spawnDodgePlume = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    tiltX: number,
    startScale: number,
    endScale: number,
    duration: number,
    vx: number,
    vy: number,
    vz: number,
    tintHex = 0xffffff
  ) => {
    const slot = dodgePlumes[dodgePlumeCursor];
    dodgePlumeCursor = (dodgePlumeCursor + 1) % MAX_DODGE_PLUMES;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.spinZ = (Math.random() - 0.5) * 1.4;
    slot.flickerPhase = Math.random() * Math.PI * 2;
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(tiltX, yaw, (Math.random() - 0.5) * 0.28);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  };

  const spawnDodgeTrailRibbon = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    rollX: number,
    startScaleX: number,
    endScaleX: number,
    startScaleY: number,
    endScaleY: number,
    duration: number,
    vy: number,
    tintHex = 0xffffff,
    vx = 0,
    vz = 0
  ) => {
    const slot = dodgeTrails[dodgeTrailCursor];
    dodgeTrailCursor = (dodgeTrailCursor + 1) % MAX_DODGE_TRAILS;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.startScaleX = startScaleX;
    slot.endScaleX = endScaleX;
    slot.startScaleY = startScaleY;
    slot.endScaleY = endScaleY;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.flickerPhase = Math.random() * Math.PI * 2;
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.order = 'YXZ';
    slot.mesh.rotation.set(rollX, yaw, 0);
    slot.mesh.scale.set(startScaleX, startScaleY, 1);
    slot.mesh.visible = true;
  };

  const spawnCrescent = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    roll: number,
    pitch: number,
    startScale: number,
    endScale: number,
    duration: number,
    spinRate: number,
    tintHex: number,
    vx = 0,
    vz = 0,
    vy = 0
  ) => {
    const slot = crescents[crescentCursor];
    crescentCursor = (crescentCursor + 1) % MAX_CRESCENTS;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spinRate = spinRate;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(pitch, yaw, roll);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  };

  const spawnRing = (
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    duration: number,
    colorHex: number,
    tiltX = 0,
    tiltZ = 0,
    riseSpeed = 0.85,
    spinRate = 3.2
  ) => {
    const slot = rings[ringCursor];
    ringCursor = (ringCursor + 1) % MAX_RINGS;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.riseSpeed = riseSpeed;
    slot.spinRate = spinRate;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.94;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(tiltX, Math.random() * Math.PI, tiltZ);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  };

  const spawnEmber = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number,
    buoyancy = 2.0,
    swirlRate = 0,
    pivotX = x,
    pivotZ = z
  ) => {
    const slot = embers[emberCursor];
    emberCursor = (emberCursor + 1) % MAX_EMBERS;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.scale = scale;
    slot.spin = (Math.random() - 0.5) * 14;
    slot.buoyancy = buoyancy;
    slot.swirlRate = swirlRate;
    slot.pivotX = pivotX;
    slot.pivotZ = pivotZ;
  };

  const spawnOutlinedEmber = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number,
    buoyancy = 2.2,
    tintHex = 0xffffff
  ) => {
    const slot = outlinedEmbers[outlinedEmberCursor];
    outlinedEmberCursor = (outlinedEmberCursor + 1) % MAX_OUTLINED_EMBERS;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.scale = scale;
    slot.spin = Math.random() * Math.PI * 2;
    slot.spinRate = (Math.random() - 0.5) * 14;
    slot.buoyancy = buoyancy;
    slot.tintHex = tintHex;
  };

  const emitBasicFlameSlash: FlameCombatVfxSystem['emitBasicFlameSlash'] = (
    origin,
    fwd,
    right,
    isHeavy,
    comboStep,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(fwd.x, fwd.z);
    const pose = computeComboSlashPose(comboStep, isHeavy);
    const roll = pose.roll;
    const sweepSign = pose.sweepDir;
    const normQuality: UkiyoeSlashQuality =
      quality === 'baixa' ? 'baixa' : quality === 'media' ? 'media' : 'alta';

    // 1. Sculptural 3D Ukiyo-e Sumi-e Flame Brushstroke Arc (with combo-varied angle & animated brush sweep)
    ukiyoeSlashPool.emitBasicSlash(origin, fwd, right, isHeavy, comboStep, normQuality);

    if (isHeavy || comboStep === 4) {
      spawnDodgePlume(
        origin.x + fwd.x * 1.7,
        origin.y + 0.18,
        origin.z + fwd.z * 1.7,
        yaw + Math.PI * 0.5,
        0.16,
        0.62,
        1.5,
        0.38,
        fwd.x * 2.8,
        1.35,
        fwd.z * 2.8,
        0xfff5d6
      );
      spawnRing(
        origin.x + fwd.x * 1.55,
        origin.y + 0.2,
        origin.z + fwd.z * 1.55,
        0.42,
        2.6,
        0.34,
        0xf97316,
        0,
        0,
        0.4,
        4.2
      );
    }

    // Black-outlined scorched embers & hot sparks aligned along the combo cut plane
    const outlinedCount = quality === 'baixa' ? 7 : isHeavy || comboStep === 4 ? 15 : 11;
    const sinTilt = Math.sin(roll);
    const cosTilt = Math.cos(roll);
    for (let i = 0; i < outlinedCount; i++) {
      const arcFrac = outlinedCount > 1 ? i / (outlinedCount - 1) - 0.5 : 0;
      const lat = arcFrac * (isHeavy ? 2.4 : 1.95) * sweepSign;
      const tiltY = -lat * sinTilt * 0.65;
      const latHoriz = lat * cosTilt;
      const tint = OUTLINED_EMBER_TINTS[i % OUTLINED_EMBER_TINTS.length];
      spawnOutlinedEmber(
        origin.x + fwd.x * (1.1 + Math.random() * 1.45) + right.x * latHoriz,
        origin.y + pose.yOffset - 0.12 + tiltY + (Math.random() - 0.5) * 0.38,
        origin.z + fwd.z * (1.1 + Math.random() * 1.45) + right.z * latHoriz,
        fwd.x * (2.6 + Math.random() * 3.2) + right.x * (latHoriz * 1.35 + (Math.random() - 0.5) * 1.4),
        1.1 + Math.random() * 2.4 + tiltY * 1.15,
        fwd.z * (2.6 + Math.random() * 3.2) + right.z * (latHoriz * 1.35 + (Math.random() - 0.5) * 1.4),
        (isHeavy ? 0.98 : 0.78) + Math.random() * 0.34,
        0.34 + Math.random() * 0.24,
        2.4,
        tint
      );
    }

    const sparkCount = quality === 'baixa' ? 8 : isHeavy || comboStep === 4 ? 22 : 14;
    for (let i = 0; i < sparkCount; i++) {
      const arcFrac = sparkCount > 1 ? i / (sparkCount - 1) - 0.5 : 0;
      const lat = arcFrac * (isHeavy ? 2.3 : 1.85) * sweepSign;
      const tiltY = -lat * sinTilt * 0.65;
      const latHoriz = lat * cosTilt;
      const spread = (Math.random() - 0.5) * 2.2;
      spawnEmber(
        origin.x + fwd.x * (0.9 + Math.random() * 1.85) + right.x * latHoriz,
        origin.y + pose.yOffset - 0.14 + tiltY + (Math.random() - 0.5) * 0.46,
        origin.z + fwd.z * (0.9 + Math.random() * 1.85) + right.z * latHoriz,
        fwd.x * (3.0 + Math.random() * 3.8) + right.x * (latHoriz * 1.2 + spread * 0.6),
        1.4 + Math.random() * 3.2 + tiltY * 1.0,
        fwd.z * (3.0 + Math.random() * 3.8) + right.z * (latHoriz * 1.2 + spread * 0.6),
        isHeavy ? 1.15 : 0.85,
        0.34 + Math.random() * 0.34,
        2.3
      );
    }
  };

  const spawnFlameImpactBurst: FlameCombatVfxSystem['spawnFlameImpactBurst'] = (
    pos,
    quality = 'alta'
  ) => {
    const normQuality: UkiyoeSlashQuality =
      quality === 'baixa' ? 'baixa' : quality === 'media' ? 'media' : 'alta';
    // Crisp Kimetsu no Yaiba fiery golden-white spiky contact starburst right on impact!
    ukiyoeSlashPool.emitImpactStarburst(pos, 1.14, normQuality);
    spawnRing(pos.x, pos.y, pos.z, 0.35, 2.45, 0.34, 0xf97316, Math.random() * 0.4, Math.random() * 0.4, 1.4, 4.8);
    spawnRing(pos.x, pos.y + 0.12, pos.z, 0.25, 1.8, 0.28, 0xfef08a, -0.25, 0.25, 1.8, -5.2);
    spawnDodgePlume(pos.x, pos.y - 0.25, pos.z, Math.random() * Math.PI * 2, 0.16, 0.52, 1.25, 0.34, 0, 1.65, 0, 0xfff5d6);
    const outlinedImpact = quality === 'baixa' ? 4 : 8;
    for (let i = 0; i < outlinedImpact; i++) {
      const a = (i / outlinedImpact) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.6 + Math.random() * 4.0;
      spawnOutlinedEmber(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(a) * spd,
        1.8 + Math.random() * 3.4,
        Math.sin(a) * spd,
        0.74 + Math.random() * 0.38,
        0.32 + Math.random() * 0.22,
        2.6,
        OUTLINED_EMBER_TINTS[i % OUTLINED_EMBER_TINTS.length]
      );
    }
    const count = quality === 'baixa' ? 10 : 20;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.0;
      spawnEmber(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(a) * spd,
        2.0 + Math.random() * 4.6,
        Math.sin(a) * spd,
        1.1 + Math.random() * 0.72,
        0.38 + Math.random() * 0.38,
        2.4
      );
    }
  };

  const triggerFlameFormVfx: FlameCombatVfxSystem['triggerFlameFormVfx'] = (
    formIndex,
    origin,
    fwd,
    right,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(fwd.x, fwd.z);
    const ribbonYaw = yaw + Math.PI * 0.5;
    const mult = quality === 'baixa' ? 0.55 : 1.0;

    if (formIndex === 1) {
      // 1st Form Shiranui: blazing horizontal forward slash + incandescent flame ribbon & plumes
      spawnCrescent(origin.x + fwd.x * 2.4, origin.y + 1.15, origin.z + fwd.z * 2.4, yaw, 0.08, 0, 1.15, 2.75, 0.5, 9.0, 0xffffff, fwd.x * 8.5, fwd.z * 8.5);
      spawnDodgeTrailRibbon(origin.x + fwd.x * 2.5, origin.y + 1.08, origin.z + fwd.z * 2.5, ribbonYaw, 0.12, 1.0, 2.15, 0.9, 1.45, 0.48, 0.35, 0xffffff, fwd.x * 8.0, fwd.z * 8.0);
      spawnRing(origin.x + fwd.x * 1.2, origin.y + 0.5, origin.z + fwd.z * 1.2, 0.5, 3.6, 0.44, 0xf97316, 0, 0, 0.7, 4.2);
      for (let i = -1; i <= 1; i++) {
        spawnDodgePlume(origin.x + fwd.x * 2.1 + right.x * i * 1.0, origin.y + 0.1, origin.z + fwd.z * 2.1 + right.z * i * 1.0, yaw + i * 0.45, 0.16, 0.62, 1.5, 0.44, fwd.x * 4.5 + right.x * i * 1.2, 1.65, fwd.z * 4.5 + right.z * i * 1.2);
      }
    } else if (formIndex === 2) {
      // 2nd Form Nobori En Ten: soaring vertical ascending solar crescent + blazing pillar plumes
      spawnCrescent(origin.x + fwd.x * 1.8, origin.y + 1.55, origin.z + fwd.z * 1.8, yaw, Math.PI * 0.46, 0.18, 0.95, 2.65, 0.56, 7.2, 0xfef08a, fwd.x * 3.0, fwd.z * 3.0, 2.5);
      spawnRing(origin.x + fwd.x * 1.4, origin.y + 0.35, origin.z + fwd.z * 1.4, 0.4, 4.1, 0.54, 0xfacc15, 0, 0, 3.8, 5.2);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        spawnDodgePlume(origin.x + fwd.x * 1.5 + Math.cos(a) * 0.9, origin.y + 0.25 + i * 0.35, origin.z + fwd.z * 1.5 + Math.sin(a) * 0.9, a, 0.18, 0.68, 1.68, 0.52, Math.cos(a) * 1.2, 3.2, Math.sin(a) * 1.2, 0xfff5d6);
      }
    } else if (formIndex === 3) {
      // 3rd Form Kien Banshō: crushing downward cleaving blaze wall + ground inferno eruption
      spawnCrescent(origin.x + fwd.x * 2.2, origin.y + 1.65, origin.z + fwd.z * 2.2, yaw, -Math.PI * 0.46, 0, 1.2, 2.95, 0.58, -8.2, 0xffffff);
      spawnRing(origin.x + fwd.x * 2.6, origin.y + 0.22, origin.z + fwd.z * 2.6, 0.6, 5.6, 0.58, 0xdc2626, 0, 0, 1.4, 4.0);
      for (let i = -1; i <= 1; i++) {
        spawnDodgePlume(origin.x + fwd.x * 2.4 + right.x * i * 1.25, origin.y + 0.12, origin.z + fwd.z * 2.4 + right.z * i * 1.25, yaw, 0.2, 0.85, 2.05, 0.56, right.x * i * 2.4, 2.3, right.z * i * 2.4);
      }
    } else if (formIndex === 4) {
      // 4th Form Sei En no Uneri: 360° swirling blooming flame shield rings & orbiting plumes
      for (let r = 0; r < 4; r++) {
        spawnCrescent(origin.x, origin.y + 0.7 + r * 0.42, origin.z, yaw + r * 1.57, 0.15 * (r - 1.5), 0, 1.22, 2.95, 0.66, 11.5, r % 2 === 0 ? 0xffffff : 0xfef08a);
        spawnRing(origin.x, origin.y + 0.35 + r * 0.42, origin.z, 0.8, 5.6, 0.62, r % 2 === 0 ? 0xf97316 : 0xfacc15, 0.1 * (r - 1.5), 0, 1.9, 6.0);
        const a = (r / 4) * Math.PI * 2;
        spawnDodgePlume(origin.x + Math.cos(a) * 1.75, origin.y + 0.15 + r * 0.2, origin.z + Math.sin(a) * 1.75, a + Math.PI * 0.5, 0.2, 0.72, 1.75, 0.6, -Math.sin(a) * 3.0, 2.1, Math.cos(a) * 3.0);
      }
    } else if (formIndex === 5) {
      // 5th Form Enko: roaring Flame Tiger triple crescent claw waves + blazing tiger mane plumes & ribbons!
      for (let t = -1; t <= 1; t++) {
        spawnCrescent(
          origin.x + fwd.x * 2.5 + right.x * t * 0.95,
          origin.y + 1.25 + Math.abs(t) * 0.25,
          origin.z + fwd.z * 2.5 + right.z * t * 0.95,
          yaw + t * 0.18,
          t * 0.48,
          0,
          1.1,
          3.05,
          0.68,
          t === 0 ? 8.2 : -7.2,
          t === 0 ? 0xfef08a : 0xffffff,
          fwd.x * 7.2,
          fwd.z * 7.2
        );
        spawnDodgeTrailRibbon(
          origin.x + fwd.x * 2.6 + right.x * t * 0.85,
          origin.y + 1.18 + (t === 0 ? 0.35 : 0),
          origin.z + fwd.z * 2.6 + right.z * t * 0.85,
          ribbonYaw + t * 0.18,
          t * 0.4,
          1.05,
          2.2,
          0.95,
          1.6,
          0.6,
          0.55,
          t === 0 ? 0xfff5d6 : 0xffffff,
          fwd.x * 7.5,
          fwd.z * 7.5
        );
        spawnDodgePlume(
          origin.x + fwd.x * 2.4 + right.x * t * 1.15,
          origin.y + 0.25,
          origin.z + fwd.z * 2.4 + right.z * t * 1.15,
          yaw + t * 0.3,
          0.22,
          0.85,
          2.05,
          0.62,
          fwd.x * 5.5 + right.x * t * 1.4,
          2.1,
          fwd.z * 5.5 + right.z * t * 1.4
        );
      }
      spawnRing(origin.x + fwd.x * 3.0, origin.y + 0.95, origin.z + fwd.z * 3.0, 0.7, 6.0, 0.68, 0xdc2626, Math.PI * 0.48, yaw, 0.3, 5.0);
    } else if (formIndex === 6) {
      // 6th Form Shōen no Mai: 5 rapid crisscross ember arcs + dancing plumes
      for (let c = 0; c < 5; c++) {
        const s = c % 2 === 0 ? 1 : -1;
        spawnCrescent(origin.x + fwd.x * (1.5 + c * 0.55), origin.y + 0.9 + (c % 3) * 0.35, origin.z + fwd.z * (1.5 + c * 0.55), yaw + (c - 2) * 0.22, s * 0.55, 0, 0.88, 2.25, 0.64, s * 10.2, 0xffffff);
        spawnDodgePlume(origin.x + fwd.x * (1.3 + c * 0.55) + right.x * s * 0.75, origin.y + 0.14, origin.z + fwd.z * (1.3 + c * 0.55) + right.z * s * 0.75, yaw + s * 0.4, 0.18, 0.55, 1.38, 0.46, right.x * s * 2.0, 1.8, right.z * s * 2.0);
      }
    } else if (formIndex === 7) {
      // 7th Form Kōen Reppa: projected ranged crimson flame crescents & roaring fire ribbons
      spawnCrescent(origin.x + fwd.x * 2.2, origin.y + 1.15, origin.z + fwd.z * 2.2, yaw, 0.1, 0, 1.28, 3.15, 0.68, 4.2, 0xffffff, fwd.x * 14.5, fwd.z * 14.5);
      spawnCrescent(origin.x + fwd.x * 3.0, origin.y + 1.35, origin.z + fwd.z * 3.0, yaw, -0.25, 0, 1.08, 2.8, 0.68, -4.2, 0xfef08a, fwd.x * 15.5, fwd.z * 15.5);
      spawnDodgeTrailRibbon(origin.x + fwd.x * 2.8, origin.y + 1.15, origin.z + fwd.z * 2.8, ribbonYaw, 0.1, 1.15, 2.6, 0.9, 1.55, 0.58, 0.2, 0xffffff, fwd.x * 13.5, fwd.z * 13.5);
    } else if (formIndex === 8) {
      // 8th Form Gōka no Tachi: aerial spin slam inferno cyclone
      for (let r = 0; r < 5; r++) {
        spawnRing(origin.x + fwd.x * 2.2, origin.y + 0.2 + r * 0.38, origin.z + fwd.z * 2.2, 0.7, 7.2 - r * 0.65, 0.78, r % 2 === 0 ? 0xdc2626 : 0xfacc15, 0, 0, 2.4, 5.5);
        const a = (r / 5) * Math.PI * 2;
        spawnDodgePlume(origin.x + fwd.x * 2.2 + Math.cos(a) * 1.45, origin.y + 0.15, origin.z + fwd.z * 2.2 + Math.sin(a) * 1.45, a, 0.22, 0.85, 2.1, 0.65, Math.cos(a) * 3.6, 2.8, Math.sin(a) * 3.6);
      }
      spawnCrescent(origin.x + fwd.x * 1.8, origin.y + 1.25, origin.z + fwd.z * 1.8, yaw, 0, 0, 1.45, 3.8, 0.78, 13.8, 0xffffff);
    } else {
      // 9th Form ULTIMATE: RENGOKU — Purgatory Dragon & Solar Vortex (reduced particle clutter for cleaner visibility)
      for (let r = 0; r < 4; r++) {
        spawnRing(
          origin.x + fwd.x * (1.3 + r * 1.5),
          origin.y + 0.25 + r * 0.45,
          origin.z + fwd.z * (1.3 + r * 1.5),
          0.85,
          7.4 - r * 0.55,
          1.0,
          r % 3 === 0 ? 0xfef08a : r % 2 === 0 ? 0xf97316 : 0xdc2626,
          r * 0.12,
          0,
          1.6,
          5.6
        );
      }
      for (let c = 0; c < 4; c++) {
        const coilLat = Math.sin(c * 1.35) * 1.28;
        const cx = origin.x + fwd.x * (1.45 + c * 1.45) + right.x * coilLat;
        const cy = origin.y + 1.05 + (c % 2) * 0.45;
        const cz = origin.z + fwd.z * (1.45 + c * 1.45) + right.z * coilLat;
        spawnCrescent(cx, cy, cz, yaw + c * 0.55, (c % 2 === 0 ? 1 : -1) * 0.4, 0, 1.3, 3.55, 0.98, (c % 2 === 0 ? 1 : -1) * 11.5, c % 2 === 0 ? 0xffffff : 0xfef08a, fwd.x * 7.2, fwd.z * 7.2);
        spawnDodgeTrailRibbon(cx, cy, cz, ribbonYaw + Math.cos(c) * 0.36, c % 2 === 0 ? 0.32 : -0.32, 1.02, 2.08, 0.88, 1.45, 0.72, 0.58, c % 2 === 0 ? 0xffffff : 0xfff5d6, fwd.x * 7.2, fwd.z * 7.2);
        if (c < 3) {
          spawnDodgePlume(cx, cy - 0.5, cz, yaw + c * 0.6, 0.2, 0.75, 1.82, 0.68, fwd.x * 4.6 + right.x * coilLat, 2.2, fwd.z * 4.6 + right.z * coilLat);
        }
      }
    }

    const isSwirl = formIndex === 4 || formIndex === 8 || formIndex === 9;
    const emberCount = Math.round((formIndex === 9 ? 62 : 42 + formIndex * 5) * mult);
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * (formIndex === 9 ? 3.1 : 2.1);
      const spd = (formIndex === 9 ? 4.8 : 3.4) + Math.random() * 6.0;
      spawnEmber(
        origin.x + Math.cos(a) * dist + fwd.x * (formIndex === 9 ? 2.2 : 1.3),
        origin.y + 0.38 + Math.random() * (formIndex === 9 ? 2.4 : 1.65),
        origin.z + Math.sin(a) * dist + fwd.z * (formIndex === 9 ? 2.2 : 1.3),
        Math.cos(a) * spd + fwd.x * 3.4,
        2.0 + Math.random() * (formIndex === 9 ? 5.6 : 4.4),
        Math.sin(a) * spd + fwd.z * 3.4,
        formIndex === 9 ? 1.38 + Math.random() * 0.95 : 1.15 + Math.random() * 0.9,
        (formIndex === 9 ? 0.68 : 0.46) + Math.random() * 0.48,
        2.4,
        isSwirl ? (i % 2 === 0 ? 5.2 : 3.8) : 0,
        origin.x + fwd.x * 1.6,
        origin.z + fwd.z * 1.6
      );
    }
  };

  // Continuous mid-skill animated Flame VFX trail called throughout every Flame Breathing form!
  const emitFlameSkillTrail: FlameCombatVfxSystem['emitFlameSkillTrail'] = (
    formIndex,
    origin,
    fwd,
    right,
    progress,
    quality = 'alta'
  ) => {
    const low = quality === 'baixa';
    const yaw = Math.atan2(fwd.x, fwd.z);
    const ribbonYaw = yaw + Math.PI * 0.5;
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    if (formIndex === 2) {
      // Rising Scorching Sun: ascending solar flame plumes & rising fire ring
      spawnDodgePlume(origin.x + fwd.x * 1.1, origin.y + 0.3 + p * 1.4, origin.z + fwd.z * 1.1, yaw + p * 4, 0.16, 0.6, 1.5, 0.38, fwd.x * 1.5, 3.6, fwd.z * 1.5, 0xfff5d6);
      spawnRing(origin.x + fwd.x * 0.9, origin.y + 0.3 + p * 1.8, origin.z + fwd.z * 0.9, 0.5, 3.6, 0.4, 0xfacc15, 0, 0, 3.2, 5.5);
    } else if (formIndex === 4) {
      // Blooming Flame Undulation: rotating 360° fire shield plumes & vortex ring
      const shieldA = p * Math.PI * 9;
      spawnDodgePlume(origin.x + Math.cos(shieldA) * 1.75, origin.y + 0.18 + Math.sin(p * Math.PI) * 0.6, origin.z + Math.sin(shieldA) * 1.75, shieldA + Math.PI * 0.5, 0.2, 0.68, 1.65, 0.42, -Math.sin(shieldA) * 3.4, 2.2, Math.cos(shieldA) * 3.4);
      spawnRing(origin.x, origin.y + 0.4 + p * 1.3, origin.z, 0.8, 4.8, 0.42, 0xf97316, 0, 0, 2.0, 6.2);
    } else if (formIndex === 5) {
      // Flame Tiger: surging roaring fiery tiger ribbon & claw plumes
      const side = Math.sin(p * Math.PI * 6);
      spawnDodgeTrailRibbon(origin.x + fwd.x * 1.6 + right.x * side * 0.85, origin.y + 1.05 + Math.abs(side) * 0.3, origin.z + fwd.z * 1.6 + right.z * side * 0.85, ribbonYaw + side * 0.25, side * 0.36, 0.95, 1.95, 0.85, 1.45, 0.4, 0.45, 0xfff5d6, fwd.x * 5.8, fwd.z * 5.8);
      spawnDodgePlume(origin.x + fwd.x * 1.4 - right.x * side * 0.7, origin.y + 0.2, origin.z + fwd.z * 1.4 - right.z * side * 0.7, yaw, 0.2, 0.65, 1.6, 0.38, fwd.x * 4.0, 2.2, fwd.z * 4.0);
    } else if (formIndex === 6) {
      // Dancing Ember Flurry: crisp alternating zigzag outlined fire ribbons
      const zig = Math.sin(p * Math.PI * 8);
      spawnDodgeTrailRibbon(origin.x + right.x * zig * 0.95 + fwd.x * 0.8, origin.y + 0.95 + Math.abs(zig) * 0.35, origin.z + right.z * zig * 0.95 + fwd.z * 0.8, ribbonYaw + zig * 0.4, zig * 0.42, 0.82, 1.6, 0.72, 1.22, 0.36, 0.35, 0xffffff, fwd.x * 3.8, fwd.z * 3.8);
    } else if (formIndex === 8) {
      // Hellfire Tempest: soaring aerial fire tornado -> erupting flame blast
      const a = p * Math.PI * 10;
      spawnDodgePlume(origin.x + fwd.x * 1.1 + Math.cos(a) * 1.3, origin.y + 0.2 + (p < 0.55 ? p * 2.2 : 0.1), origin.z + fwd.z * 1.1 + Math.sin(a) * 1.3, a, 0.2, 0.72, 1.78, 0.42, Math.cos(a) * 2.8, 2.8, Math.sin(a) * 2.8);
      if (p >= 0.52) {
        spawnRing(origin.x + fwd.x * 1.6, origin.y + 0.18, origin.z + fwd.z * 1.6, 0.65, 6.2, 0.44, 0xdc2626, 0, 0, 2.2, 5.2);
      }
    } else if (formIndex === 9) {
      // 9th Form ULTIMATE RENGOKU: Sleeker Purgatory Dragon spiral & solar vortex with toned-down particle density
      const boost = 0.82 + p * 0.65;
      const dAng = p * Math.PI * 9.5;
      const coilR = (1.0 + p * 1.05) * Math.sin(Math.min(1, p * 1.35) * Math.PI);
      const dx = origin.x + fwd.x * 1.4 + Math.cos(dAng) * coilR;
      const dy = origin.y + 0.95 + Math.sin(dAng * 1.5) * 0.55 + p * 0.45;
      const dz = origin.z + fwd.z * 1.4 + Math.sin(dAng) * coilR;
      spawnDodgeTrailRibbon(dx, dy, dz, ribbonYaw + Math.sin(dAng) * 0.46, Math.cos(dAng) * 0.46, 0.88 * boost, 1.78 * boost, 0.78 * boost, 1.35 * boost, 0.42, 0.46, 0xfff5d6, fwd.x * 5.8, fwd.z * 5.8);
      if (Math.random() < 0.62) {
        spawnDodgePlume(dx, dy - 0.48, dz, dAng, 0.2, 0.64 * boost, 1.52 * boost, 0.4, fwd.x * 4.0 + Math.cos(dAng) * 1.9, 2.2, fwd.z * 4.0 + Math.sin(dAng) * 1.9);
      }
      if (!low && Math.random() < 0.58) {
        spawnCrescent(origin.x + fwd.x * 1.4, origin.y + 1.05 + p * 0.35, origin.z + fwd.z * 1.4, yaw + dAng, Math.sin(dAng) * 0.4, 0.08, 0.92 * boost, 2.45 * boost, 0.36, 12.5, 0xfef08a, fwd.x * 5.4, fwd.z * 5.4);
      }
      if (!low && Math.random() < 0.45) {
        spawnRing(origin.x + fwd.x * 1.1, origin.y + 0.25 + p * 0.65, origin.z + fwd.z * 1.1, 0.7, 4.9 * boost, 0.42, 0xf97316, 0, 0, 2.1, 5.8);
      }
    } else {
      // Forms 1, 3, 7: swept incandescent fire ribbon + rising flame lick
      spawnDodgeTrailRibbon(origin.x + fwd.x * 1.5, origin.y + 1.02, origin.z + fwd.z * 1.5, ribbonYaw, 0.14, 0.88, 1.75, 0.78, 1.28, 0.36, 0.35, 0xffffff, fwd.x * 5.5, fwd.z * 5.5);
      if (!low) {
        spawnDodgePlume(origin.x + fwd.x * 1.1 + right.x * (Math.random() - 0.5) * 0.8, origin.y + 0.12, origin.z + fwd.z * 1.1 + right.z * (Math.random() - 0.5) * 0.8, yaw, 0.18, 0.52, 1.28, 0.34, fwd.x * 2.5, 1.9, fwd.z * 2.5);
      }
    }

    // Continuous velocity-stretched incandescent embers
    const eCount = low ? 3 : formIndex === 9 ? 6 : 7;
    for (let i = 0; i < eCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.2;
      spawnEmber(
        origin.x + fwd.x * (0.5 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.2,
        origin.y + 0.4 + Math.random() * 1.3,
        origin.z + fwd.z * (0.5 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.2,
        Math.cos(a) * spd + fwd.x * 2.6,
        1.6 + Math.random() * 3.8,
        Math.sin(a) * spd + fwd.z * 2.6,
        0.95 + Math.random() * 0.6,
        0.34 + Math.random() * 0.3,
        2.4,
        formIndex === 4 || formIndex === 8 || formIndex === 9 ? 5.0 : 0,
        origin.x,
        origin.z
      );
    }
  };

  const triggerFlameDodgeRoll: FlameCombatVfxSystem['triggerFlameDodgeRoll'] = (
    origin,
    dirX,
    dirZ,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(dirX, dirZ);
    const ribbonYaw = yaw + Math.PI * 0.5;
    const low = quality === 'baixa';
    const plumeCount = low ? 5 : 9;

    // Blazing jet burst of black-outlined incandescent flame plumes launching the slayer into a Flame Dash!
    for (let i = 0; i < plumeCount; i++) {
      const a = (i / plumeCount) * Math.PI * 2 + Math.random() * 0.35;
      const rad = 0.25 + Math.random() * 0.45;
      spawnDodgePlume(
        origin.x + Math.cos(a) * rad,
        origin.y + 0.05 + (i % 2) * 0.24,
        origin.z + Math.sin(a) * rad,
        a + Math.PI * 0.5,
        (Math.random() - 0.5) * 0.26,
        0.6 + Math.random() * 0.26,
        1.38 + Math.random() * 0.46,
        0.36 + Math.random() * 0.14,
        -dirX * (1.5 + Math.random() * 1.8) + Math.cos(a) * 1.1,
        1.25 + Math.random() * 1.5,
        -dirZ * (1.5 + Math.random() * 1.8) + Math.sin(a) * 1.1,
        i % 2 === 0 ? 0xffffff : 0xfff5d6
      );
    }

    // Incandescent launch fire ribbons, crescent & scorching ground ring
    spawnDodgeTrailRibbon(origin.x + dirX * 0.4, origin.y + 0.8, origin.z + dirZ * 0.4, ribbonYaw, 0.18, 0.92, 1.75, 0.85, 1.38, 0.42, 0.45, 0xffffff, dirX * 2.5, dirZ * 2.5);
    spawnCrescent(
      origin.x + dirX * 0.45,
      origin.y + 0.72,
      origin.z + dirZ * 0.45,
      yaw,
      0.16,
      0,
      0.68,
      1.75,
      0.36,
      9.2,
      0xfef08a,
      dirX * 3.4,
      dirZ * 3.4
    );
    spawnRing(origin.x, origin.y + 0.14, origin.z, 0.45, 2.75, 0.38, 0xf97316, 0, 0, 0.65, 4.6);

    const emberCount = low ? 12 : 26;
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.0;
      spawnEmber(
        origin.x + (Math.random() - 0.5) * 0.7,
        origin.y + 0.25 + Math.random() * 1.2,
        origin.z + (Math.random() - 0.5) * 0.7,
        -dirX * (2.6 + Math.random() * 3.0) + Math.cos(a) * spd * 0.55,
        1.5 + Math.random() * 3.4,
        -dirZ * (2.6 + Math.random() * 3.0) + Math.sin(a) * spd * 0.55,
        0.95 + Math.random() * 0.7,
        0.34 + Math.random() * 0.34,
        2.3
      );
    }
  };

  const emitFlameDodgeTrail: FlameCombatVfxSystem['emitFlameDodgeTrail'] = (
    pos,
    dirX,
    dirZ,
    quality = 'alta',
    prevPos
  ) => {
    const low = quality === 'baixa';
    const segDx = prevPos ? pos.x - prevPos.x : dirX;
    const segDz = prevPos ? pos.z - prevPos.z : dirZ;
    const segLen = Math.hypot(segDx, segDz);
    const fx = segLen > 0.05 ? segDx / segLen : dirX;
    const fz = segLen > 0.05 ? segDz / segLen : dirZ;
    const rightX = -fz;
    const rightZ = fx;
    const ribbonYaw = Math.atan2(fx, fz) + Math.PI * 0.5;

    const midX = prevPos ? (prevPos.x + pos.x) * 0.5 : pos.x - fx * 0.55;
    const midY = prevPos ? (prevPos.y + pos.y) * 0.5 : pos.y;
    const midZ = prevPos ? (prevPos.z + pos.z) * 0.5 : pos.z - fz * 0.55;
    const lenScale = Math.max(0.82, Math.min(1.85, (segLen > 0.2 ? segLen : 1.5) / 1.42));

    // Crossed 3D yellow & orange black-outlined flame ribbons along the dash wake
    spawnDodgeTrailRibbon(
      midX,
      midY + 0.82,
      midZ,
      ribbonYaw,
      0.22,
      lenScale * 0.92,
      lenScale * 1.32,
      0.84,
      1.28,
      0.38,
      0.65,
      0xffffff,
      -fx * 0.8,
      -fz * 0.8
    );
    spawnDodgeTrailRibbon(
      midX + rightX * (Math.random() - 0.5) * 0.22,
      midY + 0.52,
      midZ + rightZ * (Math.random() - 0.5) * 0.22,
      ribbonYaw,
      Math.PI * 0.44,
      lenScale * 0.86,
      lenScale * 1.24,
      0.74,
      1.15,
      0.35,
      0.38,
      0xfff3c4,
      -fx * 0.6,
      -fz * 0.6
    );

    // Rising licking yellow/orange black-outlined flame plumes wrapping the dashing slayer
    const plumePairs = low ? 1 : 2;
    for (let i = 0; i < plumePairs; i++) {
      const side = i === 0 ? 1 : -1;
      const lat = side * (0.22 + Math.random() * 0.36);
      spawnDodgePlume(
        pos.x + rightX * lat - fx * (0.15 + i * 0.3),
        pos.y + 0.06 + Math.random() * 0.32,
        pos.z + rightZ * lat - fz * (0.15 + i * 0.3),
        ribbonYaw + (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.24,
        0.54 + Math.random() * 0.2,
        1.22 + Math.random() * 0.36,
        0.32 + Math.random() * 0.14,
        -fx * 1.0 + rightX * side * 0.55,
        1.35 + Math.random() * 1.25,
        -fz * 1.0 + rightZ * side * 0.55,
        i === 0 ? 0xffffff : 0xfff0b8
      );
    }

    const emberCount = low ? 5 : 10;
    for (let i = 0; i < emberCount; i++) {
      const side = (Math.random() - 0.5) * 1.05;
      spawnEmber(
        midX + rightX * side,
        midY + 0.18 + Math.random() * 1.15,
        midZ + rightZ * side,
        -fx * (1.5 + Math.random() * 2.4) + rightX * side * 1.3,
        1.4 + Math.random() * 3.0,
        -fz * (1.5 + Math.random() * 2.4) + rightZ * side * 1.3,
        0.78 + Math.random() * 0.55,
        0.3 + Math.random() * 0.28,
        2.3
      );
    }
  };

  const update = (dt: number) => {
    const step = Math.min(dt, 0.05);

    for (let i = 0; i < MAX_CRESCENTS; i++) {
      const c = crescents[i];
      if (!c.active) continue;
      c.age += step;
      if (c.age >= c.maxAge) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      const t = c.age / c.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      c.mesh.position.x += c.vx * step;
      c.mesh.position.y += c.vy * step;
      c.mesh.position.z += c.vz * step;
      c.mesh.scale.setScalar(THREE.MathUtils.lerp(c.startScale, c.endScale, easeOut));
      c.mesh.rotation.y += c.spinRate * step;
      c.mat.opacity = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += step;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      r.mesh.position.y += r.riseSpeed * step;
      r.mesh.rotation.y += r.spinRate * step;
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut));
      r.mat.opacity = t < 0.1 ? (t / 0.1) * 0.92 : Math.max(0, (1 - (t - 0.1) / 0.9) * 0.92);
    }

    let anyEmberDirty = false;
    for (let i = 0; i < MAX_EMBERS; i++) {
      const e = embers[i];
      if (!e.active) continue;
      anyEmberDirty = true;
      e.age += step;
      if (e.age >= e.maxAge) {
        e.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        emberMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const life = 1 - e.age / e.maxAge;
      e.vy += e.buoyancy * step; // buoyant hot ember rise
      e.vx *= 1 - 1.65 * step;
      e.vz *= 1 - 1.65 * step;
      if (e.swirlRate !== 0) {
        const rx = e.x - e.pivotX;
        const rz = e.z - e.pivotZ;
        const ang = e.swirlRate * step;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        e.x = e.pivotX + rx * cosA - rz * sinA + e.vx * step * 0.35;
        e.z = e.pivotZ + rx * sinA + rz * cosA + e.vz * step * 0.35;
      } else {
        e.x += e.vx * step;
        e.z += e.vz * step;
      }
      e.y += e.vy * step;

      // Velocity-stretched incandescent fire spark!
      const spd = Math.hypot(e.vx, e.vy, e.vz);
      const sc = Math.max(0.01, e.scale * life);
      _dummy.position.set(e.x, e.y, e.z);
      if (spd > 0.2) {
        _velDir.set(e.vx / spd, e.vy / spd, e.vz / spd);
        _dummy.quaternion.setFromUnitVectors(_up, _velDir);
        const stretch = Math.min(2.6, 1.0 + spd * 0.16);
        _dummy.scale.set(sc * 0.72, sc * stretch, sc * 0.72);
      } else {
        _dummy.rotation.set(e.age * e.spin, e.age * e.spin * 0.7, 0);
        _dummy.scale.setScalar(sc);
      }
      _dummy.updateMatrix();
      emberMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyEmberDirty) {
      emberMesh.instanceMatrix.needsUpdate = true;
    }

    let anyOutlinedDirty = false;
    for (let i = 0; i < MAX_OUTLINED_EMBERS; i++) {
      const oe = outlinedEmbers[i];
      if (!oe.active) continue;
      anyOutlinedDirty = true;
      oe.age += step;
      if (oe.age >= oe.maxAge) {
        oe.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        outlinedEmberMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const life = 1 - oe.age / oe.maxAge;
      const pop = oe.age < 0.06 ? oe.age / 0.06 : Math.pow(life, 0.72);
      oe.vy += oe.buoyancy * step;
      oe.vx *= 1 - 2.6 * step;
      oe.vz *= 1 - 2.6 * step;
      oe.x += oe.vx * step;
      oe.y += oe.vy * step;
      oe.z += oe.vz * step;
      oe.spin += oe.spinRate * step;

      const sc = Math.max(0.01, oe.scale * pop);
      _dummy.position.set(oe.x, oe.y, oe.z);
      _dummy.rotation.set(oe.spin * 0.45, oe.spin, oe.spin * 0.65);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      outlinedEmberMesh.setMatrixAt(i, _dummy.matrix);
      _col.setHex(oe.tintHex);
      outlinedEmberMesh.setColorAt(i, _col);
    }
    if (anyOutlinedDirty) {
      outlinedEmberMesh.instanceMatrix.needsUpdate = true;
      if (outlinedEmberMesh.instanceColor) outlinedEmberMesh.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < MAX_DODGE_PLUMES; i++) {
      const p = dodgePlumes[i];
      if (!p.active) continue;
      p.age += step;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      p.mesh.position.x += p.vx * step;
      p.mesh.position.y += p.vy * step;
      p.mesh.position.z += p.vz * step;
      p.vx *= 1 - 2.4 * step;
      p.vz *= 1 - 2.4 * step;
      p.mesh.rotation.z += p.spinZ * step;
      // Dynamic anime fire flicker pulse
      const flicker = 1 + Math.sin(p.age * 22.0 + p.flickerPhase) * 0.13;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, easeOut);
      p.mesh.scale.set(sc * (1 - t * 0.14) * flicker, sc * (1.08 + t * 0.26), sc);
      p.mat.opacity = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
    }

    for (let i = 0; i < MAX_DODGE_TRAILS; i++) {
      const tr = dodgeTrails[i];
      if (!tr.active) continue;
      tr.age += step;
      if (tr.age >= tr.maxAge) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      const t = tr.age / tr.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      tr.mesh.position.x += tr.vx * step;
      tr.mesh.position.y += tr.vy * step;
      tr.mesh.position.z += tr.vz * step;
      tr.vx *= 1 - 1.8 * step;
      tr.vz *= 1 - 1.8 * step;
      // Animated licking fire ribbon heat flicker
      const lick = 1 + Math.sin(tr.age * 24.0 + tr.flickerPhase) * 0.12;
      const sx = THREE.MathUtils.lerp(tr.startScaleX, tr.endScaleX, easeOut);
      const sy = THREE.MathUtils.lerp(tr.startScaleY, tr.endScaleY, easeOut) * lick * (1 - t * 0.24);
      tr.mesh.scale.set(sx, Math.max(0.06, sy), 1);
      tr.mat.opacity = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.88);
    }
    ukiyoeSlashPool.update(step);
  };

  return {
    emitBasicFlameSlash,
    spawnFlameImpactBurst,
    triggerFlameFormVfx,
    emitFlameSkillTrail,
    triggerFlameDodgeRoll,
    emitFlameDodgeTrail,
    update,
    dispose: () => {
      scene.remove(root);
      ukiyoeSlashPool.dispose();
      crescentGeo.dispose();
      crescentTex.dispose();
      crescents.forEach((c) => c.mat.dispose());
      ringGeo.dispose();
      rings.forEach((r) => r.mat.dispose());
      emberGeo.dispose();
      emberMat.dispose();
      outlinedEmberGeo.dispose();
      outlinedEmberMat.dispose();
      outlinedEmberTex.dispose();
      dodgePlumeGeo.dispose();
      dodgePlumeTex.dispose();
      dodgePlumes.forEach((p) => p.mat.dispose());
      dodgeTrailGeo.dispose();
      dodgeRibbonTex.dispose();
      dodgeTrails.forEach((tr) => tr.mat.dispose());
    },
  };
}
