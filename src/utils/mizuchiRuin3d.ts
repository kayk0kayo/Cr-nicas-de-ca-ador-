import * as THREE from 'three';
import { createGroundTexture, createNaturalRockTexture } from './textures';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  createRuinCarvedReliefTexture,
  createRuinChestWoodFiligreeTexture,
  createRuinEntranceTimerSignSystem,
  createRuinFlagstoneMosaicTexture,
  KAGUTSUCHI_RUIN_CENTER,
  KAGUTSUCHI_RUIN_CHEST_SPOTS,
  MIZUCHI_RUIN_CENTER,
  MIZUCHI_RUIN_CHAMBER_CENTER,
  MIZUCHI_RUIN_CHEST_SPOTS,
  MIZUCHI_RUIN_ENTRANCE,
  RuinLiveGateTelemetry,
  WADATSUMI_RUIN_CENTER,
  WADATSUMI_RUIN_CHEST_SPOTS,
} from './raikoRuinSystem';
import type {
  RaikoRuinCavernBuildResult,
  RuinChestRig,
  RuinCircleCollider,
  RuinObbCollider,
} from './raikoRuin3d';

// Ruína Mizuchi: 800m Southeast of Water Master House (0, 1500) -> (566, 2066)
// Entrance faces North (-Z) at z = 2006, main aquatic grotto chamber extends South (+Z) to z = 2122
const CX = MIZUCHI_RUIN_CENTER.x; // 566
const ENTRANCE_Z = MIZUCHI_RUIN_ENTRANCE.z; // 2006
const CHAMBER_Z = MIZUCHI_RUIN_CHAMBER_CENTER.z; // 2086
const CHAMBER_HALF_W = 24.5; // X half-width (541.5 .. 590.5)
const CHAMBER_MIN_Z = 2046; // North shoulder wall meeting tunnel
const CHAMBER_MAX_Z = 2122; // South back wall
const TUNNEL_HALF_W = 6.8;

/**
 * True if (x, z) lies inside the walkable subterranean aquatic grotto or entrance tunnel of Ruína Mizuchi.
 */
export function isInsideMizuchiRuinCavern(x: number, z: number): boolean {
  const dx = Math.abs(x - CX);
  // Entrance tunnel (2004.5 .. 2046.5)
  if (z >= ENTRANCE_Z - 1.5 && z <= CHAMBER_MIN_Z + 0.5) {
    return dx <= TUNNEL_HALF_W + 0.5;
  }
  // Main subterranean aquatic chamber (2046 .. 2122.5)
  if (z >= CHAMBER_MIN_Z - 0.2 && z <= CHAMBER_MAX_Z + 0.5) {
    return dx <= CHAMBER_HALF_W + 0.5;
  }
  return false;
}

const MIZUCHI_EARTH_MIN_X = CX - 64;
const MIZUCHI_EARTH_MAX_X = CX + 64;
const MIZUCHI_EARTH_MIN_Z = ENTRANCE_Z - 6; // 2000
const MIZUCHI_EARTH_MAX_Z = CHAMBER_MAX_Z + 38; // 2160

/**
 * Broad footprint covering the entire earthen hill and north entrance approach of Ruína Mizuchi
 * so streamed trees and external Onis never spawn inside or clip into the ruin.
 */
export function isInsideMizuchiRuinFootprint(x: number, z: number): boolean {
  const dx = Math.abs(x - CX);
  if (dx < 14.0 && z >= 1990 && z <= 2048) return true;
  if (dx < 64 && z >= MIZUCHI_EARTH_MIN_Z && z <= MIZUCHI_EARTH_MAX_Z) return true;
  return false;
}

function computeMizuchiEarthCoverRawY(wx: number, wz: number): number {
  const dx = Math.abs(wx - CX);

  // 1. Main subterranean chamber earthen hill (completely buries walls, back, shoulders & ceiling)
  const exMain = Math.max(0, dx - 28.8);
  const ezMain = wz > 2129 ? wz - 2129 : wz < 2042 ? 2042 - wz : 0;
  const dMain = Math.hypot(exMain, ezMain);
  const tMain = Math.max(0, 1 - dMain / 35.5);
  const sMain = tMain * tMain * (3 - 2 * tMain);
  const normR = Math.min(1, Math.hypot(dx / 30, (wz - CHAMBER_Z) / 44));
  const domeLift = (1 - normR * normR) * 4.5;
  const ridgeNoise =
    Math.sin(wx * 0.068 + wz * 0.085) * 1.05 +
    Math.cos(wx * 0.135 - wz * 0.175) * 0.52 +
    Math.sin(wx * 0.055 - wz * 0.042) * 0.75;
  const mainHillY = (17.2 + domeLift) * sMain + ridgeNoise * sMain;

  // 2. Tunnel earthen ridge connecting main hill northward over tunnel roof & side walls
  const exTun = Math.max(0, dx - 11.4);
  const ezTun = wz > 2049 ? wz - 2049 : wz < 2007.6 ? (2007.6 - wz) * 2.3 : 0;
  const dTun = Math.hypot(exTun, ezTun);
  const tTun = Math.max(0, 1 - dTun / 17.5);
  const sTun = tTun * tTun * (3 - 2 * tTun);
  const tunnelLenT = THREE.MathUtils.clamp((2048 - wz) / (2048 - 2007.6), 0, 1);
  const tunnelRoofHeight = THREE.MathUtils.lerp(15.2, 11.4, tunnelLenT);
  const tunnelCrown = Math.max(0, 1 - (dx / 12.5) * (dx / 12.5)) * 1.15;
  const tunnelHillY = (tunnelRoofHeight + tunnelCrown) * sTun + ridgeNoise * 0.65 * sTun;

  // 3. North entrance flanking earthen banks (slopes down cleanly left/right of cave mouth)
  let flankBankY = 0;
  if (wz <= 2012 && dx >= 7.0) {
    const fx = Math.max(0, dx - 11.6);
    const fz = Math.max(0, 2007.6 - wz) * 1.45;
    const dFlank = Math.hypot(fx / 1.25, fz);
    const tFlank = Math.max(0, 1 - dFlank / 10.5);
    const sFlank = tFlank * tFlank * (3 - 2 * tFlank);
    flankBankY = 10.0 * sFlank + ridgeNoise * 0.4 * sFlank;
  }

  let y = Math.max(0, mainHillY, tunnelHillY, flankBankY);

  // Gently lip the earthen brow right above the open North entrance arch
  if (wz <= 2010.2 && wz >= 2006.4 && dx <= 8.8) {
    const browT = THREE.MathUtils.clamp((2010.2 - wz) / 3.8, 0, 1);
    const centerW = Math.max(0, 1 - (dx / 8.8) * (dx / 8.8));
    y = Math.max(0, y - browT * browT * centerW * 1.45);
  }

  if (wz < 2005.5) {
    const frontFade = THREE.MathUtils.clamp((wz - MIZUCHI_EARTH_MIN_Z) / 5.5, 0, 1);
    y *= frontFade * frontFade * (3 - 2 * frontFade);
  }

  const edgeFade = Math.min(
    THREE.MathUtils.clamp((wx - MIZUCHI_EARTH_MIN_X) / 5.5, 0, 1),
    THREE.MathUtils.clamp((MIZUCHI_EARTH_MAX_X - wx) / 5.5, 0, 1),
    THREE.MathUtils.clamp((wz - MIZUCHI_EARTH_MIN_Z) / 4.5, 0, 1),
    THREE.MathUtils.clamp((MIZUCHI_EARTH_MAX_Z - wz) / 5.5, 0, 1)
  );
  if (edgeFade < 1) {
    y *= edgeFade * edgeFade * (3 - 2 * edgeFade);
  }

  return Math.max(0, y);
}

/**
 * Analytic heightfield elevation for Ruína Mizuchi & its surrounding earthen hill (1:1 with visual).
 */
export function getMizuchiRuinElevation(x: number, z: number): number {
  const dx = Math.abs(x - CX);

  // 1. Walkable North Approach & Tunnel Corridor (1990 .. 2046)
  // Widened to TUNNEL_HALF_W + 2.2 (9.0m, inside the 11.2m solid outer wall) so 2.0m terrainMesh grid triangles never poke inside the tunnel walls
  if (z >= 1990 && z <= CHAMBER_MIN_Z + 0.5 && dx <= TUNNEL_HALF_W + 2.2) {
    if (z <= 2002) {
      return 0;
    }
    const t = Math.min(1, Math.max(0, (z - 2002) / 44));
    return -1.15 * t;
  }

  // 2. Main Aquatic Cavern Floor (2046 .. 2123)
  // Widened to CHAMBER_HALF_W + 2.2 (26.7m, inside the 30.1m solid outer wall) so 2.0m terrainMesh grid triangles remain flat inside all cavern walls
  if (z > CHAMBER_MIN_Z - 2.2 && z <= CHAMBER_MAX_Z + 2.4 && dx <= CHAMBER_HALF_W + 2.2) {
    // Southern chest shrine dais (-0.55m) with smooth stair ramp (2106.6 .. 2109.6)
    if (dx <= 11.4 && z >= 2109.6 && z <= 2120.5) {
      return -0.55;
    }
    if (dx <= 6.6 && z >= 2106.6 && z < 2109.6) {
      const rampT = THREE.MathUtils.clamp((z - 2106.6) / 3.0, 0, 1);
      const smoothT = rampT * rampT * (3 - 2 * rampT);
      return THREE.MathUtils.lerp(-1.15, -0.55, smoothT);
    }
    return -1.15;
  }

  // 3. Outer Earthen Mound covering walls & roof (1:1 with visual mound)
  if (
    x < MIZUCHI_EARTH_MIN_X ||
    x > MIZUCHI_EARTH_MAX_X ||
    z < MIZUCHI_EARTH_MIN_Z ||
    z > MIZUCHI_EARTH_MAX_Z
  ) {
    return 0;
  }
  return computeMizuchiEarthCoverRawY(x, z);
}

function makeObb(cx: number, cz: number, hw: number, hd: number, rotY = 0): RuinObbCollider {
  return {
    cx,
    cz,
    hw,
    hd,
    cosY: Math.cos(rotY),
    sinY: Math.sin(rotY),
  };
}

export function buildMizuchiRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material,
  variant: 'mizuchi' | 'wadatsumi' | 'kagutsuchi' = 'mizuchi'
): RaikoRuinCavernBuildResult {
  const isWadatsumi = variant === 'wadatsumi';
  const isKagutsuchi = variant === 'kagutsuchi';
  const group = new THREE.Group();
  const rockTex = createNaturalRockTexture(maxAniso);
  const carvedReliefTex = createRuinCarvedReliefTexture(
    isKagutsuchi
      ? {
          baseDarkHex: '#251412',
          baseMidHex: '#472822',
          baseLightHex: '#633A31',
          veinPrimaryHex: '#F97316',
          veinSecondaryHex: '#EF4444',
          mossHex: '#4A2615',
          glyphKanji: '火',
        }
      : isWadatsumi
      ? {
          baseDarkHex: '#0F1D30',
          baseMidHex: '#1F3A56',
          baseLightHex: '#2D5275',
          veinPrimaryHex: '#2DD4BF',
          veinSecondaryHex: '#38BDF8',
          mossHex: '#154E48',
          glyphKanji: '海',
        }
      : {
          baseDarkHex: '#122230',
          baseMidHex: '#254259',
          baseLightHex: '#365B77',
          veinPrimaryHex: '#38BDF8',
          veinSecondaryHex: '#7DD3FC',
          mossHex: '#1D4D4F',
          glyphKanji: '水',
        },
    maxAniso
  );
  const flagstoneMosaicTex = createRuinFlagstoneMosaicTexture(
    isKagutsuchi
      ? {
          baseDarkHex: '#1C100E',
          baseMidHex: '#361F1B',
          baseLightHex: '#4D2D27',
          veinPrimaryHex: '#FB923C',
          veinSecondaryHex: '#FACC15',
          mossHex: '#3D1E10',
          glyphKanji: '迦',
        }
      : isWadatsumi
      ? {
          baseDarkHex: '#0B1524',
          baseMidHex: '#172C46',
          baseLightHex: '#234060',
          veinPrimaryHex: '#5EEAD4',
          veinSecondaryHex: '#38BDF8',
          mossHex: '#13423D',
          glyphKanji: '綿',
        }
      : {
          baseDarkHex: '#0E1A26',
          baseMidHex: '#1C3347',
          baseLightHex: '#2B4861',
          veinPrimaryHex: '#38BDF8',
          veinSecondaryHex: '#BAE6FD',
          mossHex: '#173E43',
          glyphKanji: '蛟',
        },
    maxAniso
  );
  const chestWoodTex = createRuinChestWoodFiligreeTexture(maxAniso);

  const wetSlateMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isKagutsuchi ? 0x2c1c1a : isWadatsumi ? 0x162238 : 0x1e2c3a,
  });
  const deepCavernMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isKagutsuchi ? 0x19100f : isWadatsumi ? 0x0d1526 : 0x111a24,
  });
  const cavernRoofMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isKagutsuchi ? 0x130b0b : isWadatsumi ? 0x090e1a : 0x0c141d,
    side: THREE.DoubleSide,
  });
  const seaStoneMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isKagutsuchi ? 0x3d241e : isWadatsumi ? 0x1f3652 : 0x2c4254,
  });
  const carvedStoneMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: isKagutsuchi ? 0xe0bfb5 : isWadatsumi ? 0xb5d6e8 : 0xbad4e8,
  });
  const flagstoneMat = new THREE.MeshLambertMaterial({
    map: flagstoneMosaicTex,
    color: isKagutsuchi ? 0xc8a99e : isWadatsumi ? 0xa3c6db : 0xa8c5db,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const poolWaterMat = new THREE.MeshBasicMaterial({
    color: isKagutsuchi ? 0xea580c : isWadatsumi ? 0x0d9488 : 0x0284c7,
    transparent: true,
    opacity: isKagutsuchi ? 0.62 : 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sealRingMat = new THREE.MeshBasicMaterial({
    color: isKagutsuchi ? 0xf97316 : isWadatsumi ? 0x2dd4bf : 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const ancientWoodMat = new THREE.MeshLambertMaterial({
    map: chestWoodTex,
    color: isKagutsuchi ? 0x824c3e : 0x5c738a,
  });
  const azureBannerMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: isKagutsuchi ? 0xc2410c : isWadatsumi ? 0x0d9488 : 0x0284c7,
    side: THREE.DoubleSide,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: isKagutsuchi ? 0xf97316 : isWadatsumi ? 0x2dd4bf : 0x38bdf8,
    emissive: isKagutsuchi ? 0xdc2626 : isWadatsumi ? 0x0d9488 : 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.2,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.74,
    roughness: 0.26,
  });
  const chestWoodMat = new THREE.MeshStandardMaterial({
    map: chestWoodTex,
    color: isKagutsuchi ? 0xba7966 : isWadatsumi ? 0x769bb5 : 0x7a9eb8,
    metalness: 0.18,
    roughness: 0.62,
  });

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [
    wetSlateMat,
    deepCavernMat,
    cavernRoofMat,
    seaStoneMat,
    carvedStoneMat,
    flagstoneMat,
    poolWaterMat,
    sealRingMat,
    ancientWoodMat,
    azureBannerMat,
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

  // 1. NORTH-FACING AQUATIC CAVE MOUTH & ANCIENT TORII GATE
  const mouthCragGeo = trackGeo(new THREE.CylinderGeometry(3.2, 5.2, 11.4, 7));
  const rockSpurGeo = trackGeo(new THREE.DodecahedronGeometry(3.2, 1));
  [-11.2, 11.2].forEach((ox, idx) => {
    const sign = idx === 0 ? -1 : 1;
    const cliff = new THREE.Mesh(mouthCragGeo, idx === 0 ? wetSlateMat : seaStoneMat);
    cliff.position.set(CX + ox, 4.5, ENTRANCE_Z + 1.5);
    cliff.rotation.y = idx * 0.85;
    cliff.scale.set(0.88, 1.0, 1.12);
    staticArchitecture.add(cliff);
    obbColliders.push(makeObb(CX + ox, ENTRANCE_Z + 1.5, 4.4, 4.6));

    const shoulderSpur = new THREE.Mesh(rockSpurGeo, idx === 0 ? seaStoneMat : wetSlateMat);
    shoulderSpur.position.set(CX + ox + sign * 3.6, 3.6, ENTRANCE_Z + 7.0);
    shoulderSpur.scale.set(1.2, 1.45, 1.25);
    staticArchitecture.add(shoulderSpur);
    obbColliders.push(makeObb(CX + ox + sign * 3.6, ENTRANCE_Z + 7.0, 3.9, 4.1));
  });

  const archBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(4.0, 1));
  [
    [CX - 6.2, 9.2, ENTRANCE_Z + 2.3, 1.12, 0.78, 1.28, 0.2],
    [CX, 10.1, ENTRANCE_Z + 3.0, 1.52, 0.68, 1.32, -0.15],
    [CX + 6.2, 9.2, ENTRANCE_Z + 2.3, 1.12, 0.78, 1.28, -0.25],
  ].forEach(([bx, by, bz, sx, sy, sz, rot], idx) => {
    const crag = new THREE.Mesh(archBoulderGeo, idx % 2 === 0 ? wetSlateMat : deepCavernMat);
    crag.position.set(bx, by, bz);
    crag.scale.set(sx, sy, sz);
    crag.rotation.set(idx * 0.2, rot, idx * 0.25);
    staticArchitecture.add(crag);
  });

  const mouthFangGeo = trackGeo(new THREE.ConeGeometry(0.65, 2.1, 6));
  [-5.1, -2.6, 0.4, 3.1, 5.2].forEach((fx, fi) => {
    const fang = new THREE.Mesh(mouthFangGeo, deepCavernMat);
    fang.position.set(CX + fx, 7.65 - (fi % 2) * 0.25, ENTRANCE_Z + 1.6);
    fang.rotation.x = Math.PI;
    staticArchitecture.add(fang);
  });

  // Ancient Sea-Stone Warning Pillars outside North entrance
  const gatePostGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 5.2, 8));
  [-5.4, 5.4].forEach((ox) => {
    const post = new THREE.Mesh(gatePostGeo, carvedStoneMat);
    post.position.set(CX + ox, 2.4, ENTRANCE_Z - 4.8);
    staticArchitecture.add(post);
    circleColliders.push({ x: CX + ox, z: ENTRANCE_Z - 4.8, r: 0.52 });
  });
  const warnBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.6, 0.44, 0.54)), ancientWoodMat);
  warnBeam.position.set(CX, 4.75, ENTRANCE_Z - 4.8);
  staticArchitecture.add(warnBeam);

  // 2. TUNNEL PASSAGE (2006 .. 2046)
  const tunnelCoreWallGeo = trackGeo(new THREE.BoxGeometry(4.4, 10.2, 40.5));
  [-TUNNEL_HALF_W - 2.3, TUNNEL_HALF_W + 2.3].forEach((ox) => {
    const wall = new THREE.Mesh(tunnelCoreWallGeo, deepCavernMat);
    wall.position.set(CX + ox, 3.6, 2027.75);
    staticArchitecture.add(wall);
    obbColliders.push(makeObb(CX + ox, 2027.75, 2.3, 20.25));
  });

  const tunnelCragGeo = trackGeo(new THREE.DodecahedronGeometry(2.1, 1));
  for (let tz = 2009; tz <= 2045; tz += 5.2) {
    [-1, 1].forEach((side, si) => {
      const jitter = Math.sin(tz * 0.41 + side) * 0.35;
      const crag = new THREE.Mesh(
        tunnelCragGeo,
        (Math.abs(Math.round(tz)) + si) % 2 === 0 ? wetSlateMat : deepCavernMat
      );
      crag.position.set(CX + side * (TUNNEL_HALF_W + 1.55 + jitter * 0.28), 2.5, tz);
      crag.scale.set(0.75, 2.25, 1.3);
      crag.rotation.set(0.2, tz * 0.3, side * 0.14);
      staticArchitecture.add(crag);
    });
  }

  const tunnelVaultRibGeo = trackGeo(
    new THREE.CylinderGeometry(8.9, 9.6, 5.4, 10, 1, true, 0, Math.PI)
  );
  tunnelVaultRibGeo.rotateZ(Math.PI / 2);
  tunnelVaultRibGeo.rotateY(Math.PI / 2);
  for (let tz = 2008; tz <= 2046; tz += 4.8) {
    const vault = new THREE.Mesh(tunnelVaultRibGeo, cavernRoofMat);
    vault.position.set(CX, 2.2, tz);
    vault.scale.set(1.0, 0.88, 1.0);
    staticArchitecture.add(vault);
  }
  const tunnelCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 2.2, 42.2)), cavernRoofMat);
  tunnelCap.position.set(CX, 9.5, 2027.9);
  staticArchitecture.add(tunnelCap);

  const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 7.6, 6));
  const archLintGeo = trackGeo(new THREE.BoxGeometry(14.8, 1.1, 1.3));
  const flagstoneGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.4));
  [2012, 2023, 2034, 2045].forEach((az) => {
    [-6.15, 6.15].forEach((ox) => {
      const p = new THREE.Mesh(archPostGeo, carvedStoneMat);
      p.position.set(CX + ox, 2.7, az);
      staticArchitecture.add(p);
      circleColliders.push({ x: CX + ox, z: az, r: 0.65 });
    });
    const top = new THREE.Mesh(archLintGeo, carvedStoneMat);
    top.position.set(CX, 7.15, az);
    staticArchitecture.add(top);
  });

  for (let fz = 2006; fz <= 2046; fz += 3.4) {
    const flY = getMizuchiRuinElevation(CX, fz);
    const slab = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    slab.position.set(CX + Math.sin(fz * 0.5) * 0.65, flY + 0.03, fz);
    staticArchitecture.add(slab);
  }

  // 3. GRAND AQUATIC GROTTO CHAMBER (2046 .. 2122)
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(5.6, 12.0, 82));
  [-CHAMBER_HALF_W - 2.6, CHAMBER_HALF_W + 2.6].forEach((ox) => {
    const w = new THREE.Mesh(sideWallGeo, deepCavernMat);
    w.position.set(CX + ox, 4.3, CHAMBER_Z - 1);
    staticArchitecture.add(w);
    obbColliders.push(makeObb(CX + ox, CHAMBER_Z - 1, 2.8, 41.0));
  });

  const southBackWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 12.8, 6.2)), deepCavernMat);
  southBackWall.position.set(CX, 4.6, CHAMBER_MAX_Z + 2.8);
  staticArchitecture.add(southBackWall);
  obbColliders.push(makeObb(CX, CHAMBER_MAX_Z + 2.8, 28.0, 3.1));

  const shoulderGeo = trackGeo(new THREE.BoxGeometry(19.5, 11.6, 5.4));
  [-16.8, 16.8].forEach((ox) => {
    const sWall = new THREE.Mesh(shoulderGeo, deepCavernMat);
    sWall.position.set(CX + ox, 4.2, CHAMBER_MIN_Z + 1.6);
    staticArchitecture.add(sWall);
    obbColliders.push(makeObb(CX + ox, CHAMBER_MIN_Z + 1.6, 9.95, 2.7));
  });

  // Corner grotto rocks
  const cornerMassGeo = trackGeo(new THREE.DodecahedronGeometry(6.6, 1));
  [
    [CX - 22.8, CHAMBER_MIN_Z + 3.2],
    [CX + 22.8, CHAMBER_MIN_Z + 3.2],
    [CX - 22.8, CHAMBER_MAX_Z - 3.2],
    [CX + 22.8, CHAMBER_MAX_Z - 3.2],
  ].forEach(([rx, rz], ci) => {
    const corner = new THREE.Mesh(cornerMassGeo, ci % 2 === 0 ? wetSlateMat : seaStoneMat);
    corner.position.set(rx, 4.0, rz);
    corner.scale.set(1.04, 1.45, 1.04);
    staticArchitecture.add(corner);
    circleColliders.push({ x: rx, z: rz, r: 5.75 });
  });

  // Staggered organic wall rock buttresses along the East/West chamber walls
  const wallButtressGeo = trackGeo(new THREE.DodecahedronGeometry(3.5, 1));
  for (let wz = 2054; wz <= 2116; wz += 10.2) {
    [-1, 1].forEach((side, si) => {
      const bx = CX + side * (CHAMBER_HALF_W - 0.8 + Math.sin(wz * 0.35 + si) * 0.65);
      const buttress = new THREE.Mesh(
        wallButtressGeo,
        (Math.abs(Math.round(wz)) + si) % 3 === 0 ? seaStoneMat : wetSlateMat
      );
      buttress.position.set(bx, 3.6, wz);
      buttress.scale.set(0.88, 2.35, 1.18);
      buttress.rotation.set(0.14, wz * 0.2, side * 0.08);
      staticArchitecture.add(buttress);
      circleColliders.push({ x: bx, z: wz, r: 2.35 });
    });
  }

  // Main subterranean vault ceiling & hanging aquatic dripstone stalactites
  const mainCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 2.8, 84)), cavernRoofMat);
  mainCeiling.position.set(CX, 10.6, CHAMBER_Z - 1);
  staticArchitecture.add(mainCeiling);

  const stalactiteGeo = trackGeo(new THREE.ConeGeometry(0.82, 2.8, 6));
  for (let i = 0; i < 24; i++) {
    const sx = CX + Math.sin(i * 2.13) * 19.2;
    const sz = CHAMBER_Z + Math.cos(i * 1.71) * 32.0;
    const st = new THREE.Mesh(stalactiteGeo, i % 3 === 0 ? seaStoneMat : deepCavernMat);
    st.position.set(sx, 8.2 + (i % 3) * 0.28, sz);
    st.rotation.x = Math.PI;
    st.scale.setScalar(0.78 + (i % 4) * 0.22);
    staticArchitecture.add(st);
  }

  // Carved Aquatic Shrine Pillars (4 symmetrical pairs)
  const pillarPlinthGeo = trackGeo(new THREE.CylinderGeometry(1.42, 1.62, 0.65, 8));
  const pillarBodyGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 9.8, 8));
  const pillarCapGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.08, 1.15, 8));
  [2058, 2074, 2090, 2104].forEach((pz) => {
    [-11.8, 11.8].forEach((ox) => {
      const px = CX + ox;
      const plinth = new THREE.Mesh(pillarPlinthGeo, deepCavernMat);
      plinth.position.set(px, -0.86, pz);
      staticArchitecture.add(plinth);
      const col = new THREE.Mesh(pillarBodyGeo, carvedStoneMat);
      col.position.set(px, 3.9, pz);
      staticArchitecture.add(col);
      const cap = new THREE.Mesh(pillarCapGeo, wetSlateMat);
      cap.position.set(px, 8.85, pz);
      staticArchitecture.add(cap);
      circleColliders.push({ x: px, z: pz, r: 1.38 });
    });
  });

  // Shallow luminescent underground grotto water pools along the chamber flanks & center
  const flankPoolGeo = trackGeo(new THREE.PlaneGeometry(8.5, 52));
  flankPoolGeo.rotateX(-Math.PI / 2);
  [-17.2, 17.2].forEach((ox) => {
    const pool = new THREE.Mesh(flankPoolGeo, poolWaterMat);
    pool.position.set(CX + ox, -1.11, CHAMBER_Z - 4);
    staticArchitecture.add(pool);
  });

  const innerSealGeo = trackGeo(new THREE.RingGeometry(4.6, 5.15, 36));
  innerSealGeo.rotateX(-Math.PI / 2);
  const innerSeal = new THREE.Mesh(innerSealGeo, sealRingMat);
  innerSeal.position.set(CX, -1.12, CHAMBER_Z);
  staticArchitecture.add(innerSeal);

  const outerSealGeo = trackGeo(new THREE.RingGeometry(9.2, 9.7, 48));
  outerSealGeo.rotateX(-Math.PI / 2);
  const outerSeal = new THREE.Mesh(outerSealGeo, sealRingMat);
  outerSeal.position.set(CX, -1.12, CHAMBER_Z);
  staticArchitecture.add(outerSeal);

  // Glowing Bioluminescent Aqua Crystal Clusters
  const crystalSpireGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.75, 5));
  const crystalBaseGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  const crystalSpots: Array<[number, number, number]> = [
    [CX - 20.4, 2056, 0.9],
    [CX + 20.4, 2056, -0.9],
    [CX - 21.0, 2076, 1.1],
    [CX + 21.0, 2076, -1.1],
    [CX - 20.6, 2098, 0.85],
    [CX + 20.6, 2098, -0.85],
    [CX - 13.8, 2114, 0.65],
    [CX + 13.8, 2114, -0.65],
  ];
  crystalSpots.forEach(([cxp, czp, tilt], ci) => {
    const fy = getMizuchiRuinElevation(cxp, czp);
    const baseRock = new THREE.Mesh(crystalBaseGeo, deepCavernMat);
    baseRock.position.set(cxp, fy + 0.25, czp);
    staticArchitecture.add(baseRock);
    for (let k = 0; k < 3; k++) {
      const spire = new THREE.Mesh(crystalSpireGeo, crystalMat);
      const ang = (k / 3) * Math.PI * 2 + ci * 0.5;
      spire.position.set(cxp + Math.cos(ang) * 0.28, fy + 0.95 + k * 0.14, czp + Math.sin(ang) * 0.28);
      spire.rotation.set(Math.sin(ang) * 0.24, ang, tilt * 0.22);
      spire.scale.setScalar(0.78 + k * 0.16);
      staticArchitecture.add(spire);
    }
    circleColliders.push({ x: cxp, z: czp, r: 0.9 });
  });

  // Southern Treasure Shrine Dais (2109.6 .. 2120.0) + Stairs + Plinths
  const daisBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.4, 0.72, 10.6)), carvedStoneMat);
  daisBase.position.set(CX, -0.89, 2114.9);
  staticArchitecture.add(daisBase);

  const stairSteps: Array<[number, number, number, number]> = [
    [12.2, 0.24, 1.35, 2107.4],
    [11.4, 0.42, 1.35, 2108.4],
    [10.8, 0.58, 1.35, 2109.4],
  ];
  stairSteps.forEach(([sw, sh, sd, sz]) => {
    const stMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw, sh, sd)), wetSlateMat);
    stMesh.position.set(CX, -1.15 + sh * 0.5, sz);
    staticArchitecture.add(stMesh);
  });

  // Flank boundary stone curbs left/right of the central dais stairs so terrace edge blocks step-drop
  const daisCurbGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.75, 0.8));
  [-8.6, 8.6].forEach((ox) => {
    const curb = new THREE.Mesh(daisCurbGeo, wetSlateMat);
    curb.position.set(CX + ox, -0.78, 2109.7);
    staticArchitecture.add(curb);
    obbColliders.push(makeObb(CX + ox, 2109.7, 2.6, 0.45));
  });

  const bannerGeo = trackGeo(new THREE.PlaneGeometry(2.3, 5.2));
  [-7.2, 0, 7.2].forEach((ox) => {
    const b = new THREE.Mesh(bannerGeo, azureBannerMat);
    b.position.set(CX + ox, 3.25, CHAMBER_MAX_Z - 0.75);
    staticArchitecture.add(b);
  });

  const chestPlinthGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.24, 1.65));
  MIZUCHI_RUIN_CHEST_SPOTS.forEach((spot) => {
    const plinth = new THREE.Mesh(chestPlinthGeo, wetSlateMat);
    plinth.position.set(spot.x, -0.45, spot.z);
    staticArchitecture.add(plinth);
  });

  disposableGeos.push(...batchStaticGroupByMaterial(staticArchitecture));
  group.add(staticArchitecture);

  // 3B. EXTERIOR EARTHEN HILLSIDE COVERING (EXACT SAME WORLD GROUND EARTH)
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

  const earthNX = 74;
  const earthNZ = 96;
  const cols = earthNX + 1;
  const rows = earthNZ + 1;
  const vCount = cols * rows;
  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const worldOffsetX = isKagutsuchi
    ? KAGUTSUCHI_RUIN_CENTER.x - MIZUCHI_RUIN_CENTER.x
    : isWadatsumi
      ? WADATSUMI_RUIN_CENTER.x - MIZUCHI_RUIN_CENTER.x
      : 0;
  const worldOffsetZ = isKagutsuchi
    ? KAGUTSUCHI_RUIN_CENTER.z - MIZUCHI_RUIN_CENTER.z
    : isWadatsumi
      ? WADATSUMI_RUIN_CENTER.z - MIZUCHI_RUIN_CENTER.z
      : 0;

  for (let iz = 0; iz <= earthNZ; iz++) {
    const wz = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_Z, MIZUCHI_EARTH_MAX_Z, iz / earthNZ);
    for (let ix = 0; ix <= earthNX; ix++) {
      const wx = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_X, MIZUCHI_EARTH_MAX_X, ix / earthNX);
      const idx = iz * cols + ix;
      const rawY = computeMizuchiEarthCoverRawY(wx, wz);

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

      const worldWX = wx + worldOffsetX;
      const worldWZ = wz + worldOffsetZ;

      uvs[idx * 2] = worldWX / 11.5;
      uvs[idx * 2 + 1] = -worldWZ / 11.5;

      const n1 = Math.sin(worldWX * 0.032 + worldWZ * 0.026) * Math.cos(worldWX * 0.019 - worldWZ * 0.035);
      const n2 = Math.sin(worldWX * 0.088 - worldWZ * 0.074);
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

  // Emit triangles everywhere EXCEPT the open North cave entrance mouth
  const indices: number[] = [];
  for (let iz = 0; iz < earthNZ; iz++) {
    const z0 = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_Z, MIZUCHI_EARTH_MAX_Z, iz / earthNZ);
    const z1 = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_Z, MIZUCHI_EARTH_MAX_Z, (iz + 1) / earthNZ);
    const czMid = (z0 + z1) * 0.5;
    for (let ix = 0; ix < earthNX; ix++) {
      const x0 = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_X, MIZUCHI_EARTH_MAX_X, ix / earthNX);
      const x1 = THREE.MathUtils.lerp(MIZUCHI_EARTH_MIN_X, MIZUCHI_EARTH_MAX_X, (ix + 1) / earthNX);
      const cxMid = (x0 + x1) * 0.5;

      if (czMid < ENTRANCE_Z + 1.6 && Math.abs(cxMid - CX) < TUNNEL_HALF_W + 0.55) {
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

  // 4. GLOWING AQUA SPIRIT BRAZIERS & LIGHTS
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.34, 0.56, 8));
  const brazierPedestalGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.4, 0.92, 8));
  const flameOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 1));
  const cyanOrbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const iceOrbMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
  disposableMats.push(cyanOrbMat, iceOrbMat);

  const flameMeshes: THREE.Mesh[] = [];
  const brazierCoords: [number, number, boolean][] = [
    [CX - 4.6, ENTRANCE_Z - 2.4, false],
    [CX + 4.6, ENTRANCE_Z - 2.4, false],
    [CX - 4.8, 2027, true],
    [CX + 4.8, 2027, true],
    [CX - 8.8, 2058, true],
    [CX + 8.8, 2058, true],
    [CX - 8.8, 2086, true],
    [CX + 8.8, 2086, true],
    [CX - 9.2, 2108.5, false],
    [CX + 9.2, 2108.5, false],
  ];

  brazierCoords.forEach(([bx, bz, isCyan], idx) => {
    const floorY = getMizuchiRuinElevation(bx, bz);
    const ped = new THREE.Mesh(brazierPedestalGeo, carvedStoneMat);
    ped.position.set(bx, floorY + 0.46, bz);
    group.add(ped);
    const bowl = new THREE.Mesh(brazierBowlGeo, deepCavernMat);
    bowl.position.set(bx, floorY + 1.02, bz);
    group.add(bowl);

    const orb = new THREE.Mesh(flameOrbGeo, isCyan ? cyanOrbMat : iceOrbMat);
    orb.position.set(bx, floorY + 1.44, bz);
    orb.userData.phase = idx * 1.17;
    group.add(orb);
    flameMeshes.push(orb);
    circleColliders.push({ x: bx, z: bz, r: 0.62 });
  });

  const hallLight = new THREE.PointLight(0x0ea5e9, 0, 56, 1.3);
  hallLight.position.set(CX, 5.4, CHAMBER_Z - 6);
  const shrineLight = new THREE.PointLight(0x38bdf8, 0, 44, 1.3);
  shrineLight.position.set(CX, 4.9, 2110);
  group.add(hallLight, shrineLight);
  const cavernLights = [hallLight, shrineLight];

  // 5. THREE INTERACTIVE 3D TREASURE CHESTS AT SOUTHERN END OF RUÍNA MIZUCHI
  const chestBodyGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.72, 0.96));
  const chestLidGeo = trackGeo(new THREE.BoxGeometry(1.62, 0.34, 1.0));
  const chestBandGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.76, 1.02));
  const chestLockGeo = trackGeo(new THREE.OctahedronGeometry(0.17, 0));
  const chestReadyRingGeo = trackGeo(new THREE.RingGeometry(0.95, 1.28, 24));
  chestReadyRingGeo.rotateX(-Math.PI / 2);

  const chests: RuinChestRig[] = MIZUCHI_RUIN_CHEST_SPOTS.map((spot) => {
    const chestY = -0.34;
    const cGroup = new THREE.Group();
    cGroup.position.set(spot.x, chestY, spot.z);
    // Face North (-Z) toward approaching player
    cGroup.rotation.y = Math.PI;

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

    const sealGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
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
    obbColliders.push(makeObb(spot.x, spot.z, 1.16, 0.82));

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
  // 6. RUSTIC WOODEN ENTRANCE SIGNBOARD (RIGHT SIDE OUTSIDE RUIN)
  // -------------------------------------------------------------------------
  const entranceTimerSign = createRuinEntranceTimerSignSystem({
    ruinTitle: isKagutsuchi
      ? 'Ruína Kagutsuchi (迦具土の遺跡)'
      : isWadatsumi
      ? 'Ruína Wadatsumi (綿津見の遺跡)'
      : 'Ruína Mizuchi (水蛟の遺跡)',
    subtitle: isKagutsuchi
      ? 'Fornalha Subterrânea do Deus do Fogo · 800m Sul'
      : isWadatsumi
      ? 'Abismo Subterrâneo do Deus dos Mares · 500m Sudoeste'
      : 'Gruta Subterrânea do Dragão das Águas · 800m Sudeste',
    accentHex: isKagutsuchi ? '#F97316' : isWadatsumi ? '#2DD4BF' : '#38BDF8',
  });
  // Right side outside when facing the North-facing entrance from North (-Z looking +Z) is West (-X)
  entranceTimerSign.group.position.set(CX - 8.2, 0, ENTRANCE_Z - 5.8);
  entranceTimerSign.group.rotation.y = Math.PI - 0.18;
  group.add(entranceTimerSign.group);
  obbColliders.push(makeObb(CX - 8.2, ENTRANCE_Z - 5.8, 1.65, 0.35, Math.PI - 0.18));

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
      const pulse = 0.86 + Math.sin(elapsed * 6.5 + ph) * 0.16;
      f.scale.set(pulse, 0.95 + Math.cos(elapsed * 8.0 + ph) * 0.18, pulse);
      f.rotation.y += dt * 1.6;
    }

    const targetHallInt = playerInside ? 4.8 : 1.8;
    const targetShrineInt = playerInside ? (bossDefeated ? 5.6 : 3.8) : 1.3;
    hallLight.intensity = THREE.MathUtils.damp(hallLight.intensity, targetHallInt, 4.5, dt);
    shrineLight.intensity = THREE.MathUtils.damp(shrineLight.intensity, targetShrineInt, 4.5, dt);
    shrineLight.color.setHex(
      bossDefeated ? 0xfacc15 : isKagutsuchi ? 0xf97316 : isWadatsumi ? 0x2dd4bf : 0x38bdf8
    );

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      const isOpened = openedChestIds.includes(c.id);
      const targetOpen = isOpened ? 1 : 0;
      c.openFactor = THREE.MathUtils.damp(c.openFactor, targetOpen, 7.5, dt);
      c.lidPivot.rotation.x = -c.openFactor * 1.45;

      c.sealMesh.visible = !isOpened;
      if (!isOpened) {
        c.sealGlowMat.color.setHex(
          bossDefeated ? 0xfacc15 : isKagutsuchi ? 0xf97316 : isWadatsumi ? 0x2dd4bf : 0x38bdf8
        );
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
        ringMat.color.setHex(isKagutsuchi ? 0xf97316 : isWadatsumi ? 0x2dd4bf : 0x38bdf8);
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

const WADATSUMI_DX = WADATSUMI_RUIN_CENTER.x - MIZUCHI_RUIN_CENTER.x; // -920
const WADATSUMI_DZ = WADATSUMI_RUIN_CENTER.z - MIZUCHI_RUIN_CENTER.z; // -212

export function isInsideWadatsumiRuinCavern(x: number, z: number): boolean {
  return isInsideMizuchiRuinCavern(x - WADATSUMI_DX, z - WADATSUMI_DZ);
}

export function isInsideWadatsumiRuinFootprint(x: number, z: number): boolean {
  return isInsideMizuchiRuinFootprint(x - WADATSUMI_DX, z - WADATSUMI_DZ);
}

export function getWadatsumiRuinElevation(x: number, z: number): number {
  return getMizuchiRuinElevation(x - WADATSUMI_DX, z - WADATSUMI_DZ);
}

export function buildWadatsumiRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material
): RaikoRuinCavernBuildResult {
  const built = buildMizuchiRuinCavern(maxAniso, sharedGroundMaterial, 'wadatsumi');
  built.group.position.set(WADATSUMI_DX, 0, WADATSUMI_DZ);
  for (let i = 0; i < built.obbColliders.length; i++) {
    built.obbColliders[i].cx += WADATSUMI_DX;
    built.obbColliders[i].cz += WADATSUMI_DZ;
  }
  for (let i = 0; i < built.circleColliders.length; i++) {
    built.circleColliders[i].x += WADATSUMI_DX;
    built.circleColliders[i].z += WADATSUMI_DZ;
  }
  for (let i = 0; i < built.chests.length; i++) {
    const spot = WADATSUMI_RUIN_CHEST_SPOTS[i];
    if (spot) {
      built.chests[i].x = spot.x;
      built.chests[i].z = spot.z;
      built.chests[i].label = spot.label;
    } else {
      built.chests[i].x += WADATSUMI_DX;
      built.chests[i].z += WADATSUMI_DZ;
    }
  }
  return built;
}

const KAGUTSUCHI_DX = KAGUTSUCHI_RUIN_CENTER.x - MIZUCHI_RUIN_CENTER.x; // -2066
const KAGUTSUCHI_DZ = KAGUTSUCHI_RUIN_CENTER.z - MIZUCHI_RUIN_CENTER.z; // -1266

export function isInsideKagutsuchiRuinCavern(x: number, z: number): boolean {
  return isInsideMizuchiRuinCavern(x - KAGUTSUCHI_DX, z - KAGUTSUCHI_DZ);
}

export function isInsideKagutsuchiRuinFootprint(x: number, z: number): boolean {
  return isInsideMizuchiRuinFootprint(x - KAGUTSUCHI_DX, z - KAGUTSUCHI_DZ);
}

export function getKagutsuchiRuinElevation(x: number, z: number): number {
  return getMizuchiRuinElevation(x - KAGUTSUCHI_DX, z - KAGUTSUCHI_DZ);
}

export function buildKagutsuchiRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material
): RaikoRuinCavernBuildResult {
  const built = buildMizuchiRuinCavern(maxAniso, sharedGroundMaterial, 'kagutsuchi');
  built.group.position.set(KAGUTSUCHI_DX, 0, KAGUTSUCHI_DZ);
  for (let i = 0; i < built.obbColliders.length; i++) {
    built.obbColliders[i].cx += KAGUTSUCHI_DX;
    built.obbColliders[i].cz += KAGUTSUCHI_DZ;
  }
  for (let i = 0; i < built.circleColliders.length; i++) {
    built.circleColliders[i].x += KAGUTSUCHI_DX;
    built.circleColliders[i].z += KAGUTSUCHI_DZ;
  }
  for (let i = 0; i < built.chests.length; i++) {
    const spot = KAGUTSUCHI_RUIN_CHEST_SPOTS[i];
    if (spot) {
      built.chests[i].x = spot.x;
      built.chests[i].z = spot.z;
      built.chests[i].label = spot.label;
    } else {
      built.chests[i].x += KAGUTSUCHI_DX;
      built.chests[i].z += KAGUTSUCHI_DZ;
    }
  }
  return built;
}

