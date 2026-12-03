import * as THREE from 'three';
import { createGroundTexture, createNaturalRockTexture } from './textures';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  createRuinCarvedReliefTexture,
  createRuinChestWoodFiligreeTexture,
  createRuinEntranceTimerSignSystem,
  createRuinFlagstoneMosaicTexture,
  EMMEI_RUIN_CENTER,
  EMMEI_RUIN_CHAMBER_CENTER,
  EMMEI_RUIN_CHEST_SPOTS,
  EMMEI_RUIN_ENTRANCE,
  RuinLiveGateTelemetry,
} from './raikoRuinSystem';
import type {
  RaikoRuinCavernBuildResult,
  RuinChestRig,
  RuinCircleCollider,
  RuinObbCollider,
} from './raikoRuin3d';

const CZ = EMMEI_RUIN_CENTER.z; // 0
const ENTRANCE_X = EMMEI_RUIN_ENTRANCE.x; // -2240 (faces East +X toward Mansão das Chamas)
const CHAMBER_X = EMMEI_RUIN_CHAMBER_CENTER.x; // -2320
const CHAMBER_HALF_W = 24.5; // Z half-width (-24.5 .. +24.5)
const CHAMBER_MIN_X = -2356; // West back wall
const CHAMBER_MAX_X = -2280; // East shoulder wall meeting tunnel
const TUNNEL_HALF_W = 6.8;

/**
 * True if (x, z) lies inside the walkable subterranean cavern or entrance tunnel of Ruína Emmei.
 */
export function isInsideEmmeiRuinCavern(x: number, z: number): boolean {
  const dz = Math.abs(z - CZ);
  // Entrance tunnel (-2280 .. -2238.5)
  if (x <= ENTRANCE_X + 1.5 && x >= CHAMBER_MAX_X - 0.5) {
    return dz <= TUNNEL_HALF_W + 0.5;
  }
  // Main subterranean hall (-2356.5 .. -2280)
  if (x <= CHAMBER_MAX_X + 0.2 && x >= CHAMBER_MIN_X - 0.5) {
    return dz <= CHAMBER_HALF_W + 0.5;
  }
  return false;
}

const EMMEI_EARTH_MIN_X = CHAMBER_MIN_X - 38; // -2394
const EMMEI_EARTH_MAX_X = ENTRANCE_X + 6; // -2234
const EMMEI_EARTH_MIN_Z = CZ - 64;
const EMMEI_EARTH_MAX_Z = CZ + 64;

/**
 * Broad footprint covering the entire earthen massif and east entrance approach of Ruína Emmei
 * so streamed trees and external Onis never spawn inside or clip into the ruin.
 */
export function isInsideEmmeiRuinFootprint(x: number, z: number): boolean {
  const dz = Math.abs(z - CZ);
  if (dz < 14.0 && x <= -2224 && x >= -2282) return true;
  if (dz < 64 && x <= EMMEI_EARTH_MAX_X && x >= EMMEI_EARTH_MIN_X) return true;
  return false;
}

function computeEmmeiEarthCoverRawY(wx: number, wz: number): number {
  const dz = Math.abs(wz - CZ);

  // 1. Main subterranean chamber earthen hill (completely buries walls, back, shoulders & ceiling)
  const ezMain = Math.max(0, dz - 28.8);
  const exMain = wx < -2363 ? -2363 - wx : wx > -2276 ? wx - -2276 : 0;
  const dMain = Math.hypot(exMain, ezMain);
  const tMain = Math.max(0, 1 - dMain / 35.5);
  const sMain = tMain * tMain * (3 - 2 * tMain);
  const normR = Math.min(1, Math.hypot((wx - CHAMBER_X) / 44, dz / 30));
  const domeLift = (1 - normR * normR) * 4.5;
  const ridgeNoise =
    Math.sin(wx * 0.068 + wz * 0.085) * 1.05 +
    Math.cos(wx * 0.135 - wz * 0.175) * 0.52 +
    Math.sin(wx * 0.055 - wz * 0.042) * 0.75;
  const mainHillY = (17.2 + domeLift) * sMain + ridgeNoise * sMain;

  // 2. Tunnel earthen ridge connecting main hill eastward over tunnel roof & side walls
  const ezTun = Math.max(0, dz - 11.4);
  const exTun = wx < -2283 ? -2283 - wx : wx > -2241.6 ? (wx - -2241.6) * 2.3 : 0;
  const dTun = Math.hypot(exTun, ezTun);
  const tTun = Math.max(0, 1 - dTun / 17.5);
  const sTun = tTun * tTun * (3 - 2 * tTun);
  const tunnelLenT = THREE.MathUtils.clamp((wx - -2282) / (-2241.6 - -2282), 0, 1);
  const tunnelRoofHeight = THREE.MathUtils.lerp(15.2, 11.4, tunnelLenT);
  const tunnelCrown = Math.max(0, 1 - (dz / 12.5) * (dz / 12.5)) * 1.15;
  const tunnelHillY = (tunnelRoofHeight + tunnelCrown) * sTun + ridgeNoise * 0.65 * sTun;

  // 3. East entrance flanking earthen banks (slopes down cleanly left/right of the cave mouth)
  let flankBankY = 0;
  if (wx >= -2246 && dz >= 7.0) {
    const fz = Math.max(0, dz - 11.6);
    const fx = Math.max(0, wx - -2241.6) * 1.45;
    const dFlank = Math.hypot(fx, fz / 1.25);
    const tFlank = Math.max(0, 1 - dFlank / 10.5);
    const sFlank = tFlank * tFlank * (3 - 2 * tFlank);
    flankBankY = 10.0 * sFlank + ridgeNoise * 0.4 * sFlank;
  }

  let y = Math.max(0, mainHillY, tunnelHillY, flankBankY);

  // Lip the earthen brow right above the open East entrance arch gently onto the arch stones
  if (wx >= -2244.2 && wx <= -2240.4 && dz <= 8.8) {
    const browT = THREE.MathUtils.clamp((wx - -2244.2) / 3.8, 0, 1);
    const centerW = Math.max(0, 1 - (dz / 8.8) * (dz / 8.8));
    y = Math.max(0, y - browT * browT * centerW * 1.45);
  }

  // Smooth fade to ground before EMMEI_EARTH_MAX_X
  if (wx > -2239.5) {
    const frontFade = THREE.MathUtils.clamp((EMMEI_EARTH_MAX_X - wx) / 5.5, 0, 1);
    y *= frontFade * frontFade * (3 - 2 * frontFade);
  }

  const edgeFade = Math.min(
    THREE.MathUtils.clamp((wx - EMMEI_EARTH_MIN_X) / 5.5, 0, 1),
    THREE.MathUtils.clamp((EMMEI_EARTH_MAX_X - wx) / 4.5, 0, 1),
    THREE.MathUtils.clamp((wz - EMMEI_EARTH_MIN_Z) / 5.5, 0, 1),
    THREE.MathUtils.clamp((EMMEI_EARTH_MAX_Z - wz) / 5.5, 0, 1)
  );
  if (edgeFade < 1) {
    y *= edgeFade * edgeFade * (3 - 2 * edgeFade);
  }

  return Math.max(0, y);
}

/**
 * Analytic heightfield elevation for Ruína Emmei & its surrounding earthen hillside.
 * Smoothly carves the sunken cave floor (-1.15m) and ramps onto the western chest dais (-0.55m).
 * Outside the hollow cavern, matches the visible exterior earthen mound 1:1.
 */
export function getEmmeiRuinElevation(x: number, z: number): number {
  const dz = Math.abs(z - CZ);

  // 1. Walkable East Approach & Tunnel Corridor (-2280 .. -2224)
  // Widened to TUNNEL_HALF_W + 2.2 (9.0m, inside the 11.2m solid outer wall) so 2.0m terrainMesh grid triangles never poke inside the tunnel walls
  if (x >= CHAMBER_MAX_X - 0.5 && x <= -2224 && dz <= TUNNEL_HALF_W + 2.2) {
    if (x >= -2236) {
      return 0;
    }
    const t = Math.min(1, Math.max(0, (-2236 - x) / 44));
    return -1.15 * t;
  }

  // 2. Main Cavern Floor (-2357 .. -2280)
  // Widened to CHAMBER_HALF_W + 2.2 (26.7m, inside the 30.1m solid outer wall) so 2.0m terrainMesh grid triangles remain flat inside all cavern walls
  if (x >= CHAMBER_MIN_X - 2.4 && x < CHAMBER_MAX_X + 2.2 && dz <= CHAMBER_HALF_W + 2.2) {
    // Western chest shrine dais (-0.55m) with smooth front stair ramp (-2340.6 .. -2343.6)
    if (dz <= 11.4 && x <= -2343.6 && x >= -2354.5) {
      return -0.55;
    }
    if (dz <= 6.6 && x <= -2340.6 && x > -2343.6) {
      const rampT = THREE.MathUtils.clamp((-2340.6 - x) / 3.0, 0, 1);
      const smoothT = rampT * rampT * (3 - 2 * rampT);
      return THREE.MathUtils.lerp(-1.15, -0.55, smoothT);
    }
    return -1.15;
  }

  // 3. Outer Earthen Mound covering the cavern walls & roof (1:1 with visual mound)
  if (
    x < EMMEI_EARTH_MIN_X ||
    x > EMMEI_EARTH_MAX_X ||
    z < EMMEI_EARTH_MIN_Z ||
    z > EMMEI_EARTH_MAX_Z
  ) {
    return 0;
  }
  return computeEmmeiEarthCoverRawY(x, z);
}

function makeObb(
  cx: number,
  cz: number,
  hw: number,
  hd: number,
  rotY = 0
): RuinObbCollider {
  return {
    cx,
    cz,
    hw,
    hd,
    cosY: Math.cos(rotY),
    sinY: Math.sin(rotY),
  };
}

export function buildEmmeiRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material
): RaikoRuinCavernBuildResult {
  const group = new THREE.Group();
  const rockTex = createNaturalRockTexture(maxAniso);
  const carvedReliefTex = createRuinCarvedReliefTexture(
    {
      baseDarkHex: '#241618',
      baseMidHex: '#422B2E',
      baseLightHex: '#5E3D3F',
      veinPrimaryHex: '#EF4444',
      veinSecondaryHex: '#F97316',
      mossHex: '#4A2B18',
      glyphKanji: '炎',
    },
    maxAniso
  );
  const flagstoneMosaicTex = createRuinFlagstoneMosaicTexture(
    {
      baseDarkHex: '#1B1113',
      baseMidHex: '#332225',
      baseLightHex: '#483134',
      veinPrimaryHex: '#F87171',
      veinSecondaryHex: '#FACC15',
      mossHex: '#3E2216',
      glyphKanji: '焔',
    },
    maxAniso
  );
  const chestWoodTex = createRuinChestWoodFiligreeTexture(maxAniso);

  const basaltMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: 0x2c2427,
  });
  const darkObsidianMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: 0x191418,
  });
  const cavernRoofMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: 0x120e12,
    side: THREE.DoubleSide,
  });
  const ashRockMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: 0x3b312d,
  });
  const carvedStoneMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: 0xd8b8b8,
  });
  const flagstoneMat = new THREE.MeshLambertMaterial({
    map: flagstoneMosaicTex,
    color: 0xc2a3a3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sealStoneMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const ancientWoodMat = new THREE.MeshLambertMaterial({
    map: chestWoodTex,
    color: 0x7d493f,
  });
  const crimsonBannerMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: 0xb91c1c,
    side: THREE.DoubleSide,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.18,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.74,
    roughness: 0.26,
  });
  const chestWoodMat = new THREE.MeshStandardMaterial({
    map: chestWoodTex,
    color: 0xb87564,
    metalness: 0.16,
    roughness: 0.64,
  });

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [
    basaltMat,
    darkObsidianMat,
    cavernRoofMat,
    ashRockMat,
    carvedStoneMat,
    flagstoneMat,
    sealStoneMat,
    ancientWoodMat,
    crimsonBannerMat,
    crystalMat,
    goldTrimMat,
    chestWoodMat,
  ];
  const disposableTexs: THREE.Texture[] = [
    rockTex,
    carvedReliefTex,
    flagstoneMosaicTex,
    chestWoodTex,
  ];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  const staticArchitecture = new THREE.Group();
  const obbColliders: RuinObbCollider[] = [];
  const circleColliders: RuinCircleCollider[] = [];

  // -------------------------------------------------------------------------
  // 1. EAST-FACING CAVE MOUTH, STONE ARCHES & ANCIENT WARNING GATE
  // -------------------------------------------------------------------------
  const mouthCragGeo = trackGeo(new THREE.CylinderGeometry(3.2, 5.2, 11.4, 7));
  const rockSpurGeo = trackGeo(new THREE.DodecahedronGeometry(3.2, 1));
  [-11.2, 11.2].forEach((oz, idx) => {
    const sign = idx === 0 ? -1 : 1;
    const cliff = new THREE.Mesh(mouthCragGeo, idx === 0 ? basaltMat : ashRockMat);
    cliff.position.set(ENTRANCE_X - 1.5, 4.5, CZ + oz);
    cliff.rotation.y = idx * 0.85;
    cliff.scale.set(1.12, 1.0, 0.88);
    staticArchitecture.add(cliff);
    // Inner Z edge sits cleanly at ±6.8 (1:1 with visual rock & tunnel clearance)
    obbColliders.push(makeObb(ENTRANCE_X - 1.5, CZ + oz, 4.6, 4.4));

    const shoulderSpur = new THREE.Mesh(rockSpurGeo, idx === 0 ? ashRockMat : basaltMat);
    shoulderSpur.position.set(ENTRANCE_X - 7.0, 3.6, CZ + oz + sign * 3.6);
    shoulderSpur.scale.set(1.25, 1.45, 1.2);
    shoulderSpur.rotation.set(sign * 0.25, idx * 1.1, 0.3);
    staticArchitecture.add(shoulderSpur);
    obbColliders.push(makeObb(ENTRANCE_X - 7.0, CZ + oz + sign * 3.6, 4.1, 3.9));
  });

  // Natural vaulted stone arch slabs crowning ONLY the open East cave mouth
  const archBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(4.0, 1));
  [
    [ENTRANCE_X - 2.3, 9.2, CZ - 6.2, 1.28, 0.78, 1.12, 0.2],
    [ENTRANCE_X - 3.0, 10.1, CZ, 1.32, 0.68, 1.52, -0.15],
    [ENTRANCE_X - 2.3, 9.2, CZ + 6.2, 1.28, 0.78, 1.12, -0.25],
  ].forEach(([bx, by, bz, sx, sy, sz, rot], idx) => {
    const crag = new THREE.Mesh(archBoulderGeo, idx % 2 === 0 ? basaltMat : darkObsidianMat);
    crag.position.set(bx, by, bz);
    crag.scale.set(sx, sy, sz);
    crag.rotation.set(idx * 0.2, rot, idx * 0.25);
    staticArchitecture.add(crag);
  });

  // Hanging stone fangs over the cave mouth lintel
  const mouthFangGeo = trackGeo(new THREE.ConeGeometry(0.65, 2.1, 6));
  [-5.1, -2.6, 0.4, 3.1, 5.2].forEach((fz, fi) => {
    const fang = new THREE.Mesh(mouthFangGeo, darkObsidianMat);
    fang.position.set(ENTRANCE_X - 1.6, 7.65 - (fi % 2) * 0.25, CZ + fz);
    fang.rotation.x = Math.PI;
    fang.rotation.z = (fi - 2) * 0.04;
    staticArchitecture.add(fang);
  });

  // Weathered Ancient Warning Pillars & Beam right outside the East entrance
  const gatePostGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 5.2, 8));
  [-5.4, 5.4].forEach((oz) => {
    const post = new THREE.Mesh(gatePostGeo, carvedStoneMat);
    post.position.set(ENTRANCE_X + 4.8, 2.4, CZ + oz);
    staticArchitecture.add(post);
    circleColliders.push({ x: ENTRANCE_X + 4.8, z: CZ + oz, r: 0.52 });
  });
  const warnBeamGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.44, 12.6));
  const warnBeam = new THREE.Mesh(warnBeamGeo, ancientWoodMat);
  warnBeam.position.set(ENTRANCE_X + 4.8, 4.75, CZ);
  warnBeam.rotation.x = 0.032;
  staticArchitecture.add(warnBeam);

  // -------------------------------------------------------------------------
  // 2. ORGANIC TUNNEL PASSAGE (-2240 .. -2280) WITH ROCK RIBS & ARCHES
  // -------------------------------------------------------------------------
  const tunnelCoreWallGeo = trackGeo(new THREE.BoxGeometry(40.5, 10.2, 4.4));
  [-TUNNEL_HALF_W - 2.3, TUNNEL_HALF_W + 2.3].forEach((oz) => {
    const wall = new THREE.Mesh(tunnelCoreWallGeo, darkObsidianMat);
    wall.position.set(-2261.75, 3.6, CZ + oz);
    staticArchitecture.add(wall);
    // Exact 1:1 with tunnel wall box (-2282.0 .. -2241.5, inner Z edge ±6.8)
    obbColliders.push(makeObb(-2261.75, CZ + oz, 20.25, 2.3));
  });

  const tunnelCragGeo = trackGeo(new THREE.DodecahedronGeometry(2.0, 1));
  for (let tx = -2243; tx >= -2279; tx -= 5.2) {
    [-1, 1].forEach((side, si) => {
      const jitter = Math.sin(tx * 0.41 + side) * 0.3;
      const crag = new THREE.Mesh(
        tunnelCragGeo,
        (Math.abs(Math.round(tx)) + si) % 2 === 0 ? basaltMat : darkObsidianMat
      );
      // Recessed flush with tunnel wall face (±6.8) so player never clips through decorative rock
      crag.position.set(tx, 2.5, CZ + side * (TUNNEL_HALF_W + 1.55 + jitter * 0.25));
      crag.scale.set(1.3, 2.25, 0.78);
      crag.rotation.set(side * 0.14, tx * 0.3, 0.2);
      staticArchitecture.add(crag);
    });
  }

  // Vaulted multi-rib rock roof over tunnel (height >= 8.6m for comfortable camera)
  const tunnelVaultRibGeo = trackGeo(
    new THREE.CylinderGeometry(8.9, 9.6, 5.4, 10, 1, true, 0, Math.PI)
  );
  tunnelVaultRibGeo.rotateZ(Math.PI / 2);
  for (let tx = -2242; tx >= -2280; tx -= 4.8) {
    const vault = new THREE.Mesh(tunnelVaultRibGeo, cavernRoofMat);
    vault.position.set(tx, 2.2, CZ);
    vault.scale.set(1.0, 0.88, 1.0);
    staticArchitecture.add(vault);
  }
  const tunnelCapGeo = trackGeo(new THREE.BoxGeometry(42.2, 2.2, 20.6));
  const tunnelCap = new THREE.Mesh(tunnelCapGeo, cavernRoofMat);
  tunnelCap.position.set(-2261.9, 9.5, CZ);
  staticArchitecture.add(tunnelCap);

  // Carved stone structural cave ribs & flagstones through tunnel
  const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 7.6, 6));
  const archLintGeo = trackGeo(new THREE.BoxGeometry(1.3, 1.1, 14.8));
  const flagstoneGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.12, 3.8));
  [-2246, -2257, -2268, -2279].forEach((ax, ai) => {
    [-6.15, 6.15].forEach((oz) => {
      const p = new THREE.Mesh(archPostGeo, carvedStoneMat);
      p.position.set(ax, 2.7, CZ + oz);
      staticArchitecture.add(p);
      circleColliders.push({ x: ax, z: CZ + oz, r: 0.65 });
    });
    const top = new THREE.Mesh(archLintGeo, carvedStoneMat);
    top.position.set(ax, 7.15, CZ);
    top.rotation.x = (ai % 2 === 0 ? 1 : -1) * 0.025;
    staticArchitecture.add(top);
  });

  for (let fx = -2240; fx >= -2280; fx -= 3.4) {
    const flY = getEmmeiRuinElevation(fx, CZ);
    const slab = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    slab.position.set(fx, flY + 0.03, CZ + Math.sin(fx * 0.5) * 0.65);
    slab.rotation.y = Math.cos(fx * 0.3) * 0.08;
    staticArchitecture.add(slab);
  }

  // -------------------------------------------------------------------------
  // 3. GRAND SUBTERRANEAN CAVERN HALL (-2280 .. -2356) — OBSIDIAN & EMBER VAULT
  // -------------------------------------------------------------------------
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(82, 12.0, 5.6));
  [-CHAMBER_HALF_W - 2.6, CHAMBER_HALF_W + 2.6].forEach((oz) => {
    const w = new THREE.Mesh(sideWallGeo, darkObsidianMat);
    w.position.set(CHAMBER_X + 1, 4.3, CZ + oz);
    staticArchitecture.add(w);
    // Exact 1:1 with visual side wall box (X: -2360..-2278, inner Z edge ±24.3)
    obbColliders.push(makeObb(CHAMBER_X + 1, CZ + oz, 41.0, 2.8));
  });

  const westBackWallGeo = trackGeo(new THREE.BoxGeometry(6.2, 12.8, 56));
  const westWall = new THREE.Mesh(westBackWallGeo, darkObsidianMat);
  westWall.position.set(CHAMBER_MIN_X - 2.8, 4.6, CZ);
  staticArchitecture.add(westWall);
  // Exact 1:1 with visual west back wall (inner X face -2355.7, Z: -28..+28)
  obbColliders.push(makeObb(CHAMBER_MIN_X - 2.8, CZ, 3.1, 28.0));

  const shoulderGeo = trackGeo(new THREE.BoxGeometry(5.4, 11.6, 19.5));
  [-16.8, 16.8].forEach((oz) => {
    const sWall = new THREE.Mesh(shoulderGeo, darkObsidianMat);
    sWall.position.set(CHAMBER_MAX_X - 1.6, 4.2, CZ + oz);
    staticArchitecture.add(sWall);
    // Exact 1:1 with east shoulder walls (overlaps tunnel & side walls, leaves ±6.85 mouth clear)
    obbColliders.push(makeObb(CHAMBER_MAX_X - 1.6, CZ + oz, 2.7, 9.95));
  });

  // Layered rocky cavern wall buttresses along North, South, West & Corner alcoves
  const wallButtressGeo = trackGeo(new THREE.CylinderGeometry(2.2, 3.05, 11.2, 7));
  for (let wx = CHAMBER_MIN_X + 5; wx <= CHAMBER_MAX_X - 5; wx += 8.4) {
    [-1, 1].forEach((side, si) => {
      const inset = 0.8 + Math.abs(Math.sin(wx * 0.27 + si)) * 1.05;
      const wz = CZ + side * (CHAMBER_HALF_W - inset + 1.35);
      const buttress = new THREE.Mesh(
        wallButtressGeo,
        (Math.round(wx) + si) % 2 === 0 ? basaltMat : darkObsidianMat
      );
      buttress.position.set(wx, 4.2, wz);
      buttress.rotation.y = wx * 0.21 + si * 0.9;
      buttress.scale.set(1.22, 1.0, 1.0);
      staticArchitecture.add(buttress);
      circleColliders.push({ x: wx, z: wz, r: 2.85 });
    });
  }

  // West cliff wall rock formations behind the treasure dais
  [-18, -11, -4, 4, 11, 18].forEach((nz, ni) => {
    const col = new THREE.Mesh(wallButtressGeo, ni % 2 === 0 ? basaltMat : darkObsidianMat);
    col.position.set(CHAMBER_MIN_X - 0.5, 4.6, CZ + nz);
    col.rotation.y = ni * 0.7;
    col.scale.set(0.95, 1.06, 1.12);
    staticArchitecture.add(col);
    circleColliders.push({ x: CHAMBER_MIN_X - 0.5, z: CZ + nz, r: 2.65 });
  });

  // Sculpted angled corner cavern rock grottos
  const cornerMassGeo = trackGeo(new THREE.DodecahedronGeometry(6.6, 1));
  [
    [CHAMBER_MIN_X + 3.2, CZ - 22.8, 0.78],
    [CHAMBER_MIN_X + 3.2, CZ + 22.8, -0.78],
    [CHAMBER_MAX_X - 3.2, CZ - 22.8, -0.78],
    [CHAMBER_MAX_X - 3.2, CZ + 22.8, 0.78],
  ].forEach(([rx, rz, rot], ci) => {
    const corner = new THREE.Mesh(cornerMassGeo, ci % 2 === 0 ? basaltMat : ashRockMat);
    corner.position.set(rx, 4.0, rz);
    corner.scale.set(1.04, 1.45, 1.04);
    corner.rotation.set(0.15, rot, 0.1);
    staticArchitecture.add(corner);
    circleColliders.push({ x: rx, z: rz, r: 5.75 });
  });

  // Vaulted subterranean cavern dome + ceiling canopy
  const mainCeilingGeo = trackGeo(new THREE.BoxGeometry(84, 2.8, 56));
  const mainCeiling = new THREE.Mesh(mainCeilingGeo, cavernRoofMat);
  mainCeiling.position.set(CHAMBER_X + 1, 10.6, CZ);
  staticArchitecture.add(mainCeiling);

  const ceilingVaultArchGeo = trackGeo(
    new THREE.CylinderGeometry(24.8, 26.2, 9.5, 12, 1, true, 0, Math.PI)
  );
  ceilingVaultArchGeo.rotateZ(Math.PI / 2);
  for (let cx = -2284; cx >= -2350; cx -= 11) {
    const rib = new THREE.Mesh(ceilingVaultArchGeo, cavernRoofMat);
    rib.position.set(cx, 2.4, CZ);
    rib.scale.set(1.0, 0.34, 1.0);
    staticArchitecture.add(rib);
  }

  // Hanging ceiling stalactites (above y = 7.4m for clear combat & camera)
  const stalactiteGeo = trackGeo(new THREE.ConeGeometry(0.85, 2.8, 6));
  for (let i = 0; i < 24; i++) {
    const sx = CHAMBER_X + Math.cos(i * 1.71) * 32.0;
    const sz = CZ + Math.sin(i * 2.13) * 19.2;
    const st = new THREE.Mesh(stalactiteGeo, i % 3 === 0 ? basaltMat : darkObsidianMat);
    st.position.set(sx, 8.2 + (i % 3) * 0.28, sz);
    st.rotation.x = Math.PI;
    st.scale.setScalar(0.78 + (i % 4) * 0.22);
    staticArchitecture.add(st);
  }

  // Carved Emmei Oni Cavern Pillars (4 symmetrical pairs)
  const pillarPlinthGeo = trackGeo(new THREE.CylinderGeometry(1.42, 1.62, 0.65, 8));
  const pillarBodyGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 9.8, 8));
  const pillarCapGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.08, 1.15, 8));
  [-2292, -2308, -2324, -2338].forEach((px) => {
    [-11.8, 11.8].forEach((oz) => {
      const pz = CZ + oz;
      const plinth = new THREE.Mesh(pillarPlinthGeo, darkObsidianMat);
      plinth.position.set(px, -0.86, pz);
      staticArchitecture.add(plinth);
      const col = new THREE.Mesh(pillarBodyGeo, carvedStoneMat);
      col.position.set(px, 3.9, pz);
      staticArchitecture.add(col);
      const cap = new THREE.Mesh(pillarCapGeo, basaltMat);
      cap.position.set(px, 8.85, pz);
      staticArchitecture.add(cap);
      circleColliders.push({ x: px, z: pz, r: 1.38 });
    });
  });

  // Glowing Crimson Abyssal Cave Crystal Clusters
  const crystalSpireGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.65, 5));
  const crystalBaseGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  const crystalSpots: Array<[number, number, number]> = [
    [-2290, CZ - 20.6, 0.9],
    [-2290, CZ + 20.6, -0.9],
    [-2310, CZ - 21.2, 1.1],
    [-2310, CZ + 21.2, -1.1],
    [-2332, CZ - 20.8, 0.85],
    [-2332, CZ + 20.8, -0.85],
    [-2348, CZ - 13.8, 0.65],
    [-2348, CZ + 13.8, -0.65],
  ];
  crystalSpots.forEach(([cx, cz, tilt], ci) => {
    const fy = getEmmeiRuinElevation(cx, cz);
    const baseRock = new THREE.Mesh(crystalBaseGeo, darkObsidianMat);
    baseRock.position.set(cx, fy + 0.25, cz);
    staticArchitecture.add(baseRock);

    for (let k = 0; k < 3; k++) {
      const spire = new THREE.Mesh(crystalSpireGeo, crystalMat);
      const ang = (k / 3) * Math.PI * 2 + ci * 0.5;
      spire.position.set(cx + Math.cos(ang) * 0.28, fy + 0.95 + k * 0.14, cz + Math.sin(ang) * 0.28);
      spire.rotation.set(Math.sin(ang) * 0.24, ang, tilt * 0.22);
      spire.scale.setScalar(0.78 + k * 0.16);
      staticArchitecture.add(spire);
    }
    circleColliders.push({ x: cx, z: cz, r: 0.9 });
  });

  // Central Crimson Demon Seal Mosaic & Arena Flagstone Ring
  const arenaFloorY = -1.145;
  const innerSealGeo = trackGeo(new THREE.RingGeometry(4.6, 5.15, 36));
  innerSealGeo.rotateX(-Math.PI / 2);
  const innerSeal = new THREE.Mesh(innerSealGeo, sealStoneMat);
  innerSeal.position.set(CHAMBER_X, arenaFloorY + 0.025, CZ);
  staticArchitecture.add(innerSeal);

  const outerSealGeo = trackGeo(new THREE.RingGeometry(9.2, 9.7, 48));
  outerSealGeo.rotateX(-Math.PI / 2);
  const outerSeal = new THREE.Mesh(outerSealGeo, sealStoneMat);
  outerSeal.position.set(CHAMBER_X, arenaFloorY + 0.025, CZ);
  staticArchitecture.add(outerSeal);

  const radialSlabGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.09, 2.1));
  for (let ri = 0; ri < 8; ri++) {
    const a = (ri / 8) * Math.PI * 2;
    const rDist = 7.1;
    const slab = new THREE.Mesh(radialSlabGeo, flagstoneMat);
    slab.position.set(CHAMBER_X + Math.cos(a) * rDist, arenaFloorY, CZ + Math.sin(a) * rDist);
    slab.rotation.y = a;
    staticArchitecture.add(slab);
  }

  // Western Treasure Shrine Dais (-2343.6 .. -2354.0) + Stepped Stone Stairs + Plinths
  const daisBaseGeo = trackGeo(new THREE.BoxGeometry(10.6, 0.72, 22.4));
  const daisBase = new THREE.Mesh(daisBaseGeo, carvedStoneMat);
  daisBase.position.set(-2348.9, -0.89, CZ);
  staticArchitecture.add(daisBase);

  const stairSteps: Array<[number, number, number, number]> = [
    [1.35, 0.24, 12.2, -2341.4],
    [1.35, 0.42, 11.4, -2342.4],
    [1.35, 0.58, 10.8, -2343.4],
  ];
  stairSteps.forEach(([sd, sh, sw, sx]) => {
    const stMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sd, sh, sw)), basaltMat);
    stMesh.position.set(sx, -1.15 + sh * 0.5, CZ);
    staticArchitecture.add(stMesh);
  });

  const daisCurbGeo = trackGeo(new THREE.BoxGeometry(0.8, 0.75, 5.2));
  [-8.6, 8.6].forEach((oz) => {
    const curb = new THREE.Mesh(daisCurbGeo, basaltMat);
    curb.position.set(-2343.7, -0.78, CZ + oz);
    staticArchitecture.add(curb);
    obbColliders.push(makeObb(-2343.7, CZ + oz, 0.45, 2.6));
  });

  // Ceremonial torn Crimson Banners behind the western treasure dais
  const bannerGeo = trackGeo(new THREE.PlaneGeometry(2.3, 5.2));
  bannerGeo.rotateY(Math.PI / 2);
  [-7.2, 0, 7.2].forEach((oz) => {
    const b = new THREE.Mesh(bannerGeo, crimsonBannerMat);
    b.position.set(CHAMBER_MIN_X + 0.75, 3.25, CZ + oz);
    staticArchitecture.add(b);
  });

  // Carved stone plinths beneath each of the 3 Emmei chests
  const chestPlinthGeo = trackGeo(new THREE.BoxGeometry(1.65, 0.24, 2.35));
  EMMEI_RUIN_CHEST_SPOTS.forEach((spot) => {
    const plinth = new THREE.Mesh(chestPlinthGeo, basaltMat);
    plinth.position.set(spot.x, -0.45, spot.z);
    staticArchitecture.add(plinth);
  });

  // Batch static stone architecture by material for high FPS
  disposableGeos.push(...batchStaticGroupByMaterial(staticArchitecture));
  group.add(staticArchitecture);

  // -------------------------------------------------------------------------
  // 3B. EXTERIOR EARTHEN HILLSIDE COVERING (EXACT SAME WORLD GROUND EARTH)
  // -------------------------------------------------------------------------
  let earthCoverMat: THREE.Material;
  if (sharedGroundMaterial) {
    earthCoverMat = sharedGroundMaterial;
  } else {
    const fallbackGroundTex = createGroundTexture(maxAniso);
    disposableTexs.push(fallbackGroundTex);
    const fallbackMat = new THREE.MeshPhongMaterial({
      map: fallbackGroundTex,
      vertexColors: true,
      specular: new THREE.Color(0x282d1e),
      shininess: 14,
    });
    disposableMats.push(fallbackMat);
    earthCoverMat = fallbackMat;
  }

  const earthNX = 96;
  const earthNZ = 74;
  const earthMinX = EMMEI_EARTH_MIN_X;
  const earthMaxX = EMMEI_EARTH_MAX_X;
  const earthMinZ = EMMEI_EARTH_MIN_Z;
  const earthMaxZ = EMMEI_EARTH_MAX_Z;
  const cols = earthNX + 1;
  const rows = earthNZ + 1;
  const vCount = cols * rows;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);

  for (let iz = 0; iz <= earthNZ; iz++) {
    const wz = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, iz / earthNZ);
    for (let ix = 0; ix <= earthNX; ix++) {
      const wx = THREE.MathUtils.lerp(earthMinX, earthMaxX, ix / earthNX);
      const idx = iz * cols + ix;
      const rawY = computeEmmeiEarthCoverRawY(wx, wz);

      // Keep outermost edge tucked cleanly below flat world ground while proud on the rising hill to prevent z-fighting
      let wy: number;
      if (rawY <= 0.04) {
        wy = -0.55;
      } else {
        const riseBlend = THREE.MathUtils.clamp((rawY - 0.04) / 0.45, 0, 1);
        const hillLift = THREE.MathUtils.lerp(0.06, 0.34, THREE.MathUtils.clamp((rawY - 2.4) / 4.5, 0, 1));
        wy = THREE.MathUtils.lerp(-0.55, rawY + hillLift, riseBlend * riseBlend * (3 - 2 * riseBlend));
      }

      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;

      // Exact world ground UV tiling (identical to OpenWorld3D terrainMesh)
      uvs[idx * 2] = wx / 11.5;
      uvs[idx * 2 + 1] = -wz / 11.5;

      // Exact world ground biome vertex shading (identical to OpenWorld3D terrainMesh)
      const n1 = Math.sin(wx * 0.032 + wz * 0.026) * Math.cos(wx * 0.019 - wz * 0.035);
      const n2 = Math.sin(wx * 0.088 - wz * 0.074);
      let cr = 0.94 + n1 * 0.1 + n2 * 0.04;
      let cg = 0.98 + n1 * 0.07 - Math.max(0, -n2) * 0.06;
      let cb = 0.88 + n1 * 0.06;
      if (n1 < -0.22) {
        cr += 0.1;
        cg -= 0.04;
        cb -= 0.08;
      }
      colors[idx * 3] = Math.max(0.68, Math.min(1.12, cr));
      colors[idx * 3 + 1] = Math.max(0.72, Math.min(1.12, cg));
      colors[idx * 3 + 2] = Math.max(0.65, Math.min(1.06, cb));
    }
  }

  // Emit triangles everywhere EXCEPT the open East cave entrance mouth
  const indices: number[] = [];
  for (let iz = 0; iz < earthNZ; iz++) {
    const z0 = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, iz / earthNZ);
    const z1 = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, (iz + 1) / earthNZ);
    const czMid = (z0 + z1) * 0.5;
    for (let ix = 0; ix < earthNX; ix++) {
      const x0 = THREE.MathUtils.lerp(earthMinX, earthMaxX, ix / earthNX);
      const x1 = THREE.MathUtils.lerp(earthMinX, earthMaxX, (ix + 1) / earthNX);
      const cxMid = (x0 + x1) * 0.5;

      // Keep ONLY the East entrance corridor mouth open & unobstructed
      if (cxMid > ENTRANCE_X - 1.6 && Math.abs(czMid - CZ) < TUNNEL_HALF_W + 0.55) {
        continue;
      }

      const a = iz * cols + ix;
      const b = a + 1;
      const c = (iz + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const earthMoundGeo = trackGeo(new THREE.BufferGeometry());
  earthMoundGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  earthMoundGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  earthMoundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  earthMoundGeo.setIndex(indices);
  earthMoundGeo.computeVertexNormals();

  const earthMoundMesh = new THREE.Mesh(earthMoundGeo, earthCoverMat);
  earthMoundMesh.receiveShadow = true;
  group.add(earthMoundMesh);

  // -------------------------------------------------------------------------
  // 4. GLOWING CRIMSON & VOLCANIC BRAZIERS + CAVERN POINT LIGHTS
  // -------------------------------------------------------------------------
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.34, 0.56, 8));
  const brazierPedestalGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.4, 0.92, 8));
  const flameOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 1));
  const emberFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const crimsonFlameMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  disposableMats.push(emberFlameMat, crimsonFlameMat);

  const flameMeshes: THREE.Mesh[] = [];
  const brazierCoords: [number, number, boolean][] = [
    [ENTRANCE_X + 2.4, CZ - 4.6, false],
    [ENTRANCE_X + 2.4, CZ + 4.6, false],
    [-2261, CZ - 4.8, true],
    [-2261, CZ + 4.8, true],
    [-2292, CZ - 8.8, true],
    [-2292, CZ + 8.8, true],
    [-2320, CZ - 8.8, true],
    [-2320, CZ + 8.8, true],
    [-2342.5, CZ - 9.2, false],
    [-2342.5, CZ + 9.2, false],
  ];

  brazierCoords.forEach(([bx, bz, isCrimson], idx) => {
    const floorY = getEmmeiRuinElevation(bx, bz);
    const ped = new THREE.Mesh(brazierPedestalGeo, carvedStoneMat);
    ped.position.set(bx, floorY + 0.46, bz);
    group.add(ped);
    const bowl = new THREE.Mesh(brazierBowlGeo, darkObsidianMat);
    bowl.position.set(bx, floorY + 1.02, bz);
    group.add(bowl);

    const flame = new THREE.Mesh(flameOrbGeo, isCrimson ? crimsonFlameMat : emberFlameMat);
    flame.position.set(bx, floorY + 1.44, bz);
    flame.userData.phase = idx * 1.17;
    group.add(flame);
    flameMeshes.push(flame);
    circleColliders.push({ x: bx, z: bz, r: 0.62 });
  });

  const hallLight = new THREE.PointLight(0xdc2626, 0, 56, 1.3);
  hallLight.position.set(CHAMBER_X + 6, 5.4, CZ);
  const shrineLight = new THREE.PointLight(0xf59e0b, 0, 44, 1.3);
  shrineLight.position.set(-2344, 4.9, CZ);
  group.add(hallLight, shrineLight);
  const cavernLights = [hallLight, shrineLight];

  // -------------------------------------------------------------------------
  // 5. THREE INTERACTIVE 3D TREASURE CHESTS AT WESTERN END OF RUÍNA EMMEI
  // -------------------------------------------------------------------------
  const chestBodyGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.72, 0.96));
  const chestLidGeo = trackGeo(new THREE.BoxGeometry(1.62, 0.34, 1.0));
  const chestBandGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.76, 1.02));
  const chestLockGeo = trackGeo(new THREE.OctahedronGeometry(0.17, 0));
  const chestReadyRingGeo = trackGeo(new THREE.RingGeometry(0.95, 1.28, 24));
  chestReadyRingGeo.rotateX(-Math.PI / 2);

  const chests: RuinChestRig[] = EMMEI_RUIN_CHEST_SPOTS.map((spot) => {
    const chestY = -0.34;
    const cGroup = new THREE.Group();
    cGroup.position.set(spot.x, chestY, spot.z);
    // Face East (+X) toward the approaching player
    cGroup.rotation.y = Math.PI / 2;

    const body = new THREE.Mesh(chestBodyGeo, chestWoodMat);
    body.position.y = 0.36;
    cGroup.add(body);

    [-0.52, 0, 0.52].forEach((bx) => {
      const band = new THREE.Mesh(chestBandGeo, goldTrimMat);
      band.position.set(bx, 0.36, 0);
      cGroup.add(band);
    });

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.72, -0.48);
    const lid = new THREE.Mesh(chestLidGeo, chestWoodMat);
    lid.position.set(0, 0.16, 0.48);
    lidPivot.add(lid);
    [-0.52, 0.52].forEach((bx) => {
      const lidBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.38, 1.04)),
        goldTrimMat
      );
      lidBand.position.set(bx, 0.16, 0.48);
      lidPivot.add(lidBand);
    });
    cGroup.add(lidPivot);

    const sealGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const sealMesh = new THREE.Mesh(chestLockGeo, sealGlowMat);
    sealMesh.position.set(0, 0.68, 0.52);
    cGroup.add(sealMesh);

    const readyRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const readyRingMesh = new THREE.Mesh(chestReadyRingGeo, readyRingMat);
    readyRingMesh.position.set(0, 0.04, 0);
    cGroup.add(readyRingMesh);

    disposableMats.push(sealGlowMat, readyRingMat);
    group.add(cGroup);
    obbColliders.push(makeObb(spot.x, spot.z, 0.82, 1.16));

    return {
      id: spot.id,
      label: spot.label,
      x: spot.x,
      y: chestY,
      z: spot.z,
      group: cGroup,
      lidPivot,
      sealMesh,
      sealGlowMat,
      readyRingMesh,
      openFactor: 0,
    };
  });

  // -------------------------------------------------------------------------
  // 6. MEDIUM RUSTIC WOODEN SIGNPOST ON THE RIGHT SIDE OUTSIDE THE RUIN
  // -------------------------------------------------------------------------
  const entranceTimerSign = createRuinEntranceTimerSignSystem({
    ruinTitle: 'Ruína Emmei',
    accentHex: '#EF4444',
  });
  entranceTimerSign.group.position.set(ENTRANCE_X + 5.8, 0, CZ - 8.2);
  entranceTimerSign.group.rotation.y = Math.PI / 2 + 0.18;
  group.add(entranceTimerSign.group);
  obbColliders.push(makeObb(ENTRANCE_X + 5.8, CZ - 8.2, 1.65, 0.35, Math.PI / 2 + 0.18));

  const animate = (
    elapsed: number,
    dt: number,
    bossDefeated: boolean,
    openedChestIds: string[],
    playerInside: boolean,
    playerDistToRuin: number,
    gateTelemetry?: RuinLiveGateTelemetry
  ) => {
    const isNearRuin = playerDistToRuin < 190;
    group.visible = isNearRuin;
    if (!isNearRuin) return;

    entranceTimerSign.update(gateTelemetry, elapsed);

    for (let i = 0; i < flameMeshes.length; i++) {
      const f = flameMeshes[i];
      const ph = Number(f.userData.phase) || 0;
      const pulse = 0.86 + Math.sin(elapsed * 8.5 + ph) * 0.18;
      f.scale.set(pulse, 0.95 + Math.cos(elapsed * 10.2 + ph) * 0.22, pulse);
      f.rotation.y += dt * 1.9;
    }

    const targetHallInt = playerInside ? 4.8 : 1.8;
    const targetShrineInt = playerInside ? (bossDefeated ? 5.6 : 3.8) : 1.3;
    hallLight.intensity = THREE.MathUtils.damp(hallLight.intensity, targetHallInt, 4.5, dt);
    shrineLight.intensity = THREE.MathUtils.damp(shrineLight.intensity, targetShrineInt, 4.5, dt);
    shrineLight.color.setHex(bossDefeated ? 0xfacc15 : 0xdc2626);

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      const isOpened = openedChestIds.includes(c.id);
      const targetOpen = isOpened ? 1 : 0;
      c.openFactor = THREE.MathUtils.damp(c.openFactor, targetOpen, 7.5, dt);
      c.lidPivot.rotation.x = -c.openFactor * 1.45;

      c.sealMesh.visible = !isOpened;
      if (!isOpened) {
        c.sealGlowMat.color.setHex(bossDefeated ? 0xfacc15 : 0xef4444);
        c.sealMesh.rotation.y += dt * (bossDefeated ? 2.6 : 0.8);
      }

      const ringMat = c.readyRingMesh.material as THREE.MeshBasicMaterial;
      if (isOpened) {
        c.readyRingMesh.visible = false;
      } else if (bossDefeated) {
        c.readyRingMesh.visible = true;
        ringMat.color.setHex(0xfacc15);
        ringMat.opacity = 0.42 + Math.sin(elapsed * 4.2 + i) * 0.16;
      } else {
        c.readyRingMesh.visible = true;
        ringMat.color.setHex(0xef4444);
        ringMat.opacity = 0.26;
      }
    }
  };

  const dispose = () => {
    entranceTimerSign.dispose();
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    group,
    obbColliders,
    circleColliders,
    chests,
    cavernLights,
    animate,
    dispose,
  };
}
