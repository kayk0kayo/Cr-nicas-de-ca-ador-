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
import { createBreathingSculptVfxPool } from './breathingFormSculptVfx';

export const WATER_HOUSE_ID = 8;
export const WATER_HOUSE_CENTER: Vec2XZ = { x: 0, z: 1500 }; // 1,500m (1.5 km) straight South (+Z) of Village 1
export const WATER_HOUSE_WALL_RADIUS = 38.0;
export const WATER_HOUSE_ONI_BAN_RADIUS = 41.0;

// Traditional Water Master Estate Landmark Coordinates
export const WATER_HOUSE_MAIN_POS: Vec2XZ = { x: 0, z: 1514.0 };
export const WATER_HOUSE_MASTER_POS: Vec2XZ = { x: 2.2, z: 1503.5 };
export const WATER_HOUSE_DUMMY_POS: Vec2XZ = { x: -15.5, z: 1488.5 };
export const WATER_HOUSE_SPAWN_POS: Vec2XZ = { x: 15.5, z: 1493.5 };
export const WATER_HOUSE_POND_POS: Vec2XZ = { x: -13.0, z: 1510.0 };

/**
 * Builds the ~1,500m (1.5 km) guided dirt trail from Village 1's South Gate
 * straight south through mist-lined pine forests to the Water Master's traditional house.
 */
export function buildWaterHouseTrailWaypoints(
  v1Center: Vec2XZ,
  v1Radius: number
): Vec2XZ[] {
  const startX = v1Center.x;
  const startZ = v1Center.z + (v1Radius + 3.5);
  const gateEntryX = WATER_HOUSE_CENTER.x;
  const gateEntryZ = WATER_HOUSE_CENTER.z - (WATER_HOUSE_WALL_RADIUS + 2.5);

  const pts: Vec2XZ[] = [
    { x: startX, z: startZ },
    { x: startX, z: startZ + 18 },
  ];

  const steps = 34;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const lz = THREE.MathUtils.lerp(startZ + 18, gateEntryZ, f);
    const envelope = Math.sin(f * Math.PI);
    const swayX =
      (Math.sin(f * Math.PI * 3.0) * 15 + Math.cos(f * Math.PI * 5.0) * 6.0) * envelope;
    pts.push({
      x: startX + swayX,
      z: lz,
    });
  }

  pts.push({ x: gateEntryX, z: gateEntryZ });
  pts.push({ x: WATER_HOUSE_CENTER.x, z: WATER_HOUSE_CENTER.z - 26 });
  pts.push({ x: WATER_HOUSE_CENTER.x, z: WATER_HOUSE_CENTER.z - 8 });
  return pts;
}

export interface WaterHouseCompoundResult {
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
  pondWaterMesh: THREE.Mesh;
  lanternGlowMeshes: THREE.Mesh[];
  dispose: () => void;
}

function createWaterKanjiBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c2340';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 484);

  const grad = ctx.createLinearGradient(0, 320, 0, 490);
  grad.addColorStop(0, 'rgba(14,165,233,0)');
  grad.addColorStop(0.55, 'rgba(14,165,233,0.45)');
  grad.addColorStop(1, 'rgba(186,230,253,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(20, 310, 216, 180);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '900 132px serif';
  ctx.fillText('水', 128, 188);

  ctx.font = '800 32px serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('狭霧山', 128, 345);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Constructs the Traditional Water Master House compound (1.5 km South of Village 1):
 * - Authentic Taishō mountain cedar residence with indigo kawara roof, engawa veranda & '水' banners
 * - Serene koi pond & cascading stone waterfall
 * - Wooden perimeter fence with North Torii-style welcoming archway
 * - Interactive Water Training Yard & Training Dummy
 * - Interactive Spawn Shrine #8 (Indigo/Cerulean)
 */
export function buildWaterHouseCompound(
  scene: THREE.Scene,
  groundHeightAt: (x: number, z: number) => number,
  addCircleCollider: (x: number, z: number, radius: number, kind?: 'wall' | 'building' | 'solid') => void,
  addBoxCollider: (minX: number, maxX: number, minZ: number, maxZ: number, kind?: 'wall' | 'building' | 'solid') => void,
  maxAniso: number
): WaterHouseCompoundResult {
  const root = new THREE.Group();
  root.name = 'WaterHouseCompound';
  const staticBatchGroup = new THREE.Group();
  staticBatchGroup.name = 'WaterHouseStaticBatch';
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
  const bannerTex = createWaterKanjiBannerTexture();
  texs.push(bannerTex);

  const stoneCourtyardMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x525a66, map: rockTex }));
  const blueStoneWalkMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x3f4c5e, map: rockTex }));
  const cedarWoodMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x3b2a1e }));
  const darkCedarMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x241912 }));
  const indigoWoodMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x16324f }));
  const plasterMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xeae4d6 }));
  const indigoRoofMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x1b2638 }));
  const shojiGlowMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.28,
    })
  );
  const bannerMat = trackMat(
    new THREE.MeshLambertMaterial({ map: bannerTex, side: THREE.DoubleSide })
  );
  const waterToroWinTex = createStoneToroWindowTexture();
  const waterChochinTex = createChochinLanternTexture('azure');
  const lanternGlowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: waterToroWinTex, color: 0xe0f2fe })
  );
  const waterChochinMat = trackMat(
    new THREE.MeshBasicMaterial({ map: waterChochinTex, color: 0xf0f9ff })
  );
  const pondWaterMat = trackMat(
    new THREE.MeshPhongMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      specular: new THREE.Color(0xbae6fd),
      shininess: 90,
      transparent: true,
      opacity: 0.86,
    })
  );
  const waterfallMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 })
  );

  const cx = WATER_HOUSE_CENTER.x;
  const cz = WATER_HOUSE_CENTER.z;
  const baseY = groundHeightAt(cx, cz);

  // 1. Stone Courtyard Disc & North-South Ceremonial Approach
  const centralDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(11.5, 12.2, 0.14, 24)),
    stoneCourtyardMat
  );
  centralDisc.position.set(cx, baseY + 0.04, cz - 2);
  staticBatchGroup.add(centralDisc);

  const mainAve = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 0.12, 42.0)),
    blueStoneWalkMat
  );
  mainAve.position.set(cx, baseY + 0.04, cz - 16.0);
  staticBatchGroup.add(mainAve);

  const westBranch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16.0, 0.12, 3.2)),
    blueStoneWalkMat
  );
  westBranch.position.set(-7.8, baseY + 0.04, WATER_HOUSE_DUMMY_POS.z);
  staticBatchGroup.add(westBranch);

  const eastBranch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16.0, 0.12, 3.2)),
    blueStoneWalkMat
  );
  eastBranch.position.set(7.8, baseY + 0.04, WATER_HOUSE_SPAWN_POS.z);
  staticBatchGroup.add(eastBranch);

  // 2. Traditional Perimeter Wooden Garden Fence with North Gate (-Z facing Village 1)
  const fenceSegCount = 24;
  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.32, 2.2, 0.32));
  const fenceRailGeo = trackGeo(new THREE.BoxGeometry(9.6, 1.55, 0.28));
  for (let i = 0; i < fenceSegCount; i++) {
    const a = (i / fenceSegCount) * Math.PI * 2;
    // Leave wide North Gate open around angle = -PI/2 (sin = -1, cos = 0) -> z = cz - R
    const gx = cx + Math.cos(a) * WATER_HOUSE_WALL_RADIUS;
    const gz = cz + Math.sin(a) * WATER_HOUSE_WALL_RADIUS;
    if (gz < cz - WATER_HOUSE_WALL_RADIUS + 6.5 && Math.abs(gx - cx) < 6.8) {
      continue;
    }
    const gy = groundHeightAt(gx, gz);
    const panel = new THREE.Mesh(fenceRailGeo, cedarWoodMat);
    panel.position.set(gx, gy + 0.85, gz);
    panel.rotation.y = -a + Math.PI * 0.5;
    staticBatchGroup.add(panel);

    const post = new THREE.Mesh(fencePostGeo, darkCedarMat);
    post.position.set(gx, gy + 1.1, gz);
    staticBatchGroup.add(post);
    addCircleCollider(gx, gz, 1.85, 'wall');
  }

  // Welcoming North Wooden Gate (Kabukimon) facing Village 1
  const gateZ = cz - WATER_HOUSE_WALL_RADIUS;
  const gateY = groundHeightAt(cx, gateZ);
  for (const sign of [-1, 1]) {
    const gPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.42, 5.4, 8)), darkCedarMat);
    gPost.position.set(cx + sign * 4.4, gateY + 2.7, gateZ);
    staticBatchGroup.add(gPost);
    addCircleCollider(cx + sign * 4.4, gateZ, 0.6, 'solid');
  }
  const gateBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.4, 0.55, 0.72)), indigoWoodMat);
  gateBeam.position.set(cx, gateY + 5.2, gateZ);
  staticBatchGroup.add(gateBeam);
  const gateRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.42, 2.2)), indigoRoofMat);
  gateRoof.position.set(cx, gateY + 5.72, gateZ);
  staticBatchGroup.add(gateRoof);

  // 3. Traditional Water Master's Mountain House (facing -Z North toward arriving player)
  const hx = WATER_HOUSE_MAIN_POS.x;
  const hz = WATER_HOUSE_MAIN_POS.z;
  const hy = groundHeightAt(hx, hz);

  const foundation = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.6, 0.92, 11.4)),
    stoneCourtyardMat
  );
  foundation.position.set(hx, hy + 0.46, hz);
  staticBatchGroup.add(foundation);

  // Wooden Engawa veranda facing North (-Z)
  const veranda = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.8, 0.24, 2.3)),
    cedarWoodMat
  );
  veranda.position.set(hx, hy + 0.9, hz - 6.3);
  staticBatchGroup.add(veranda);

  // Stone entry steps on North side (-Z)
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.6, 0.26, 0.85)),
      stoneCourtyardMat
    );
    step.position.set(hx, hy + 0.68 - st * 0.24, hz - 7.6 - st * 0.65);
    staticBatchGroup.add(step);
  }

  // Main House Body (traditional white plaster & dark cedar timber frame)
  const mainBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.2, 3.8, 10.2)),
    plasterMat
  );
  mainBody.position.set(hx, hy + 2.82, hz);
  staticBatchGroup.add(mainBody);

  // Timber frame corner & structural pillars
  [-6.9, -3.2, 3.2, 6.9].forEach((px) => {
    const pNorth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 4.0, 0.34)), darkCedarMat);
    pNorth.position.set(hx + px, hy + 2.9, hz - 5.15);
    staticBatchGroup.add(pNorth);
    const pSouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 4.0, 0.34)), darkCedarMat);
    pSouth.position.set(hx + px, hy + 2.9, hz + 5.15);
    staticBatchGroup.add(pSouth);
  });

  // Shoji sliding doors glowing softly with cool lamp light
  [-4.8, 0, 4.8].forEach((sx) => {
    const shoji = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.7, 0.16)), shojiGlowMat);
    shoji.position.set(hx + sx, hy + 2.38, hz - 5.12);
    staticBatchGroup.add(shoji);
  });

  // Hanging '水' calligraphy banners flanking the entrance
  [-1, 1].forEach((sign) => {
    const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 2.3)), bannerMat);
    banner.position.set(hx + sign * 2.95, hy + 3.25, hz - 7.25);
    staticBatchGroup.add(banner);
  });

  // Traditional sloped kawara hip roof (Irimoya silhouette)
  const lowerRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(11.0, 3.1, 4)),
    indigoRoofMat
  );
  lowerRoof.rotation.y = Math.PI * 0.25;
  lowerRoof.scale.set(1.24, 1.0, 0.96);
  lowerRoof.position.set(hx, hy + 6.1, hz);
  staticBatchGroup.add(lowerRoof);

  const roofRidge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 0.44, 0.46)),
    indigoWoodMat
  );
  roofRidge.position.set(hx, hy + 7.62, hz);
  staticBatchGroup.add(roofRidge);

  addBoxCollider(hx - 8.0, hx + 8.0, hz - 6.2, hz + 6.0, 'building');

  // 4. Serene Koi Pond & Stone Waterfall on West side of the house
  const px = WATER_HOUSE_POND_POS.x;
  const pz = WATER_HOUSE_POND_POS.z;
  const py = groundHeightAt(px, pz);

  const pondRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(4.8, 0.55, 7, 20)),
    stoneCourtyardMat
  );
  pondRim.rotation.x = Math.PI * 0.5;
  pondRim.position.set(px, py + 0.16, pz);
  staticBatchGroup.add(pondRim);

  const pondWaterMesh = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(4.65, 24)),
    pondWaterMat
  );
  pondWaterMesh.rotation.x = -Math.PI * 0.5;
  pondWaterMesh.position.set(px, py + 0.14, pz);
  root.add(pondWaterMesh);

  // Small waterfall rock cascade feeding the pond
  const fallRock = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(2.4, 1)),
    stoneCourtyardMat
  );
  fallRock.position.set(px - 3.6, py + 1.4, pz + 2.4);
  fallRock.scale.set(1.1, 1.35, 0.95);
  staticBatchGroup.add(fallRock);
  addCircleCollider(px - 3.6, pz + 2.4, 2.5, 'solid');

  const fallStream = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.15, 2.75)),
    waterfallMat
  );
  fallStream.position.set(px - 2.2, py + 1.3, pz + 1.5);
  fallStream.rotation.y = Math.PI * 0.25;
  fallStream.rotation.x = -0.22;
  root.add(fallStream);

  // 5. Tiered Kasuga Stone Path Lanterns (Tōrō) & Hanging Azure Veranda Chōchin Lanterns
  const lanternGlowMeshes: THREE.Mesh[] = [];
  const lanternSpots: [number, number][] = [
    [cx - 3.5, cz - 28],
    [cx + 3.5, cz - 28],
    [cx - 3.8, cz - 12],
    [cx + 3.8, cz - 12],
    [hx - 3.6, hz - 8.8],
    [hx + 3.6, hz - 8.8],
    [WATER_HOUSE_POND_POS.x + 5.1, WATER_HOUSE_POND_POS.z - 2.2],
    [WATER_HOUSE_DUMMY_POS.x + 4.8, WATER_HOUSE_DUMMY_POS.z - 4.8],
    [WATER_HOUSE_SPAWN_POS.x - 3.4, WATER_HOUSE_SPAWN_POS.z - 3.4],
  ];
  const lPlinthGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.24, 0.72));
  const lPedGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.3, 1.16, 6));
  const lShelfGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.12, 0.6));
  const lBoxGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.48, 0.44));
  const lCapGeo = trackGeo(new THREE.ConeGeometry(0.64, 0.36, 4));
  const lFinialGeo = trackGeo(new THREE.OctahedronGeometry(0.1, 0));
  lanternSpots.forEach(([lx, lz]) => {
    const ly = groundHeightAt(lx, lz);
    const plinth = new THREE.Mesh(lPlinthGeo, stoneCourtyardMat);
    plinth.position.set(lx, ly + 0.12, lz);
    staticBatchGroup.add(plinth);
    const ped = new THREE.Mesh(lPedGeo, stoneCourtyardMat);
    ped.position.set(lx, ly + 0.8, lz);
    staticBatchGroup.add(ped);
    const shelf = new THREE.Mesh(lShelfGeo, blueStoneWalkMat);
    shelf.position.set(lx, ly + 1.42, lz);
    staticBatchGroup.add(shelf);
    const glow = new THREE.Mesh(lBoxGeo, lanternGlowMat);
    glow.position.set(lx, ly + 1.72, lz);
    root.add(glow);
    lanternGlowMeshes.push(glow);
    const cap = new THREE.Mesh(lCapGeo, indigoRoofMat);
    cap.rotation.y = Math.PI * 0.25;
    cap.position.set(lx, ly + 2.1, lz);
    staticBatchGroup.add(cap);
    const finial = new THREE.Mesh(lFinialGeo, indigoWoodMat);
    finial.position.set(lx, ly + 2.34, lz);
    staticBatchGroup.add(finial);
    addCircleCollider(lx, lz, 0.5, 'solid');
  });

  // Hanging Azure Chōchin Lanterns on the Water Master's Veranda & North Kabukimon Gate
  const wChochinPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const bulge = Math.sin(t * Math.PI);
    wChochinPts.push(new THREE.Vector2(0.15 + bulge * 0.1, (t - 0.5) * 0.54));
  }
  const wChochinGeo = trackGeo(new THREE.LatheGeometry(wChochinPts, 12));
  const wCapGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.065, 10));
  const wCordGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6));
  const addWaterHangingChochin = (lx: number, ly: number, lz: number) => {
    const cord = new THREE.Mesh(wCordGeo, darkCedarMat);
    cord.position.set(lx, ly + 0.46, lz);
    staticBatchGroup.add(cord);
    const cTop = new THREE.Mesh(wCapGeo, darkCedarMat);
    cTop.position.set(lx, ly + 0.27, lz);
    staticBatchGroup.add(cTop);
    const body = new THREE.Mesh(wChochinGeo, waterChochinMat);
    body.position.set(lx, ly, lz);
    root.add(body);
    lanternGlowMeshes.push(body);
    const cBot = new THREE.Mesh(wCapGeo, darkCedarMat);
    cBot.position.set(lx, ly - 0.27, lz);
    staticBatchGroup.add(cBot);
  };
  [-5.6, -2.2, 2.2, 5.6].forEach((xOff) => {
    addWaterHangingChochin(hx + xOff, hy + 3.52, hz - 6.75);
  });
  [-3.85, 3.85].forEach((xOff) => {
    addWaterHangingChochin(cx + xOff, gateY + 4.35, gateZ - 0.35);
  });

  // 6. Water Training Yard & Interactive Training Dummy
  const dx = WATER_HOUSE_DUMMY_POS.x;
  const dz = WATER_HOUSE_DUMMY_POS.z;
  const dy = groundHeightAt(dx, dz);

  const sandPad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.5, 6.9, 0.1, 24)),
    trackMat(new THREE.MeshLambertMaterial({ color: 0x9aa4b0 }))
  );
  sandPad.position.set(dx, dy + 0.03, dz);
  staticBatchGroup.add(sandPad);

  const dummyBasePos = new THREE.Vector3(dx, dy, dz);
  const dummyWorldPos = new THREE.Vector3(dx, dy + 1.35, dz);
  const dummyPivot = new THREE.Group();
  dummyPivot.position.copy(dummyBasePos);
  dummyPivot.userData = { isWaterHouseDummy: true };

  const dummyStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 0.24, 10)), darkCedarMat);
  dummyStand.position.y = 0.12;
  dummyPivot.add(dummyStand);
  const dummyPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 1.9, 8)), darkCedarMat);
  dummyPole.position.y = 0.95;
  dummyPivot.add(dummyPole);

  const dummyHitFlashMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xb79973 }));
  const dummyTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.29, 0.25, 0.92, 10)), dummyHitFlashMat);
  dummyTorso.position.y = 1.25;
  dummyPivot.add(dummyTorso);

  const dummySash = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.045, 6, 14)), indigoWoodMat);
  dummySash.rotation.x = Math.PI * 0.5;
  dummySash.position.y = 1.05;
  dummyPivot.add(dummySash);

  const dummyArms = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 1.18, 8)), darkCedarMat);
  dummyArms.rotation.z = Math.PI * 0.5;
  dummyArms.position.y = 1.48;
  dummyPivot.add(dummyArms);

  const dummyHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 10)), dummyHitFlashMat);
  dummyHead.position.y = 1.92;
  dummyPivot.add(dummyHead);

  root.add(dummyPivot);
  addCircleCollider(dx, dz, 0.55, 'solid');

  // 7. Interactive Spawn Shrine #8 (Casa do Mestre da Água)
  const sx = WATER_HOUSE_SPAWN_POS.x;
  const sz = WATER_HOUSE_SPAWN_POS.z;
  const sy = groundHeightAt(sx, sz);

  const shrinePlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.5, 1.8, 0.34, 8)),
    stoneCourtyardMat
  );
  shrinePlinth.position.set(sx, sy + 0.17, sz);
  staticBatchGroup.add(shrinePlinth);

  const shrinePillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.75, 1.55, 0.75)),
    indigoWoodMat
  );
  shrinePillar.position.set(sx, sy + 1.08, sz);
  staticBatchGroup.add(shrinePillar);

  const shrineCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.95, 0.55, 4)),
    indigoRoofMat
  );
  shrineCap.rotation.y = Math.PI * 0.25;
  shrineCap.position.set(sx, sy + 2.08, sz);
  staticBatchGroup.add(shrineCap);

  const spawnOrbMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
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
    pondWaterMesh,
    lanternGlowMeshes,
    dispose: () => {
      scene.remove(root);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

// ============================================================================
// ZERO-GC 3D UKIYO-E WATER BREATHING COMBAT VFX & WATER DODGE ROLL SYSTEM
// Deep Prussian-Blue & Cyan Contoured Waves, White Seafoam Crests,
// Crisp Sumi-e Outlines, Droplet Splashes & 10th Form Water Dragon!
// ============================================================================
export interface WaterCombatVfxSystem {
  emitBasicWaterSlash: (
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    isHeavy: boolean,
    comboStep: number,
    quality?: string
  ) => void;
  spawnWaterImpactBurst: (pos: THREE.Vector3, quality?: string) => void;
  triggerWaterFormVfx: (
    formIndex: number,
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    quality?: string
  ) => void;
  emitWaterSkillTrail: (
    formIndex: number,
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    progress: number,
    quality?: string
  ) => void;
  triggerWaterDodgeRoll: (
    origin: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality?: string
  ) => void;
  emitWaterDodgeTrail: (
    pos: THREE.Vector3,
    dirX: number,
    dirZ: number,
    quality?: string,
    prevPos?: THREE.Vector3
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function createUkiyoeWaterCrescentTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);

  const drawWaveArc = (
    rOuter: number,
    rInner: number,
    fillStyle: string | CanvasGradient,
    rippleAmp: number,
    strokeStyle?: string,
    lineWidth = 0
  ) => {
    ctx.beginPath();
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = -Math.PI * 0.78 + f * Math.PI * 1.56;
      const taper = Math.pow(Math.sin(f * Math.PI), 0.72);
      const claw =
        rippleAmp > 0
          ? (Math.sin(f * Math.PI * 11) * 0.65 + Math.cos(f * Math.PI * 5.5) * 0.45) *
            rippleAmp *
            taper
          : 0;
      const r = rOuter + claw;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const a = -Math.PI * 0.78 + f * Math.PI * 1.56;
      const taper = Math.pow(Math.sin(f * Math.PI), 0.72);
      const innerRipple = rippleAmp > 0 ? Math.sin(f * Math.PI * 8) * rippleAmp * 0.25 * taper : 0;
      const r = THREE.MathUtils.lerp(rOuter, rInner, taper) + innerRipple;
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

  // 1. Bold Sumi-e pitch-black ink outer contour
  drawWaveArc(115, 62, 'rgba(6, 11, 20, 0.97)', 10, '#050a14', 5);

  // 2. Deep Hokusai Prussian & cobalt blue current
  const deepGrad = ctx.createRadialGradient(0, 0, 50, 0, 0, 120);
  deepGrad.addColorStop(0.4, '#0c4a6e');
  deepGrad.addColorStop(0.7, '#0369a1');
  deepGrad.addColorStop(0.92, '#0284c7');
  deepGrad.addColorStop(1, '#082f49');
  drawWaveArc(109, 68, deepGrad, 8.5);

  // 3. Secondary thin Sumi-e contour lines inside the wave (iconic Demon Slayer water look)
  drawWaveArc(102, 76, 'rgba(14, 165, 233, 0.92)', 6.5, 'rgba(7, 16, 30, 0.85)', 3);

  // 4. Luminous sky-cyan inner stream
  const cyanGrad = ctx.createRadialGradient(0, 0, 66, 0, 0, 104);
  cyanGrad.addColorStop(0, '#7dd3fc');
  cyanGrad.addColorStop(0.55, '#38bdf8');
  cyanGrad.addColorStop(1, '#bae6fd');
  drawWaveArc(97, 81, cyanGrad, 4.5);

  // 5. Crisp white Ukiyo-e seafoam spine & spray claws
  drawWaveArc(92, 86, '#f8fafc', 2.8);
  for (let i = 0; i < 18; i++) {
    const f = i / 17;
    const a = -Math.PI * 0.68 + f * Math.PI * 1.36;
    const r = 105 + (i % 3) * 4.5;
    const rad = 2.6 + (i % 3) * 1.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rad + 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#07101f';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, rad, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e0f2fe';
    ctx.fill();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOutlinedWaterWavePlumeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Iconic Hokusai Great-Wave curling claw silhouette with ink contours & seafoam tips
  const drawWavePlume = (scale: number, yShift: number) => {
    ctx.save();
    ctx.translate(128, 224 + yShift);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(72, 6, 102, -46, 68, -108);
    ctx.bezierCurveTo(46, -150, 22, -194, -16, -206);
    ctx.bezierCurveTo(-58, -218, -88, -172, -62, -138);
    ctx.bezierCurveTo(-46, -158, -18, -146, -28, -108);
    ctx.bezierCurveTo(-72, -128, -90, -56, -56, -6);
    ctx.bezierCurveTo(-36, 12, -18, 14, 0, 12);
    ctx.closePath();
    ctx.restore();
  };

  // 1. Bold Sumi-e black outline
  drawWavePlume(1.03, 0);
  ctx.fillStyle = '#070e1a';
  ctx.fill();
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#050b16';
  ctx.stroke();

  // 2. Deep cobalt-to-azure body
  drawWavePlume(0.92, -2);
  const g1 = ctx.createLinearGradient(128, 228, 128, 22);
  g1.addColorStop(0, '#082f49');
  g1.addColorStop(0.38, '#0369a1');
  g1.addColorStop(0.75, '#0ea5e9');
  g1.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = g1;
  ctx.fill();

  // 3. Inner Ukiyo-e ink swirl band
  drawWavePlume(0.74, -4);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(7, 16, 30, 0.84)';
  ctx.stroke();
  const g2 = ctx.createLinearGradient(128, 214, 128, 44);
  g2.addColorStop(0, '#0284c7');
  g2.addColorStop(0.55, '#38bdf8');
  g2.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = g2;
  ctx.fill();

  // 4. Frothy white foam crest core & floating ink-ringed droplets
  drawWavePlume(0.44, -9);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  const foamDots = [
    [66, 62, 6.5],
    [82, 42, 5.0],
    [108, 28, 5.5],
    [146, 34, 4.5],
    [54, 96, 4.8],
    [186, 84, 5.2],
  ];
  for (const [fx, fy, fr] of foamDots) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr + 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#060d18';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOutlinedWaterRibbonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  const drawStream = (yCenter: number, halfH: number, amp: number, phase = 0) => {
    ctx.beginPath();
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = 12 + f * 488;
      const env = Math.pow(Math.sin(f * Math.PI), 0.52);
      const wave =
        Math.sin(f * Math.PI * 7.0 + phase) * amp * 0.6 +
        Math.abs(Math.sin(f * Math.PI * 11.0 + 0.5)) * amp * 0.48;
      const y = yCenter - (halfH + Math.abs(wave)) * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const x = 12 + f * 488;
      const env = Math.pow(Math.sin(f * Math.PI), 0.52);
      const wave = Math.cos(f * Math.PI * 6.0 + phase) * amp * 0.52;
      const y = yCenter + (halfH * 0.84 + Math.abs(wave)) * env;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // 1. Thick pitch-black Sumi-e contour
  drawStream(64, 34, 21);
  ctx.fillStyle = '#060d18';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#050b16';
  ctx.stroke();

  // 2. Deep ocean Prussian/cobalt stream
  drawStream(64, 26, 17);
  const blueStream = ctx.createLinearGradient(14, 64, 498, 64);
  blueStream.addColorStop(0, '#082f49');
  blueStream.addColorStop(0.28, '#0369a1');
  blueStream.addColorStop(0.68, '#0ea5e9');
  blueStream.addColorStop(1, '#075985');
  ctx.fillStyle = blueStream;
  ctx.fill();

  // 3. Inner Sumi-e wave-separation ink streak + bright cyan current
  drawStream(64, 16, 11, 0.35);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(7, 16, 30, 0.8)';
  ctx.stroke();
  const cyanStream = ctx.createLinearGradient(14, 64, 498, 64);
  cyanStream.addColorStop(0, '#0284c7');
  cyanStream.addColorStop(0.45, '#38bdf8');
  cyanStream.addColorStop(0.8, '#bae6fd');
  cyanStream.addColorStop(1, '#38bdf8');
  ctx.fillStyle = cyanStream;
  ctx.fill();

  // 4. White seafoam core streak & outlined spray beads
  drawStream(64, 6.5, 4.5, 0.6);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  for (let i = 0; i < 9; i++) {
    const bx = 56 + i * 50;
    const by = i % 2 === 0 ? 22 + (i % 3) * 4 : 102 - (i % 3) * 4;
    const br = 3.2 + (i % 2) * 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, br + 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#060d18';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlackOutlinedWaterParticleTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  // Curved Ukiyo-e / Demon Slayer water splash droplet shard with bold pitch-black contour
  ctx.beginPath();
  ctx.moveTo(108, 42);
  ctx.bezierCurveTo(88, 22, 46, 26, 26, 56);
  ctx.bezierCurveTo(18, 70, 26, 94, 48, 98);
  ctx.bezierCurveTo(72, 102, 92, 84, 82, 64);
  ctx.bezierCurveTo(96, 60, 106, 52, 108, 42);
  ctx.closePath();

  // Thick Sumi-e pitch-black outline
  ctx.strokeStyle = '#050b16';
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Cobalt -> azure -> sky cyan water gradient
  const wGrad = ctx.createLinearGradient(28, 94, 100, 34);
  wGrad.addColorStop(0.0, '#0369a1');
  wGrad.addColorStop(0.42, '#0284c7');
  wGrad.addColorStop(0.75, '#38bdf8');
  wGrad.addColorStop(1.0, '#e0f2fe');
  ctx.fillStyle = wGrad;
  ctx.fill();

  // Crisp inner white seafoam highlight + thin dark ink wave linework
  ctx.beginPath();
  ctx.moveTo(42, 76);
  ctx.quadraticCurveTo(58, 52, 84, 46);
  ctx.strokeStyle = 'rgba(5, 11, 22, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(52, 54, 15, 7.5, -0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Satellite black-outlined water beads
  const beads: Array<[number, number, number, string]> = [
    [22, 28, 5.4, '#7dd3fc'],
    [104, 88, 5.0, '#f8fafc'],
    [24, 104, 4.4, '#38bdf8'],
    [98, 20, 4.0, '#e0f2fe'],
  ];
  for (const [bx, by, br, bcol] of beads) {
    ctx.beginPath();
    ctx.arc(bx, by, br + 3.0, 0, Math.PI * 2);
    ctx.fillStyle = '#050b16';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = bcol;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWaterCombatVfxSystem(scene: THREE.Scene): WaterCombatVfxSystem {
  const root = new THREE.Group();
  root.name = 'WaterCombatVfxRoot';
  scene.add(root);

  const ukiyoeSlashPool = createUkiyoeSlashPool(root, 'water', 30, 16);
  const waterDragonSculpt = createBreathingSculptVfxPool(root, 'water_dragon', 2);

  const crescentTex = createUkiyoeWaterCrescentTexture();
  const crescentGeo = new THREE.PlaneGeometry(3.35, 3.35);
  crescentGeo.rotateX(-Math.PI * 0.5);

  const MAX_CRESCENTS = 22;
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

  // Expanding Water Ripple Rings
  const MAX_RINGS = 14;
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
      color: i % 2 === 0 ? 0x38bdf8 : 0xe0f2fe,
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
      endScale: 3.6,
      riseSpeed: 0.65,
      spinRate: 0,
      mesh,
      mat,
    });
  }
  let ringCursor = 0;

  // Instanced Velocity-Stretched Water Droplets, Rain Streaks & Seafoam Bubbles Pool
  const MAX_DROPS = 160;
  const dropGeo = new THREE.OctahedronGeometry(0.088, 1);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, MAX_DROPS);
  dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropMesh.frustumCulled = false;

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _velDir = new THREE.Vector3();
  const WATER_PALETTE = [0x0284c7, 0x38bdf8, 0x7dd3fc, 0xf0f9ff, 0x0369a1, 0xe0f2fe];
  for (let i = 0; i < MAX_DROPS; i++) {
    _dummy.position.set(0, -999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    dropMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHex(WATER_PALETTE[i % WATER_PALETTE.length]);
    dropMesh.setColorAt(i, _col);
  }
  if (dropMesh.instanceColor) dropMesh.instanceColor.needsUpdate = true;
  root.add(dropMesh);

  interface DropSlot {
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
    gravity: number;
    swirlRate: number;
    pivotX: number;
    pivotZ: number;
    stretchMult: number;
  }
  const drops: DropSlot[] = Array.from({ length: MAX_DROPS }, () => ({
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
    gravity: 11.5,
    swirlRate: 0,
    pivotX: 0,
    pivotZ: 0,
    stretchMult: 1.8,
  }));
  let dropCursor = 0;

  // Instanced Black-Outlined Water Splash Particles (Crossed 2-plane 3D cards for loose basic attack water drops)
  const MAX_OUTLINED_WATER = 180;
  const outlinedWaterTex = createBlackOutlinedWaterParticleTexture();
  const owPos = new Float32Array([
    -0.21, -0.21, 0,
     0.21, -0.21, 0,
     0.21,  0.21, 0,
    -0.21,  0.21, 0,
    -0.21, 0, -0.21,
     0.21, 0, -0.21,
     0.21, 0,  0.21,
    -0.21, 0,  0.21,
  ]);
  const owUvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const outlinedWaterGeo = new THREE.BufferGeometry();
  outlinedWaterGeo.setAttribute('position', new THREE.BufferAttribute(owPos, 3));
  outlinedWaterGeo.setAttribute('uv', new THREE.BufferAttribute(owUvs, 2));
  outlinedWaterGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const outlinedWaterMat = new THREE.MeshBasicMaterial({
    map: outlinedWaterTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.14,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const outlinedWaterMesh = new THREE.InstancedMesh(
    outlinedWaterGeo,
    outlinedWaterMat,
    MAX_OUTLINED_WATER
  );
  outlinedWaterMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  outlinedWaterMesh.frustumCulled = false;
  outlinedWaterMesh.renderOrder = 5;
  const OUTLINED_WATER_TINTS = [0xffffff, 0xe0f2fe, 0xbae6fd, 0x7dd3fc, 0x38bdf8];
  for (let i = 0; i < MAX_OUTLINED_WATER; i++) {
    _dummy.position.set(0, -999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    outlinedWaterMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHex(OUTLINED_WATER_TINTS[i % OUTLINED_WATER_TINTS.length]);
    outlinedWaterMesh.setColorAt(i, _col);
  }
  if (outlinedWaterMesh.instanceColor) outlinedWaterMesh.instanceColor.needsUpdate = true;
  root.add(outlinedWaterMesh);

  interface OutlinedWaterSlot {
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
    gravity: number;
    tintHex: number;
  }
  const outlinedWaterDrops: OutlinedWaterSlot[] = Array.from({ length: MAX_OUTLINED_WATER }, () => ({
    active: false,
    age: 0,
    maxAge: 0.42,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    spin: 0,
    spinRate: 5,
    gravity: 6.2,
    tintHex: 0xffffff,
  }));
  let outlinedWaterCursor = 0;

  // Outlined Ukiyo-e Animated Water Wave Plumes & Swept Flowing Ribbons (used in ALL 10 forms & Water Dash!)
  const dodgePlumeTex = createOutlinedWaterWavePlumeTexture();
  const dodgeRibbonTex = createOutlinedWaterRibbonTexture();
  const dodgePlumeGeo = new THREE.PlaneGeometry(1.72, 2.15);
  dodgePlumeGeo.translate(0, 0.85, 0);
  const dodgeTrailGeo = new THREE.PlaneGeometry(2.95, 1.38);

  const MAX_DODGE_PLUMES = 20;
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
    wavePhase: number;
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
    });
    const mesh = new THREE.Mesh(dodgePlumeGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    dodgePlumes.push({
      active: false,
      age: 0,
      maxAge: 0.44,
      startScale: 0.65,
      endScale: 1.5,
      vx: 0,
      vy: 1.0,
      vz: 0,
      spinZ: 0,
      wavePhase: i * 0.7,
      mesh,
      mat,
    });
  }
  let dodgePlumeCursor = 0;

  const MAX_DODGE_TRAILS = 16;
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
    wavePhase: number;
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
    });
    const mesh = new THREE.Mesh(dodgeTrailGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    dodgeTrails.push({
      active: false,
      age: 0,
      maxAge: 0.46,
      startScaleX: 0.9,
      endScaleX: 1.45,
      startScaleY: 0.85,
      endScaleY: 1.32,
      vx: 0,
      vy: 0.35,
      vz: 0,
      wavePhase: i * 0.9,
      mesh,
      mat,
    });
  }
  let dodgeTrailCursor = 0;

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
    tintHex = 0xffffff,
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
    riseSpeed = 0.6,
    spinRate = 2.4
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
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(tiltX, Math.random() * Math.PI, tiltZ);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  };

  const spawnDrop = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number,
    gravity = 11.5,
    swirlRate = 0,
    pivotX = x,
    pivotZ = z,
    stretchMult = 2.0
  ) => {
    const slot = drops[dropCursor];
    dropCursor = (dropCursor + 1) % MAX_DROPS;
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
    slot.gravity = gravity;
    slot.swirlRate = swirlRate;
    slot.pivotX = pivotX;
    slot.pivotZ = pivotZ;
    slot.stretchMult = stretchMult;
  };

  const spawnOutlinedWaterParticle = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number,
    gravity = 6.2,
    tintHex = 0xffffff
  ) => {
    const slot = outlinedWaterDrops[outlinedWaterCursor];
    outlinedWaterCursor = (outlinedWaterCursor + 1) % MAX_OUTLINED_WATER;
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
    slot.gravity = gravity;
    slot.tintHex = tintHex;
  };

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
    slot.spinZ = (Math.random() - 0.5) * 1.45;
    slot.wavePhase = Math.random() * Math.PI * 2;
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(tiltX, yaw, (Math.random() - 0.5) * 0.25);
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
    vx = 0,
    vz = 0,
    tintHex = 0xffffff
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
    slot.wavePhase = Math.random() * Math.PI * 2;
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 1;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.order = 'YXZ';
    slot.mesh.rotation.set(rollX, yaw, 0);
    slot.mesh.scale.set(startScaleX, startScaleY, 1);
    slot.mesh.visible = true;
  };

  const _waterSlashEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _waterSlashQuat = new THREE.Quaternion();
  const _waterSlashPt = new THREE.Vector3();
  const _waterSlashTan = new THREE.Vector3();

  const emitBasicWaterSlash: WaterCombatVfxSystem['emitBasicWaterSlash'] = (
    origin,
    fwd,
    right,
    isHeavy,
    comboStep,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(fwd.x, fwd.z);
    const pose = computeComboSlashPose(comboStep, isHeavy);
    const baseYaw = yaw + pose.yawOffset;
    const sweepSign = pose.sweepDir;
    const normQuality: UkiyoeSlashQuality =
      quality === 'baixa' ? 'baixa' : quality === 'media' ? 'media' : 'alta';

    // 1. Sculptural 3D Ukiyo-e Sumi-e Fluid Wave & Whirlpool Brushstroke Arcs (Normal + Additive layers)
    ukiyoeSlashPool.emitBasicSlash(origin, fwd, right, isHeavy, comboStep, normQuality);

    const ox = origin.x + fwd.x * pose.forwardOffset;
    const oy = origin.y + pose.yOffset;
    const oz = origin.z + fwd.z * pose.forwardOffset;

    _waterSlashEuler.set(pose.pitch, baseYaw, pose.roll, 'YXZ');
    _waterSlashQuat.setFromEuler(_waterSlashEuler);

    // 2. Swirling whirlpool ripple ring tilted into the slash plane for unmistakable fluid vortex momentum
    if (quality !== 'baixa') {
      spawnRing(
        ox + fwd.x * 0.45,
        oy - 0.08,
        oz + fwd.z * 0.45,
        0.48 * pose.scale,
        2.05 * pose.scale,
        pose.duration * 0.78,
        0x22d3ee,
        pose.pitch * 0.55,
        pose.roll * 0.45,
        0.24,
        sweepSign * 5.6
      );
    }

    if (isHeavy || comboStep === 4) {
      spawnRing(
        origin.x + fwd.x * 1.55,
        origin.y + 0.2,
        origin.z + fwd.z * 1.55,
        0.42,
        2.85,
        0.36,
        0x0284c7,
        0,
        0,
        0.34,
        4.8
      );
      spawnRing(
        origin.x + fwd.x * 1.55,
        origin.y + 0.34,
        origin.z + fwd.z * 1.55,
        0.3,
        2.1,
        0.28,
        0xe0f2fe,
        pose.pitch * 0.45,
        pose.roll * 0.35,
        0.55,
        -5.8
      );
    }

    // 3. Sleek swirling velocity-stretched fluid current trails tracing the curved wave arc (no water-drop icons)
    const arcSpan = Math.PI * (isHeavy || comboStep === 4 ? 1.18 : 1.02);
    const radius = 1.95 * pose.scale;
    const count = quality === 'baixa' ? 12 : isHeavy || comboStep === 4 ? 30 : 20;
    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const ang = (-0.58 + frac * 1.16) * arcSpan * sweepSign;
      const r = radius * (0.64 + Math.random() * 0.54);
      _waterSlashPt.set(Math.sin(ang) * r, (Math.random() - 0.5) * 0.42, Math.cos(ang) * r);
      _waterSlashPt.applyQuaternion(_waterSlashQuat);

      _waterSlashTan.set(
        Math.cos(ang) * sweepSign * 3.4 + Math.sin(ang) * 2.5,
        1.0 + Math.random() * 2.0,
        -Math.sin(ang) * sweepSign * 3.4 + Math.cos(ang) * 2.5
      );
      _waterSlashTan.applyQuaternion(_waterSlashQuat);

      spawnDrop(
        ox + _waterSlashPt.x,
        Math.max(origin.y + 0.1, oy + _waterSlashPt.y),
        oz + _waterSlashPt.z,
        _waterSlashTan.x + fwd.x * 2.2 + (Math.random() - 0.5) * 1.3,
        1.3 + Math.random() * 2.8 + _waterSlashTan.y * 0.4,
        _waterSlashTan.z + fwd.z * 2.2 + (Math.random() - 0.5) * 1.3,
        (isHeavy || comboStep === 4 ? 0.92 : 0.72) + Math.random() * 0.28,
        0.32 + Math.random() * 0.28,
        9.4,
        sweepSign * (3.4 + Math.random() * 2.4),
        ox,
        oz,
        3.25
      );
    }
  };

  const spawnWaterImpactBurst: WaterCombatVfxSystem['spawnWaterImpactBurst'] = (
    pos,
    quality = 'alta'
  ) => {
    const normQuality: UkiyoeSlashQuality =
      quality === 'baixa' ? 'baixa' : quality === 'media' ? 'media' : 'alta';
    // Crisp Kimetsu no Yaiba deep-blue/cyan/foamy-white spiky contact starburst right on impact!
    ukiyoeSlashPool.emitImpactStarburst(pos, 1.18, normQuality);
    spawnRing(pos.x, pos.y, pos.z, 0.38, 2.75, 0.34, 0x0284c7, Math.random() * 0.35, Math.random() * 0.35, 1.0, 4.8);
    spawnRing(pos.x, pos.y + 0.12, pos.z, 0.26, 2.05, 0.28, 0x22d3ee, -0.32, 0.28, 1.35, -5.6);
    spawnRing(pos.x, pos.y + 0.18, pos.z, 0.18, 1.48, 0.22, 0xf0f9ff, 0.24, -0.24, 1.65, 6.2);
    const count = quality === 'baixa' ? 12 : 24;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 5.4;
      spawnDrop(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(a) * spd,
        2.1 + Math.random() * 4.4,
        Math.sin(a) * spd,
        0.82 + Math.random() * 0.42,
        0.32 + Math.random() * 0.28,
        10.4,
        (i % 2 === 0 ? 1 : -1) * 2.4,
        pos.x,
        pos.z,
        3.15
      );
    }
  };

  const triggerWaterFormVfx: WaterCombatVfxSystem['triggerWaterFormVfx'] = (
    formIndex,
    origin,
    fwd,
    right,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(fwd.x, fwd.z);
    const mult = quality === 'baixa' ? 0.55 : 1.0;
    const uq: UkiyoeSlashQuality =
      quality === 'desativado' ? 'desativado' : quality === 'baixa' ? 'baixa' : 'alta';
    if (uq === 'desativado') return;

    if (formIndex === 1) {
      // 1ª Forma: Minamo Giri — razor-flat 180° horizontal Ukiyo-e surface wave + calm ground ripple
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 1.1,
          y: origin.y + 1.12,
          z: origin.z + fwd.z * 1.1,
          yaw: yaw - 0.16,
          pitch: 0.03,
          roll: 0.04,
          sweepDir: -1,
          startScale: 1.15,
          endScale: 1.65,
          duration: 0.46,
          spinRate: -2.2,
          vx: fwd.x * 4.2,
          vz: fwd.z * 4.2,
          variant: 'primary',
        },
        uq
      );
      if (uq !== 'baixa') {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * 1.35,
            y: origin.y + 1.18,
            z: origin.z + fwd.z * 1.35,
            yaw: yaw - 0.06,
            pitch: -0.04,
            roll: -0.06,
            sweepDir: -1,
            startScale: 1.2,
            endScale: 1.78,
            duration: 0.42,
            spinRate: -2.6,
            vx: fwd.x * 5.0,
            vz: fwd.z * 5.0,
            opacity: 0.78,
            variant: 'accent',
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 1.4, origin.y + 0.18, origin.z + fwd.z * 1.4, 0.55, 4.1, 0.42, 0x38bdf8, 0, 0, 0.2, 3.6);
      spawnRing(origin.x + fwd.x * 2.2, origin.y + 0.22, origin.z + fwd.z * 2.2, 0.4, 3.1, 0.36, 0xe0f2fe, 0, 0, 0.15, 4.4);
    } else if (formIndex === 2) {
      // 2ª Forma: Mizu Guruma — iconic vertical 360° spinning Ukiyo-e Water Wheel!
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 1.2,
          y: origin.y + 1.48,
          z: origin.z + fwd.z * 1.2,
          yaw: yaw + Math.PI * 0.5,
          pitch: 0,
          roll: Math.PI * 0.5,
          sweepDir: 1,
          startScale: 1.02,
          endScale: 1.48,
          duration: 0.56,
          spinRate: 5.4,
          vx: fwd.x * 5.4,
          vy: 0.7,
          vz: fwd.z * 5.4,
          variant: 'wheel',
        },
        uq
      );
      if (uq !== 'baixa') {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * 1.35,
            y: origin.y + 1.54,
            z: origin.z + fwd.z * 1.35,
            yaw: yaw + Math.PI * 0.5,
            pitch: 0.08,
            roll: Math.PI * 0.5,
            sweepDir: 1,
            startScale: 1.08,
            endScale: 1.58,
            duration: 0.5,
            spinRate: 6.2,
            vx: fwd.x * 5.8,
            vy: 0.75,
            vz: fwd.z * 5.8,
            opacity: 0.78,
            variant: 'accent',
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 1.5, origin.y + 1.45, origin.z + fwd.z * 1.5, 0.45, 3.2, 0.48, 0x38bdf8, Math.PI * 0.5, yaw + Math.PI * 0.5, 0.3, 7.6);
    } else if (formIndex === 3) {
      // 3ª Forma: Ryūryū Mai — graceful serpentine flowing Ukiyo-e wave ribbons
      for (let i = 0; i < 3; i++) {
        const side: 1 | -1 = i % 2 === 0 ? -1 : 1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * (0.95 + i * 1.15) + right.x * side * 0.72,
            y: origin.y + 1.04 + (i % 2) * 0.22,
            z: origin.z + fwd.z * (0.95 + i * 1.15) + right.z * side * 0.72,
            yaw: yaw + side * 0.28,
            pitch: side * 0.14,
            roll: side * 0.42,
            sweepDir: side,
            startScale: 0.94,
            endScale: 1.38,
            duration: 0.52,
            spinRate: side * 2.8,
            vx: fwd.x * 4.8 + right.x * side * 1.2,
            vz: fwd.z * 4.8 + right.z * side * 1.2,
            variant: i === 1 ? 'accent' : 'primary',
            opacity: i === 1 ? 0.82 : 0.98,
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 1.5, origin.y + 0.18, origin.z + fwd.z * 1.5, 0.5, 4.2, 0.46, 0x0284c7, 0, 0, 0.2, 4.0);
    } else if (formIndex === 4) {
      // 4ª Forma: Uchishio — 3 surging stacked crashing tide waves
      const rolls = [0.48, -0.52, 0.12];
      for (let i = 0; i < 3; i++) {
        const s: 1 | -1 = i % 2 === 0 ? -1 : 1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * (1.0 + i * 0.92),
            y: origin.y + 0.95 + i * 0.24,
            z: origin.z + fwd.z * (1.0 + i * 0.92),
            yaw: yaw + s * 0.12,
            pitch: (i - 1) * 0.14,
            roll: rolls[i],
            sweepDir: s,
            startScale: 1.0 + i * 0.12,
            endScale: 1.48 + i * 0.16,
            duration: 0.54,
            spinRate: s * 2.6,
            vx: fwd.x * (4.6 + i * 1.1),
            vz: fwd.z * (4.6 + i * 1.1),
            variant: i === 1 ? 'accent' : 'primary',
            opacity: i === 1 ? 0.84 : 1.0,
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 2.1, origin.y + 0.22, origin.z + fwd.z * 2.1, 0.6, 5.1, 0.5, 0x0284c7, 0, 0, 0.35, 3.8);
    } else if (formIndex === 5) {
      // 5ª Forma: Kanten no Jiu — serene merciful translucent Ukiyo-e arc + silky silver-cyan falling rain threads
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 1.15,
          y: origin.y + 1.32,
          z: origin.z + fwd.z * 1.15,
          yaw: yaw - 0.12,
          pitch: -0.14,
          roll: 0.32,
          sweepDir: -1,
          startScale: 1.18,
          endScale: 1.72,
          duration: 0.62,
          spinRate: -1.6,
          vx: fwd.x * 2.8,
          vz: fwd.z * 2.8,
          opacity: 0.92,
          variant: 'primary',
        },
        uq
      );
      if (uq !== 'baixa') {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * 1.3,
            y: origin.y + 1.38,
            z: origin.z + fwd.z * 1.3,
            yaw: yaw + 0.08,
            pitch: -0.18,
            roll: 0.18,
            sweepDir: -1,
            startScale: 1.24,
            endScale: 1.85,
            duration: 0.58,
            spinRate: -1.8,
            vx: fwd.x * 3.1,
            vz: fwd.z * 3.1,
            opacity: 0.72,
            variant: 'accent',
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 1.9, origin.y + 0.22, origin.z + fwd.z * 1.9, 0.5, 5.4, 0.66, 0xbae6fd, 0, 0, 0.8, 1.4);
      const rainCount = Math.round(14 * mult);
      for (let r = 0; r < rainCount; r++) {
        const a = Math.random() * Math.PI * 2;
        const rad = Math.random() * 4.2;
        spawnDrop(
          origin.x + fwd.x * 1.8 + Math.cos(a) * rad,
          origin.y + 3.8 + Math.random() * 2.6,
          origin.z + fwd.z * 1.8 + Math.sin(a) * rad,
          0,
          -6.8 - Math.random() * 3.0,
          0,
          0.42 + Math.random() * 0.22,
          0.62 + Math.random() * 0.24,
          4.0,
          0,
          origin.x,
          origin.z,
          5.6
        );
      }
    } else if (formIndex === 6) {
      // 6ª Forma: Nejire Uzu — towering 360° twisting Ukiyo-e Whirlpool column!
      for (let r = 0; r < 3; r++) {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x,
            y: origin.y + 0.68 + r * 0.58,
            z: origin.z,
            yaw: yaw + r * 2.1,
            pitch: (r - 1) * 0.14,
            roll: (r % 2 === 0 ? 1 : -1) * 0.22,
            sweepDir: 1,
            startScale: 0.96 + r * 0.14,
            endScale: 1.56 + r * 0.2,
            duration: 0.66,
            spinRate: 4.8 + r * 0.8,
            vy: 0.85,
            variant: r === 1 ? 'accent' : 'wheel',
            opacity: r === 1 ? 0.8 : 0.96,
          },
          uq
        );
        spawnRing(origin.x, origin.y + 0.25 + r * 0.65, origin.z, 0.7, 5.8 - r * 0.55, 0.64, r % 2 === 0 ? 0x0284c7 : 0x7dd3fc, 0, 0, 2.2, 6.2);
      }
    } else if (formIndex === 7) {
      // 7ª Forma: Shizuku Hamon Tsuki — ultra-fast piercing water lance through concentric ripple rings!
      for (let r = 0; r < 4; r++) {
        spawnRing(
          origin.x + fwd.x * (1.4 + r * 1.85),
          origin.y + 1.14,
          origin.z + fwd.z * (1.4 + r * 1.85),
          0.22,
          2.2 + r * 0.42,
          0.44,
          r % 2 === 0 ? 0xe0f2fe : 0x38bdf8,
          Math.PI * 0.5,
          yaw,
          0,
          5.2
        );
      }
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 2.1,
          y: origin.y + 1.14,
          z: origin.z + fwd.z * 2.1,
          yaw,
          pitch: 0.02,
          roll: 0.06,
          sweepDir: 1,
          startScale: 0.72,
          endScale: 1.32,
          duration: 0.42,
          spinRate: 1.6,
          vx: fwd.x * 13.5,
          vz: fwd.z * 13.5,
          variant: 'accent',
          opacity: 0.92,
        },
        uq
      );
      ukiyoeSlashPool.emitImpactStarburst(
        origin.clone().addScaledVector(fwd, 4.6).setY(origin.y + 1.14),
        1.15,
        uq
      );
    } else if (formIndex === 8) {
      // 8ª Forma: Takitsubo — plunging vertical overhead Ukiyo-e waterfall cascade + basin shockwaves!
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 1.6,
          y: origin.y + 1.95,
          z: origin.z + fwd.z * 1.6,
          yaw,
          pitch: 0.24,
          roll: -1.48,
          sweepDir: 1,
          startScale: 1.18,
          endScale: 1.72,
          duration: 0.58,
          spinRate: 2.2,
          vx: fwd.x * 2.4,
          vy: -2.2,
          vz: fwd.z * 2.4,
          variant: 'primary',
        },
        uq
      );
      if (uq !== 'baixa') {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * 1.85,
            y: origin.y + 1.65,
            z: origin.z + fwd.z * 1.85,
            yaw: yaw + 0.16,
            pitch: 0.18,
            roll: -1.32,
            sweepDir: 1,
            startScale: 1.1,
            endScale: 1.65,
            duration: 0.54,
            spinRate: 2.6,
            vy: -2.4,
            opacity: 0.8,
            variant: 'accent',
          },
          uq
        );
      }
      for (let r = 0; r < 3; r++) {
        spawnRing(origin.x + fwd.x * 2.2, origin.y + 0.18 + r * 0.34, origin.z + fwd.z * 2.2, 0.7, 6.8 - r * 1.0, 0.62, r === 1 ? 0xe0f2fe : 0x0284c7, 0, 0, 1.8, 3.6);
      }
    } else if (formIndex === 9) {
      // 9ª Forma: Suiryū Shibuki — 4 rapid alternating zigzag Ukiyo-e splash arcs across shifting planes
      for (let c = 0; c < 4; c++) {
        const s: 1 | -1 = c % 2 === 0 ? 1 : -1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * (1.1 + c * 1.15) + right.x * s * 0.68,
            y: origin.y + 0.96 + (c % 2) * 0.28,
            z: origin.z + fwd.z * (1.1 + c * 1.15) + right.z * s * 0.68,
            yaw: yaw + s * 0.26,
            pitch: s * 0.16,
            roll: s * 0.56,
            sweepDir: s,
            startScale: 0.86,
            endScale: 1.32,
            duration: 0.46,
            spinRate: s * 3.1,
            vx: fwd.x * 4.5 + right.x * s * 1.8,
            vz: fwd.z * 4.5 + right.z * s * 1.8,
            variant: c % 2 === 1 ? 'accent' : 'primary',
            opacity: c % 2 === 1 ? 0.82 : 0.98,
          },
          uq
        );
      }
      spawnRing(origin.x + fwd.x * 2.2, origin.y + 0.18, origin.z + fwd.z * 2.2, 0.7, 5.4, 0.52, 0x7dd3fc, 0, 0, 0.6, 4.4);
    } else if (formIndex === 10) {
      // 10ª Forma ULTIMATE: Seisei Ruten — Sculptural 3D Ukiyo-e Water Dragon coiling forward!
      waterDragonSculpt.spawnDragon(origin, fwd, right, {
        length: 11.4,
        radiusAmp: 1.65,
        scale: 1.18,
        duration: 1.55,
        mode: 'coil_orbit',
        quality: uq,
      });
      for (let s = 0; s < 3; s++) {
        const dir: 1 | -1 = s % 2 === 0 ? 1 : -1;
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * (1.2 + s * 1.5),
            y: origin.y + 1.05 + s * 0.34,
            z: origin.z + fwd.z * (1.2 + s * 1.5),
            yaw: yaw + s * 1.1,
            pitch: dir * 0.22,
            roll: dir * 0.38,
            sweepDir: dir,
            startScale: 1.2 + s * 0.12,
            endScale: 1.85 + s * 0.18,
            duration: 0.78,
            spinRate: dir * 4.2,
            vx: fwd.x * 6.4,
            vz: fwd.z * 6.4,
            variant: s === 1 ? 'accent' : 'wheel',
            opacity: s === 1 ? 0.85 : 0.98,
          },
          uq
        );
        spawnRing(origin.x + fwd.x * (1.0 + s * 2.4), origin.y + 0.24 + s * 0.42, origin.z + fwd.z * (1.0 + s * 2.4), 0.9, 7.6 - s * 0.6, 0.92, s % 2 === 0 ? 0x0284c7 : 0xbae6fd, 0, 0, 2.2, 5.0);
      }
    }

    // Sleek velocity-stretched fluid current threads (zero icon water-drop cards)
    const isVortex = formIndex === 6 || formIndex === 10;
    const streakCount = Math.round((formIndex === 10 ? 22 : 11) * mult);
    for (let i = 0; i < streakCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = Math.random() * (formIndex === 10 ? 3.0 : 1.9);
      const spd = (formIndex === 10 ? 4.8 : 3.2) + Math.random() * 5.2;
      spawnDrop(
        origin.x + fwd.x * (Math.random() * 2.8) + Math.cos(a) * rad,
        origin.y + 0.45 + Math.random() * 1.5,
        origin.z + fwd.z * (Math.random() * 2.8) + Math.sin(a) * rad,
        Math.cos(a) * spd + fwd.x * 3.4,
        1.8 + Math.random() * 3.8,
        Math.sin(a) * spd + fwd.z * 3.4,
        (formIndex === 10 ? 0.74 : 0.56) + Math.random() * 0.34,
        0.36 + Math.random() * 0.28,
        isVortex ? 4.6 : 9.8,
        isVortex ? (i % 2 === 0 ? 5.6 : 4.2) : 0,
        origin.x + fwd.x * 1.5,
        origin.z + fwd.z * 1.5,
        3.55
      );
    }
  };

  // Continuous mid-skill Ukiyo-e animated water trail synchronized across all 10 Water Breathing forms (zero icon plumes)
  const emitWaterSkillTrail: WaterCombatVfxSystem['emitWaterSkillTrail'] = (
    formIndex,
    origin,
    fwd,
    right,
    progress,
    quality = 'alta'
  ) => {
    const low = quality === 'baixa';
    const uq: UkiyoeSlashQuality =
      quality === 'desativado' ? 'desativado' : low ? 'baixa' : 'alta';
    if (uq === 'desativado') return;
    const yaw = Math.atan2(fwd.x, fwd.z);
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    if (formIndex === 2) {
      // Mizu Guruma: continuous vertical spinning wheel ribbon tracking the somersault
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 0.65,
          y: origin.y + 1.25,
          z: origin.z + fwd.z * 0.65,
          yaw: yaw + Math.PI * 0.5,
          pitch: 0,
          roll: Math.PI * 0.5 + p * Math.PI * 2,
          sweepDir: 1,
          startScale: 0.88,
          endScale: 1.24,
          duration: 0.28,
          spinRate: 5.5,
          vx: fwd.x * 2.5,
          vz: fwd.z * 2.5,
          variant: 'accent',
          opacity: 0.78,
        },
        uq
      );
    } else if (formIndex === 3 || formIndex === 4 || formIndex === 9) {
      const side: 1 | -1 = Math.sin(p * Math.PI * (formIndex === 9 ? 6 : 4)) >= 0 ? 1 : -1;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + right.x * side * 0.55 + fwd.x * 0.6,
          y: origin.y + 0.98 + (side > 0 ? 0.16 : -0.06),
          z: origin.z + right.z * side * 0.55 + fwd.z * 0.6,
          yaw: yaw + side * 0.22,
          pitch: side * 0.12,
          roll: side * 0.44,
          sweepDir: side,
          startScale: 0.82,
          endScale: 1.22,
          duration: 0.3,
          spinRate: side * 2.4,
          vx: fwd.x * 3.0,
          vz: fwd.z * 3.0,
          variant: 'accent',
          opacity: 0.74,
        },
        uq
      );
    } else if (formIndex === 5) {
      const rCount = low ? 2 : 4;
      for (let i = 0; i < rCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const rad = Math.random() * 3.8;
        spawnDrop(
          origin.x + fwd.x * 1.5 + Math.cos(a) * rad,
          origin.y + 4.1 + Math.random() * 1.8,
          origin.z + fwd.z * 1.5 + Math.sin(a) * rad,
          0,
          -7.0 - Math.random() * 2.4,
          0,
          0.42 + Math.random() * 0.2,
          0.52,
          3.8,
          0,
          origin.x,
          origin.z,
          5.8
        );
      }
    } else if (formIndex === 6) {
      // Nejire Uzu: ascending whirlpool rings & Ukiyo-e vortex slice
      spawnRing(origin.x, origin.y + 0.32 + p * 1.25, origin.z, 0.75, 4.8, 0.36, 0x38bdf8, 0, 0, 2.2, 6.2);
      if (!low) {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x,
            y: origin.y + 0.82 + p * 0.85,
            z: origin.z,
            yaw: yaw + p * Math.PI * 5,
            pitch: 0.12,
            roll: 0.18,
            sweepDir: 1,
            startScale: 0.92,
            endScale: 1.42,
            duration: 0.3,
            spinRate: 4.4,
            vy: 0.8,
            variant: 'accent',
            opacity: 0.74,
          },
          uq
        );
      }
    } else if (formIndex === 7) {
      spawnRing(origin.x + fwd.x * (1.2 + p * 4.4), origin.y + 1.14, origin.z + fwd.z * (1.2 + p * 4.4), 0.24, 2.25, 0.28, 0xe0f2fe, Math.PI * 0.5, yaw, 0, 5.2);
    } else if (formIndex === 8) {
      if (p < 0.56) {
        ukiyoeSlashPool.emitCustomArc(
          {
            x: origin.x + fwd.x * 0.85,
            y: origin.y + 1.5,
            z: origin.z + fwd.z * 0.85,
            yaw,
            pitch: 0.2,
            roll: -1.44,
            sweepDir: 1,
            startScale: 0.92,
            endScale: 1.38,
            duration: 0.28,
            spinRate: 2.0,
            vy: -2.4,
            variant: 'accent',
            opacity: 0.76,
          },
          uq
        );
      } else {
        spawnRing(origin.x + fwd.x * 1.7, origin.y + 0.2, origin.z + fwd.z * 1.7, 0.75, 5.8, 0.38, 0x0284c7, 0, 0, 1.5, 4.0);
      }
    } else if (formIndex === 10) {
      // Seisei Ruten: surging coiled Ukiyo-e wave wake trailing the 3D Water Dragon
      const powerScale = 0.88 + p * 0.55;
      const dragonAngle = p * Math.PI * 7.5;
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 1.1,
          y: origin.y + 1.0 + p * 0.38,
          z: origin.z + fwd.z * 1.1,
          yaw: yaw + dragonAngle,
          pitch: Math.sin(dragonAngle) * 0.32,
          roll: Math.cos(dragonAngle) * 0.38,
          sweepDir: 1,
          startScale: 0.92 * powerScale,
          endScale: 1.48 * powerScale,
          duration: 0.36,
          spinRate: 4.5,
          vx: fwd.x * 4.5,
          vz: fwd.z * 4.5,
          variant: 'accent',
          opacity: 0.82,
        },
        uq
      );
    } else {
      ukiyoeSlashPool.emitCustomArc(
        {
          x: origin.x + fwd.x * 0.9,
          y: origin.y + 1.08,
          z: origin.z + fwd.z * 0.9,
          yaw,
          pitch: 0.04,
          roll: 0.08,
          sweepDir: -1,
          startScale: 0.86,
          endScale: 1.28,
          duration: 0.28,
          spinRate: -2.0,
          vx: fwd.x * 3.8,
          vz: fwd.z * 3.8,
          variant: 'accent',
          opacity: 0.72,
        },
        uq
      );
    }

    // Sleek velocity-stretched fluid current threads along motion
    const dCount = low ? 1 : formIndex === 10 ? 4 : 2;
    for (let i = 0; i < dCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 3.6;
      spawnDrop(
        origin.x + fwd.x * (0.5 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.9,
        origin.y + 0.45 + Math.random() * 1.1,
        origin.z + fwd.z * (0.5 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.9,
        Math.cos(a) * spd + fwd.x * 2.6,
        1.2 + Math.random() * 2.4,
        Math.sin(a) * spd + fwd.z * 2.6,
        0.5 + Math.random() * 0.26,
        0.26 + Math.random() * 0.18,
        formIndex === 6 || formIndex === 10 ? 4.8 : 9.8,
        formIndex === 6 || formIndex === 10 ? 5.2 : 0,
        origin.x,
        origin.z,
        3.4
      );
    }
  };

  const triggerWaterDodgeRoll: WaterCombatVfxSystem['triggerWaterDodgeRoll'] = (
    origin,
    dirX,
    dirZ,
    quality = 'alta'
  ) => {
    const yaw = Math.atan2(dirX, dirZ);
    const ribbonYaw = yaw + Math.PI * 0.5;
    // Crisp, uncluttered aquatic dash burst so the translucent character stays super clear
    spawnRing(origin.x, origin.y + 0.14, origin.z, 0.45, 3.1, 0.34, 0x38bdf8, 0, 0, 0.38, 3.8);
    const plumeCount = quality === 'baixa' ? 2 : 3;
    for (let i = 0; i < plumeCount; i++) {
      const a = yaw + (i / plumeCount) * Math.PI * 2;
      spawnDodgePlume(
        origin.x + Math.cos(a) * 0.48,
        origin.y + 0.08,
        origin.z + Math.sin(a) * 0.48,
        a,
        0.16,
        0.48,
        1.22,
        0.34,
        Math.cos(a) * 1.4 - dirX * 1.4,
        1.0 + Math.random() * 0.8,
        Math.sin(a) * 1.4 - dirZ * 1.4,
        i % 2 === 0 ? 0xffffff : 0xe0f2fe
      );
    }
    spawnDodgeTrailRibbon(origin.x + dirX * 0.35, origin.y + 0.68, origin.z + dirZ * 0.35, ribbonYaw, 0.16, 0.82, 1.55, 0.72, 1.15, 0.34, 0.26, dirX * 2.0, dirZ * 2.0);
    const dropCount = quality === 'baixa' ? 4 : 7;
    for (let i = 0; i < dropCount; i++) {
      const a = Math.random() * Math.PI * 2;
      spawnDrop(
        origin.x + (Math.random() - 0.5) * 0.6,
        origin.y + 0.25 + Math.random() * 1.0,
        origin.z + (Math.random() - 0.5) * 0.6,
        Math.cos(a) * 3.0 - dirX * 2.4,
        1.4 + Math.random() * 2.6,
        Math.sin(a) * 3.0 - dirZ * 2.4,
        0.88 + Math.random() * 0.4,
        0.28 + Math.random() * 0.22,
        9.8,
        0,
        origin.x,
        origin.z,
        2.2
      );
    }
  };

  let dashPlumeSideFlip = 1;
  const emitWaterDodgeTrail: WaterCombatVfxSystem['emitWaterDodgeTrail'] = (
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
    const midX = prevPos ? (pos.x + prevPos.x) * 0.5 : pos.x - fx * 0.5;
    const midY = prevPos ? (pos.y + prevPos.y) * 0.5 : pos.y;
    const midZ = prevPos ? (pos.z + prevPos.z) * 0.5 : pos.z - fz * 0.5;
    const lenScale = Math.max(0.78, Math.min(1.55, (segLen > 0.2 ? segLen : 1.4) / 1.4));

    // Single sleek Ukiyo-e outlined cyan wave ribbon behind the translucent dashing slayer
    spawnDodgeTrailRibbon(midX, midY + 0.68, midZ, ribbonYaw, 0.18, lenScale * 0.82, lenScale * 1.18, 0.68, 1.05, 0.32, 0.22, -fx * 0.7, -fz * 0.7, 0xffffff);

    // One alternating flank wave plume on high quality
    if (!low) {
      dashPlumeSideFlip = -dashPlumeSideFlip;
      const lat = dashPlumeSideFlip * 0.34;
      spawnDodgePlume(
        pos.x + rightX * lat - fx * 0.2,
        pos.y + 0.08 + Math.random() * 0.22,
        pos.z + rightZ * lat - fz * 0.2,
        ribbonYaw + (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.18,
        0.46,
        1.08,
        0.28,
        -fx * 1.0 + rightX * dashPlumeSideFlip * 0.5,
        0.95 + Math.random() * 0.6,
        -fz * 1.0 + rightZ * dashPlumeSideFlip * 0.5,
        0xe0f2fe
      );
    }

    const dCount = low ? 1 : 3;
    for (let i = 0; i < dCount; i++) {
      const side = (Math.random() - 0.5) * 0.9;
      spawnDrop(
        midX + rightX * side,
        midY + 0.25 + Math.random() * 0.95,
        midZ + rightZ * side,
        -fx * (1.6 + Math.random() * 2.0) + rightX * side * 1.1,
        1.0 + Math.random() * 2.0,
        -fz * (1.6 + Math.random() * 2.0) + rightZ * side * 1.1,
        0.8 + Math.random() * 0.38,
        0.24 + Math.random() * 0.2,
        9.6,
        0,
        midX,
        midZ,
        2.2
      );
    }
  };

  const update = (dt: number) => {
    const safeDt = Math.min(dt, 0.05);

    for (let i = 0; i < MAX_CRESCENTS; i++) {
      const s = crescents[i];
      if (!s.active) continue;
      s.age += safeDt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      const ease = 1 - Math.pow(1 - t, 2.6);
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.endScale, ease));
      s.mesh.rotation.y += s.spinRate * safeDt;
      s.mesh.position.x += s.vx * safeDt;
      s.mesh.position.y += s.vy * safeDt;
      s.mesh.position.z += s.vz * safeDt;
      s.mat.opacity = t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.16) / 0.84);
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += safeDt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 2.1)));
      r.mesh.position.y += r.riseSpeed * safeDt;
      r.mesh.rotation.y += r.spinRate * safeDt;
      r.mat.opacity = t < 0.1 ? (t / 0.1) * 0.92 : Math.max(0, (1 - (t - 0.1) / 0.9) * 0.92);
    }

    for (let i = 0; i < MAX_DODGE_PLUMES; i++) {
      const p = dodgePlumes[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.vx *= 1 - 2.2 * safeDt;
      p.vz *= 1 - 2.2 * safeDt;
      p.mesh.rotation.z += p.spinZ * safeDt;
      // Animated liquid wave curl & swell
      const wavePulse = 1 + Math.sin(p.age * 16.0 + p.wavePhase) * 0.12;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, easeOut);
      p.mesh.scale.set(sc * wavePulse, sc * (1.06 + t * 0.24), sc);
      p.mat.opacity = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
    }

    for (let i = 0; i < MAX_DODGE_TRAILS; i++) {
      const tr = dodgeTrails[i];
      if (!tr.active) continue;
      tr.age += safeDt;
      if (tr.age >= tr.maxAge) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      const t = tr.age / tr.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      tr.mesh.position.x += tr.vx * safeDt;
      tr.mesh.position.y += tr.vy * safeDt;
      tr.mesh.position.z += tr.vz * safeDt;
      tr.vx *= 1 - 1.8 * safeDt;
      tr.vz *= 1 - 1.8 * safeDt;
      // Animated undulating wave ribbon ripple
      const ripple = 1 + Math.sin(tr.age * 18.0 + tr.wavePhase) * 0.11;
      const sx = THREE.MathUtils.lerp(tr.startScaleX, tr.endScaleX, easeOut);
      const sy = THREE.MathUtils.lerp(tr.startScaleY, tr.endScaleY, easeOut) * ripple * (1 - t * 0.22);
      tr.mesh.scale.set(sx, Math.max(0.06, sy), 1);
      tr.mat.opacity = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.88);
    }

    let dropsDirty = false;
    for (let i = 0; i < MAX_DROPS; i++) {
      const d = drops[i];
      if (!d.active) continue;
      dropsDirty = true;
      d.age += safeDt;
      if (d.age >= d.maxAge) {
        d.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        dropMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = d.age / d.maxAge;
      d.vy -= d.gravity * safeDt;
      if (d.swirlRate !== 0) {
        const rx = d.x - d.pivotX;
        const rz = d.z - d.pivotZ;
        const ang = d.swirlRate * safeDt;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        d.x = d.pivotX + rx * cosA - rz * sinA + d.vx * safeDt * 0.35;
        d.z = d.pivotZ + rx * sinA + rz * cosA + d.vz * safeDt * 0.35;
      } else {
        d.x += d.vx * safeDt;
        d.z += d.vz * safeDt;
      }
      d.y += d.vy * safeDt;

      // Velocity-aligned stretched water droplet / rain streak!
      const speed = Math.hypot(d.vx, d.vy, d.vz);
      const sc = d.scale * (1 - t * 0.72);
      _dummy.position.set(d.x, d.y, d.z);
      if (speed > 0.15) {
        _velDir.set(d.vx / speed, d.vy / speed, d.vz / speed);
        _dummy.quaternion.setFromUnitVectors(_up, _velDir);
        const stretch = Math.min(d.stretchMult, 1.0 + speed * 0.18);
        _dummy.scale.set(sc * 0.76, sc * stretch, sc * 0.76);
      } else {
        _dummy.quaternion.identity();
        _dummy.scale.set(sc, sc, sc);
      }
      _dummy.updateMatrix();
      dropMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dropsDirty) {
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    let outlinedWaterDirty = false;
    for (let i = 0; i < MAX_OUTLINED_WATER; i++) {
      const ow = outlinedWaterDrops[i];
      if (!ow.active) continue;
      outlinedWaterDirty = true;
      ow.age += safeDt;
      if (ow.age >= ow.maxAge) {
        ow.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        outlinedWaterMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const life = 1 - ow.age / ow.maxAge;
      const pop = ow.age < 0.05 ? ow.age / 0.05 : Math.pow(life, 0.72);
      ow.vy -= ow.gravity * safeDt;
      ow.vx *= 1 - 2.3 * safeDt;
      ow.vz *= 1 - 2.3 * safeDt;
      ow.x += ow.vx * safeDt;
      ow.y += ow.vy * safeDt;
      ow.z += ow.vz * safeDt;
      ow.spin += ow.spinRate * safeDt;

      const sc = Math.max(0.01, ow.scale * pop);
      _dummy.position.set(ow.x, ow.y, ow.z);
      _dummy.rotation.set(ow.spin * 0.45, ow.spin, ow.spin * 0.65);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      outlinedWaterMesh.setMatrixAt(i, _dummy.matrix);
      _col.setHex(ow.tintHex);
      outlinedWaterMesh.setColorAt(i, _col);
    }
    if (outlinedWaterDirty) {
      outlinedWaterMesh.instanceMatrix.needsUpdate = true;
      if (outlinedWaterMesh.instanceColor) outlinedWaterMesh.instanceColor.needsUpdate = true;
    }
    ukiyoeSlashPool.update(safeDt);
    waterDragonSculpt.update(safeDt);
  };

  const dispose = () => {
    scene.remove(root);
    ukiyoeSlashPool.dispose();
    waterDragonSculpt.dispose();
    crescentTex.dispose();
    crescentGeo.dispose();
    crescents.forEach((s) => s.mat.dispose());
    ringGeo.dispose();
    rings.forEach((r) => r.mat.dispose());
    dropGeo.dispose();
    dropMat.dispose();
    outlinedWaterGeo.dispose();
    outlinedWaterMat.dispose();
    outlinedWaterTex.dispose();
    dodgePlumeTex.dispose();
    dodgeRibbonTex.dispose();
    dodgePlumeGeo.dispose();
    dodgeTrailGeo.dispose();
    dodgePlumes.forEach((p) => p.mat.dispose());
    dodgeTrails.forEach((t) => t.mat.dispose());
  };

  return {
    emitBasicWaterSlash,
    spawnWaterImpactBurst,
    triggerWaterFormVfx,
    emitWaterSkillTrail,
    triggerWaterDodgeRoll,
    emitWaterDodgeTrail,
    update,
    dispose,
  };
}
