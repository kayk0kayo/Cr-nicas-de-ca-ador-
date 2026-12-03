import * as THREE from 'three';
import { createGroundTexture, createNaturalRockTexture } from './textures';
import { batchStaticGroupByMaterial } from './meshBatcher';
import {
  createRuinCarvedReliefTexture,
  createRuinChestWoodFiligreeTexture,
  createRuinEntranceTimerSignSystem,
  createRuinFlagstoneMosaicTexture,
  NARUKAMI_RUIN_CENTER,
  NARUKAMI_RUIN_CHEST_SPOTS,
  RAIKO_RUIN_CENTER,
  RAIKO_RUIN_CHAMBER_CENTER,
  RAIKO_RUIN_CHEST_SPOTS,
  RAIKO_RUIN_ENTRANCE,
  RuinLiveGateTelemetry,
} from './raikoRuinSystem';

export interface RuinCircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface RuinObbCollider {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  cosY: number;
  sinY: number;
  minY?: number;
  maxY?: number;
}

export interface RuinChestRig {
  id: 'chest_1' | 'chest_2' | 'chest_3';
  label: string;
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  lidPivot: THREE.Group;
  sealMesh: THREE.Mesh;
  sealGlowMat: THREE.MeshBasicMaterial;
  readyRingMesh: THREE.Mesh;
  openFactor: number;
}

export interface RaikoRuinCavernBuildResult {
  group: THREE.Group;
  obbColliders: RuinObbCollider[];
  circleColliders: RuinCircleCollider[];
  chests: RuinChestRig[];
  cavernLights: THREE.PointLight[];
  animate: (
    elapsed: number,
    dt: number,
    bossDefeated: boolean,
    openedChestIds: string[],
    playerInside: boolean,
    playerDistToRuin: number,
    gateTelemetry?: RuinLiveGateTelemetry
  ) => void;
  dispose: () => void;
}

const CX = RAIKO_RUIN_CENTER.x; // -566
const ENTRANCE_Z = RAIKO_RUIN_ENTRANCE.z; // -1506
const CHAMBER_Z = RAIKO_RUIN_CHAMBER_CENTER.z; // -1586
const CHAMBER_HALF_W = 24.5;
const CHAMBER_MIN_Z = -1622;
const CHAMBER_MAX_Z = -1546;
const TUNNEL_HALF_W = 6.8;

/**
 * True if (x, z) lies inside the walkable subterranean cavern or entrance tunnel
 * (used for sun-burn immunity, cavern atmosphere, camera height cap, and boss arena confinement).
 */
export function isInsideRaikoRuinCavern(x: number, z: number): boolean {
  const dx = Math.abs(x - CX);
  // Entrance tunnel (-1546 .. -1504.5)
  if (z <= ENTRANCE_Z + 1.5 && z >= CHAMBER_MAX_Z - 0.5) {
    return dx <= TUNNEL_HALF_W + 0.5;
  }
  // Main subterranean hall (-1622.5 .. -1546)
  if (z <= CHAMBER_MAX_Z + 0.2 && z >= CHAMBER_MIN_Z - 0.5) {
    return dx <= CHAMBER_HALF_W + 0.5;
  }
  return false;
}

/**
 * True inside the full earthen mound footprint of Ruína Raiko so streamed forest trees
 * and external Onis never spawn inside cavern walls or on top of the earthen hill.
 */
export function isInsideRaikoRuinFootprint(x: number, z: number): boolean {
  const dx = Math.abs(x - CX);
  if (dx < 14.0 && z <= -1490 && z >= -1548) return true;
  if (dx < 64 && z <= ENTRANCE_Z + 6 && z >= CHAMBER_MIN_Z - 38) return true;
  return false;
}

const RAIKO_EARTH_MIN_X = CX - 64;
const RAIKO_EARTH_MAX_X = CX + 64;
const RAIKO_EARTH_MIN_Z = CHAMBER_MIN_Z - 38; // -1660
const RAIKO_EARTH_MAX_Z = ENTRANCE_Z + 6; // -1500

function computeRaikoEarthCoverRawY(wx: number, wz: number): number {
  const dx = Math.abs(wx - CX);

  // 1. Main subterranean chamber earthen hill (completely buries walls, back, shoulders & ceiling)
  const exMain = Math.max(0, dx - 28.8);
  const ezMain = wz < -1629 ? -1629 - wz : wz > -1542 ? wz - -1542 : 0;
  const dMain = Math.hypot(exMain, ezMain);
  const tMain = Math.max(0, 1 - dMain / 35.5);
  const sMain = tMain * tMain * (3 - 2 * tMain);
  const normR = Math.min(1, Math.hypot(dx / 30, (wz - CHAMBER_Z) / 44));
  const domeLift = (1 - normR * normR) * 4.4;
  const ridgeNoise =
    Math.sin(wx * 0.085 + wz * 0.068) * 1.05 +
    Math.cos(wx * 0.175 - wz * 0.135) * 0.52 +
    Math.sin(wx * 0.042 - wz * 0.055) * 0.75;
  const mainHillY = (17.2 + domeLift) * sMain + ridgeNoise * sMain;

  // 2. Tunnel earthen ridge connecting the main hill forward over the tunnel roof & side walls
  const exTun = Math.max(0, dx - 11.4);
  const ezTun = wz < -1549 ? -1549 - wz : wz > -1507.6 ? (wz - -1507.6) * 2.3 : 0;
  const dTun = Math.hypot(exTun, ezTun);
  const tTun = Math.max(0, 1 - dTun / 17.5);
  const sTun = tTun * tTun * (3 - 2 * tTun);
  const tunnelLenT = THREE.MathUtils.clamp((wz - -1548) / (-1507.6 - -1548), 0, 1);
  const tunnelRoofHeight = THREE.MathUtils.lerp(15.2, 11.4, tunnelLenT);
  const tunnelCrown = Math.max(0, 1 - (dx / 12.5) * (dx / 12.5)) * 1.15;
  const tunnelHillY = (tunnelRoofHeight + tunnelCrown) * sTun + ridgeNoise * 0.65 * sTun;

  // 3. South entrance flanking earthen banks (wraps left/right of the cave mouth smoothly down to ground)
  let flankBankY = 0;
  if (wz >= -1512 && dx >= 7.0) {
    const fx = Math.max(0, dx - 11.6);
    const fz = Math.max(0, wz - -1507.6) * 1.45;
    const dFlank = Math.hypot(fx / 1.25, fz);
    const tFlank = Math.max(0, 1 - dFlank / 10.5);
    const sFlank = tFlank * tFlank * (3 - 2 * tFlank);
    flankBankY = 10.0 * sFlank + ridgeNoise * 0.4 * sFlank;
  }

  let y = Math.max(0, mainHillY, tunnelHillY, flankBankY);

  // Lip the soil brow right above the open entrance arch gently onto the front arch stones
  if (wz >= -1510.2 && wz <= -1506.4 && dx <= 8.8) {
    const browT = THREE.MathUtils.clamp((wz - -1510.2) / 3.8, 0, 1);
    const centerW = Math.max(0, 1 - (dx / 8.8) * (dx / 8.8));
    y = Math.max(0, y - browT * browT * centerW * 1.45);
  }

  // Smooth fade to ground before RAIKO_EARTH_MAX_Z
  if (wz > -1505.5) {
    const frontFade = THREE.MathUtils.clamp((RAIKO_EARTH_MAX_Z - wz) / 5.5, 0, 1);
    y *= frontFade * frontFade * (3 - 2 * frontFade);
  }

  const edgeFade = Math.min(
    THREE.MathUtils.clamp((wx - RAIKO_EARTH_MIN_X) / 5.5, 0, 1),
    THREE.MathUtils.clamp((RAIKO_EARTH_MAX_X - wx) / 5.5, 0, 1),
    THREE.MathUtils.clamp((wz - RAIKO_EARTH_MIN_Z) / 5.5, 0, 1),
    THREE.MathUtils.clamp((RAIKO_EARTH_MAX_Z - wz) / 4.5, 0, 1)
  );
  if (edgeFade < 1) {
    y *= edgeFade * edgeFade * (3 - 2 * edgeFade);
  }

  return Math.max(0, y);
}

/**
 * Analytic heightfield elevation for Ruína Raiko & its surrounding earthen hillside.
 * Smoothly carves the sunken cave floor (-1.15m) and ramps up onto the northern chest shrine (-0.55m).
 * Outside the hollow cavern, matches the visible exterior earthen mound 1:1.
 */
export function getRaikoRuinElevation(x: number, z: number): number {
  const dx = Math.abs(x - CX);

  // 1. Walkable South Approach & Tunnel Corridor (-1546 .. -1490)
  // Widened to TUNNEL_HALF_W + 2.2 (9.0m, well inside the 11.2m solid outer wall) so 2.0m terrainMesh grid triangles never poke inside the tunnel walls
  if (z >= CHAMBER_MAX_Z - 0.5 && z <= -1490 && dx <= TUNNEL_HALF_W + 2.2) {
    if (z >= -1502) {
      return 0;
    }
    const t = Math.min(1, Math.max(0, (-1502 - z) / 44));
    return -1.15 * t;
  }

  // 2. Main Cavern Floor (-1623 .. -1546)
  // Widened to CHAMBER_HALF_W + 2.2 (26.7m, well inside the 30.1m solid outer wall) so 2.0m terrainMesh grid triangles remain flat inside all cavern walls
  if (z >= CHAMBER_MIN_Z - 2.4 && z < CHAMBER_MAX_Z + 2.2 && dx <= CHAMBER_HALF_W + 2.2) {
    // Northern chest shrine dais (-0.55m) with smooth front stair ramp (-1606.6 .. -1609.6)
    if (dx <= 11.4 && z <= -1609.6 && z >= -1620.5) {
      return -0.55;
    }
    if (dx <= 6.6 && z <= -1606.6 && z > -1609.6) {
      const rampT = THREE.MathUtils.clamp((-1606.6 - z) / 3.0, 0, 1);
      const smoothT = rampT * rampT * (3 - 2 * rampT);
      return THREE.MathUtils.lerp(-1.15, -0.55, smoothT);
    }
    return -1.15;
  }

  // 3. Outer Earthen Mound covering the cavern walls & roof
  if (
    x < RAIKO_EARTH_MIN_X ||
    x > RAIKO_EARTH_MAX_X ||
    z < RAIKO_EARTH_MIN_Z ||
    z > RAIKO_EARTH_MAX_Z
  ) {
    return 0;
  }
  return computeRaikoEarthCoverRawY(x, z);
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

export function buildRaikoRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material,
  variant: 'raiko' | 'narukami' = 'raiko'
): RaikoRuinCavernBuildResult {
  const isNarukami = variant === 'narukami';
  const group = new THREE.Group();
  const rockTex = createNaturalRockTexture(maxAniso);
  const carvedReliefTex = createRuinCarvedReliefTexture(
    isNarukami
      ? {
          baseDarkHex: '#182130',
          baseMidHex: '#334258',
          baseLightHex: '#4b5f7a',
          veinPrimaryHex: '#FACC15',
          veinSecondaryHex: '#38BDF8',
          mossHex: '#2A4858',
          glyphKanji: '鳴',
        }
      : {
          baseDarkHex: '#201B2B',
          baseMidHex: '#3C354C',
          baseLightHex: '#564C6B',
          veinPrimaryHex: '#A855F7',
          veinSecondaryHex: '#FACC15',
          mossHex: '#354A33',
          glyphKanji: '雷',
        },
    maxAniso
  );
  const flagstoneMosaicTex = createRuinFlagstoneMosaicTexture(
    isNarukami
      ? {
          baseDarkHex: '#141C29',
          baseMidHex: '#263347',
          baseLightHex: '#35465F',
          veinPrimaryHex: '#FDE047',
          veinSecondaryHex: '#38BDF8',
          mossHex: '#1E3A4C',
          glyphKanji: '雷',
        }
      : {
          baseDarkHex: '#1A1624',
          baseMidHex: '#2E293C',
          baseLightHex: '#413A54',
          veinPrimaryHex: '#C084FC',
          veinSecondaryHex: '#FACC15',
          mossHex: '#2F422E',
          glyphKanji: '滅',
        },
    maxAniso
  );
  const chestWoodTex = createRuinChestWoodFiligreeTexture(maxAniso);

  const basaltMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isNarukami ? 0x262f3f : 0x383444,
  });
  const darkSlateMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isNarukami ? 0x161d2a : 0x211e2a,
  });
  const cavernRoofMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isNarukami ? 0x101520 : 0x17141e,
    side: THREE.DoubleSide,
  });
  const mossRockMat = new THREE.MeshLambertMaterial({
    map: rockTex,
    color: isNarukami ? 0x2d3f48 : 0x354534,
  });
  const carvedStoneMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: isNarukami ? 0xb8cae0 : 0xc8bfe0,
  });
  const flagstoneMat = new THREE.MeshLambertMaterial({
    map: flagstoneMosaicTex,
    color: isNarukami ? 0xa5b8d0 : 0xb5add0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sealStoneMat = new THREE.MeshBasicMaterial({
    color: isNarukami ? 0xfacc15 : 0x6d28d9,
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
    color: isNarukami ? 0x786d52 : 0x8a5a4a,
  });
  const wisteriaBannerMat = new THREE.MeshLambertMaterial({
    map: carvedReliefTex,
    color: isNarukami ? 0xd97706 : 0x6d28d9,
    side: THREE.DoubleSide,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: isNarukami ? 0xfde047 : 0x9333ea,
    emissive: isNarukami ? 0xeab308 : 0x7e22ce,
    emissiveIntensity: 0.88,
    roughness: 0.22,
    metalness: 0.15,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.74,
    roughness: 0.26,
  });
  const chestWoodMat = new THREE.MeshStandardMaterial({
    map: chestWoodTex,
    color: isNarukami ? 0xb5a67c : 0xc28a70,
    metalness: 0.16,
    roughness: 0.64,
  });

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [
    basaltMat,
    darkSlateMat,
    cavernRoofMat,
    mossRockMat,
    carvedStoneMat,
    flagstoneMat,
    sealStoneMat,
    ancientWoodMat,
    wisteriaBannerMat,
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
  // 1. EXTERIOR CLIFF MOUTH, LAYERED ROCK ARCHES & TATTERED WARNING GATE
  // -------------------------------------------------------------------------
  // Flanking layered rock cliff masses framing ONLY the cave mouth entrance (flush with TUNNEL_HALF_W = 6.8)
  const mouthCragGeo = trackGeo(new THREE.CylinderGeometry(3.4, 5.8, 11.4, 7));
  const rockSpurGeo = trackGeo(new THREE.DodecahedronGeometry(3.2, 1));
  [-11.2, 11.2].forEach((ox, idx) => {
    const sign = idx === 0 ? -1 : 1;
    const cliff = new THREE.Mesh(mouthCragGeo, idx === 0 ? basaltMat : mossRockMat);
    cliff.position.set(CX + ox, 4.5, ENTRANCE_Z - 1.5);
    cliff.rotation.y = idx * 0.85;
    cliff.scale.set(0.96, 1.0, 1.25);
    staticArchitecture.add(cliff);
    obbColliders.push(makeObb(CX + ox, ENTRANCE_Z - 1.5, 4.4, 4.6));

    const shoulderSpur = new THREE.Mesh(rockSpurGeo, idx === 0 ? mossRockMat : basaltMat);
    shoulderSpur.position.set(CX + ox + sign * 3.6, 3.6, ENTRANCE_Z - 7.0);
    shoulderSpur.scale.set(1.18, 1.45, 1.24);
    shoulderSpur.rotation.set(0.3, idx * 1.1, sign * 0.25);
    staticArchitecture.add(shoulderSpur);
    obbColliders.push(makeObb(CX + ox + sign * 3.6, ENTRANCE_Z - 7.0, 3.9, 4.1));
  });

  // Natural vaulted stone arch slabs crowning ONLY the open South cave mouth (opening clear up to y ~ 7.5m)
  const archBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(4.0, 1));
  [
    [CX - 6.2, 9.2, ENTRANCE_Z - 2.3, 1.12, 0.78, 1.28, 0.2],
    [CX, 10.1, ENTRANCE_Z - 3.0, 1.52, 0.68, 1.32, -0.15],
    [CX + 6.2, 9.2, ENTRANCE_Z - 2.3, 1.12, 0.78, 1.28, -0.25],
  ].forEach(([bx, by, bz, sx, sy, sz, rot], idx) => {
    const crag = new THREE.Mesh(archBoulderGeo, idx % 2 === 0 ? basaltMat : darkSlateMat);
    crag.position.set(bx, by, bz);
    crag.scale.set(sx, sy, sz);
    crag.rotation.set(idx * 0.3, rot, idx * 0.18);
    staticArchitecture.add(crag);
  });

  // Hanging moss-rock fangs over the cave mouth lintel (natural cave teeth)
  const mouthFangGeo = trackGeo(new THREE.ConeGeometry(0.65, 2.1, 6));
  [-5.1, -2.6, 0.4, 3.1, 5.2].forEach((fx, fi) => {
    const fang = new THREE.Mesh(mouthFangGeo, darkSlateMat);
    fang.position.set(CX + fx, 7.65 - (fi % 2) * 0.25, ENTRANCE_Z - 1.6);
    fang.rotation.x = Math.PI;
    fang.rotation.z = (fi - 2) * 0.04;
    staticArchitecture.add(fang);
  });

  // Weathered Ancient Warning Pillars & Crooked Beam outside mouth (NO trails!)
  const gatePostGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 5.2, 8));
  [-5.4, 5.4].forEach((ox) => {
    const post = new THREE.Mesh(gatePostGeo, carvedStoneMat);
    post.position.set(CX + ox, 2.4, ENTRANCE_Z + 4.8);
    staticArchitecture.add(post);
    circleColliders.push({ x: CX + ox, z: ENTRANCE_Z + 4.8, r: 0.65 });
  });
  const warnBeamGeo = trackGeo(new THREE.BoxGeometry(12.6, 0.44, 0.54));
  const warnBeam = new THREE.Mesh(warnBeamGeo, ancientWoodMat);
  warnBeam.position.set(CX, 4.75, ENTRANCE_Z + 4.8);
  warnBeam.rotation.z = 0.032;
  staticArchitecture.add(warnBeam);

  // -------------------------------------------------------------------------
  // 2. ORGANIC TUNNEL PASSAGE (-1506 .. -1546) WITH ROCK RIBS & ARCHES
  // -------------------------------------------------------------------------
  // Continuous solid outer wall seal + staggered rugged cavern crags lining the tunnel
  const tunnelCoreWallGeo = trackGeo(new THREE.BoxGeometry(4.4, 10.2, 40.5));
  [-TUNNEL_HALF_W - 2.3, TUNNEL_HALF_W + 2.3].forEach((ox) => {
    const wall = new THREE.Mesh(tunnelCoreWallGeo, darkSlateMat);
    wall.position.set(CX + ox, 3.6, -1527.75);
    staticArchitecture.add(wall);
    obbColliders.push(makeObb(CX + ox, -1527.75, 2.3, 20.25));
  });

  const tunnelCragGeo = trackGeo(new THREE.DodecahedronGeometry(2.3, 1));
  for (let tz = -1509; tz >= -1545; tz -= 5.2) {
    [-1, 1].forEach((side, si) => {
      const jitter = Math.sin(tz * 0.41 + side) * 0.35;
      const crag = new THREE.Mesh(
        tunnelCragGeo,
        (Math.abs(Math.round(tz)) + si) % 2 === 0 ? basaltMat : darkSlateMat
      );
      crag.position.set(CX + side * (TUNNEL_HALF_W + 1.55 + jitter * 0.28), 2.5, tz);
      crag.scale.set(0.78, 2.25, 1.3);
      crag.rotation.set(0.2, tz * 0.3, side * 0.14);
      staticArchitecture.add(crag);
    });
  }

  // Vaulted multi-rib rock roof over tunnel (height >= 8.6m for comfortable camera)
  const tunnelVaultRibGeo = trackGeo(new THREE.CylinderGeometry(8.9, 9.6, 5.4, 10, 1, true, 0, Math.PI));
  tunnelVaultRibGeo.rotateZ(Math.PI / 2);
  tunnelVaultRibGeo.rotateY(Math.PI / 2);
  for (let tz = -1508; tz >= -1546; tz -= 4.8) {
    const vault = new THREE.Mesh(tunnelVaultRibGeo, cavernRoofMat);
    vault.position.set(CX, 2.2, tz);
    vault.scale.set(1.0, 0.88, 1.0);
    staticArchitecture.add(vault);
  }
  const tunnelCapGeo = trackGeo(new THREE.BoxGeometry(20.6, 2.2, 42.2));
  const tunnelCap = new THREE.Mesh(tunnelCapGeo, cavernRoofMat);
  tunnelCap.position.set(CX, 9.5, -1527.9);
  staticArchitecture.add(tunnelCap);

  // Carved stone structural cave ribs & stepped flagstones through tunnel
  const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 7.6, 6));
  const archLintGeo = trackGeo(new THREE.BoxGeometry(14.8, 1.1, 1.3));
  const flagstoneGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.4));
  [-1512, -1523, -1534, -1545].forEach((az, ai) => {
    [-6.15, 6.15].forEach((ox) => {
      const p = new THREE.Mesh(archPostGeo, carvedStoneMat);
      p.position.set(CX + ox, 2.7, az);
      staticArchitecture.add(p);
      circleColliders.push({ x: CX + ox, z: az, r: 0.65 });
    });
    const top = new THREE.Mesh(archLintGeo, carvedStoneMat);
    top.position.set(CX, 7.15, az);
    top.rotation.z = (ai % 2 === 0 ? 1 : -1) * 0.025;
    staticArchitecture.add(top);
  });

  for (let fz = -1506; fz >= -1546; fz -= 3.4) {
    const flY = getRaikoRuinElevation(CX, fz);
    const slab = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    slab.position.set(CX + Math.sin(fz * 0.5) * 0.65, flY + 0.03, fz);
    slab.rotation.y = Math.cos(fz * 0.3) * 0.08;
    staticArchitecture.add(slab);
  }

  // -------------------------------------------------------------------------
  // 3. GRAND SUBTERRANEAN CAVERN HALL (-1546 .. -1622) — ORGANIC WALLS & VAULT
  // -------------------------------------------------------------------------
  // Base perimeter containment walls (guaranteed gap-free behind the rock buttresses)
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(5.6, 12.0, 82));
  [-CHAMBER_HALF_W - 2.6, CHAMBER_HALF_W + 2.6].forEach((ox) => {
    const w = new THREE.Mesh(sideWallGeo, darkSlateMat);
    w.position.set(CX + ox, 4.3, CHAMBER_Z + 1);
    staticArchitecture.add(w);
    obbColliders.push(makeObb(CX + ox, CHAMBER_Z + 1, 3.0, 41));
  });

  const northBackWallGeo = trackGeo(new THREE.BoxGeometry(56, 12.8, 6.2));
  const northWall = new THREE.Mesh(northBackWallGeo, darkSlateMat);
  northWall.position.set(CX, 4.6, CHAMBER_MIN_Z - 2.8);
  staticArchitecture.add(northWall);
  obbColliders.push(makeObb(CX, CHAMBER_MIN_Z - 2.8, 28, 3.3));

  const shoulderGeo = trackGeo(new THREE.BoxGeometry(19.5, 11.6, 5.4));
  [-16.8, 16.8].forEach((ox) => {
    const sWall = new THREE.Mesh(shoulderGeo, darkSlateMat);
    sWall.position.set(CX + ox, 4.2, CHAMBER_MAX_Z - 1.6);
    staticArchitecture.add(sWall);
    obbColliders.push(makeObb(CX + ox, CHAMBER_MAX_Z - 1.6, 9.75, 2.75));
  });

  // Layered rocky cavern wall buttresses along East, West, North & Corner alcoves
  const wallButtressGeo = trackGeo(new THREE.CylinderGeometry(2.6, 3.8, 11.2, 7));
  for (let wz = CHAMBER_MIN_Z + 5; wz <= CHAMBER_MAX_Z - 5; wz += 8.4) {
    [-1, 1].forEach((side, si) => {
      const inset = 0.8 + Math.abs(Math.sin(wz * 0.27 + si)) * 1.1;
      const wx = CX + side * (CHAMBER_HALF_W - inset + 1.2);
      const buttress = new THREE.Mesh(
        wallButtressGeo,
        (Math.round(wz) + si) % 2 === 0 ? basaltMat : darkSlateMat
      );
      buttress.position.set(wx, 4.2, wz);
      buttress.rotation.y = wz * 0.21 + si * 0.9;
      buttress.scale.set(1.0, 1.0, 1.32);
      staticArchitecture.add(buttress);
      circleColliders.push({ x: wx, z: wz, r: 2.95 });
    });
  }

  // North cliff wall rock formations behind the treasure dais
  [-18, -11, -4, 4, 11, 18].forEach((nx, ni) => {
    const col = new THREE.Mesh(wallButtressGeo, ni % 2 === 0 ? basaltMat : darkSlateMat);
    col.position.set(CX + nx, 4.6, CHAMBER_MIN_Z - 0.5);
    col.rotation.y = ni * 0.7;
    col.scale.set(1.15, 1.06, 0.95);
    staticArchitecture.add(col);
    circleColliders.push({ x: CX + nx, z: CHAMBER_MIN_Z - 0.5, r: 2.5 });
  });

  // Sculpted angled corner cavern rock grottos (replacing flat square corner boxes!)
  const cornerMassGeo = trackGeo(new THREE.DodecahedronGeometry(6.8, 1));
  [
    [CX - 22.8, CHAMBER_MIN_Z + 3.2, 0.78],
    [CX + 22.8, CHAMBER_MIN_Z + 3.2, -0.78],
    [CX - 22.8, CHAMBER_MAX_Z - 3.2, -0.78],
    [CX + 22.8, CHAMBER_MAX_Z - 3.2, 0.78],
  ].forEach(([rx, rz, rot], ci) => {
    const corner = new THREE.Mesh(cornerMassGeo, ci % 2 === 0 ? basaltMat : mossRockMat);
    corner.position.set(rx, 4.0, rz);
    corner.scale.set(1.05, 1.45, 1.05);
    corner.rotation.set(0.15, rot, 0.1);
    staticArchitecture.add(corner);
    circleColliders.push({ x: rx, z: rz, r: 5.9 });
  });

  // Vaulted subterranean cavern dome + jagged rock ceiling canopy (y = 9.4..11.2m — clears 3rd-person camera)
  const mainCeilingGeo = trackGeo(new THREE.BoxGeometry(56, 2.8, 84));
  const mainCeiling = new THREE.Mesh(mainCeilingGeo, cavernRoofMat);
  mainCeiling.position.set(CX, 10.6, CHAMBER_Z + 1);
  staticArchitecture.add(mainCeiling);

  const ceilingVaultArchGeo = trackGeo(new THREE.CylinderGeometry(24.8, 26.2, 9.5, 12, 1, true, 0, Math.PI));
  ceilingVaultArchGeo.rotateZ(Math.PI / 2);
  ceilingVaultArchGeo.rotateY(Math.PI / 2);
  for (let cz = -1550; cz >= -1616; cz -= 11) {
    const rib = new THREE.Mesh(ceilingVaultArchGeo, cavernRoofMat);
    rib.position.set(CX, 2.4, cz);
    rib.scale.set(1.0, 0.34, 1.0);
    staticArchitecture.add(rib);
  }

  // Hanging ceiling stalactite clusters (strictly above y = 6.9m so combat & camera sightlines remain clear)
  const stalactiteGeo = trackGeo(new THREE.ConeGeometry(0.85, 2.8, 6));
  for (let i = 0; i < 24; i++) {
    const sx = CX + Math.sin(i * 2.13) * 19.2;
    const sz = CHAMBER_Z + Math.cos(i * 1.71) * 32.0;
    const st = new THREE.Mesh(stalactiteGeo, i % 3 === 0 ? basaltMat : darkSlateMat);
    st.position.set(sx, 8.2 + (i % 3) * 0.28, sz);
    st.rotation.x = Math.PI;
    st.scale.setScalar(0.78 + (i % 4) * 0.22);
    staticArchitecture.add(st);
  }

  // Carved Oni Cavern Pillars (4 symmetrical pairs with stepped stone plinths & capitals)
  const pillarPlinthGeo = trackGeo(new THREE.CylinderGeometry(1.42, 1.62, 0.65, 8));
  const pillarBodyGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 9.8, 8));
  const pillarCapGeo = trackGeo(new THREE.CylinderGeometry(1.55, 1.08, 1.15, 8));
  [-1558, -1574, -1590, -1604].forEach((pz) => {
    [-11.8, 11.8].forEach((ox) => {
      const px = CX + ox;
      const plinth = new THREE.Mesh(pillarPlinthGeo, darkSlateMat);
      plinth.position.set(px, -0.86, pz);
      staticArchitecture.add(plinth);
      const col = new THREE.Mesh(pillarBodyGeo, carvedStoneMat);
      col.position.set(px, 3.9, pz);
      staticArchitecture.add(col);
      const cap = new THREE.Mesh(pillarCapGeo, basaltMat);
      cap.position.set(px, 8.85, pz);
      staticArchitecture.add(cap);
      circleColliders.push({ x: px, z: pz, r: 1.48 });
    });
  });

  // Glowing Amethyst Cave Crystal Clusters sprouting near wall buttresses & plinths
  const crystalSpireGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.65, 5));
  const crystalBaseGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  const crystalSpots: Array<[number, number, number]> = [
    [CX - 20.6, -1556, 0.9],
    [CX + 20.6, -1556, -0.9],
    [CX - 21.2, -1576, 1.1],
    [CX + 21.2, -1576, -1.1],
    [CX - 20.8, -1598, 0.85],
    [CX + 20.8, -1598, -0.85],
    [CX - 13.8, -1614, 0.65],
    [CX + 13.8, -1614, -0.65],
  ];
  crystalSpots.forEach(([cx, cz, tilt], ci) => {
    const fy = getRaikoRuinElevation(cx, cz);
    const baseRock = new THREE.Mesh(crystalBaseGeo, darkSlateMat);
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

  // Central Demon Seal Mosaic & Weathered Arena Flagstone Ring (polygonOffset prevents z-fighting!)
  const arenaFloorY = -1.145;
  const innerSealGeo = trackGeo(new THREE.RingGeometry(4.6, 5.15, 36));
  innerSealGeo.rotateX(-Math.PI / 2);
  const innerSeal = new THREE.Mesh(innerSealGeo, sealStoneMat);
  innerSeal.position.set(CX, arenaFloorY + 0.025, CHAMBER_Z);
  staticArchitecture.add(innerSeal);

  const outerSealGeo = trackGeo(new THREE.RingGeometry(9.2, 9.7, 48));
  outerSealGeo.rotateX(-Math.PI / 2);
  const outerSeal = new THREE.Mesh(outerSealGeo, sealStoneMat);
  outerSeal.position.set(CX, arenaFloorY + 0.025, CHAMBER_Z);
  staticArchitecture.add(outerSeal);

  const radialSlabGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.09, 3.2));
  for (let ri = 0; ri < 8; ri++) {
    const a = (ri / 8) * Math.PI * 2;
    const rDist = 7.1;
    const slab = new THREE.Mesh(radialSlabGeo, flagstoneMat);
    slab.position.set(CX + Math.sin(a) * rDist, arenaFloorY, CHAMBER_Z + Math.cos(a) * rDist);
    slab.rotation.y = a;
    staticArchitecture.add(slab);
  }

  // Northern Treasure Shrine Dais (-1609.6 .. -1620) + Stepped Stone Staircase + Chest Pedestals
  const daisBaseGeo = trackGeo(new THREE.BoxGeometry(22.4, 0.72, 10.6));
  const daisBase = new THREE.Mesh(daisBaseGeo, carvedStoneMat);
  daisBase.position.set(CX, -0.89, -1614.9);
  staticArchitecture.add(daisBase);

  const stairSteps: Array<[number, number, number, number]> = [
    [12.2, 0.24, 1.35, -1607.4],
    [11.4, 0.42, 1.35, -1608.4],
    [10.8, 0.58, 1.35, -1609.4],
  ];
  stairSteps.forEach(([sw, sh, sd, sz]) => {
    const stMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sw, sh, sd)),
      basaltMat
    );
    stMesh.position.set(CX, -1.15 + sh * 0.5, sz);
    staticArchitecture.add(stMesh);
  });

  // Flank boundary stone curbs left/right of the central dais stairs so terrace edge looks intentional & blocks step-drop
  const daisCurbGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.75, 0.8));
  [-8.6, 8.6].forEach((ox) => {
    const curb = new THREE.Mesh(daisCurbGeo, basaltMat);
    curb.position.set(CX + ox, -0.78, -1609.7);
    staticArchitecture.add(curb);
    obbColliders.push(makeObb(CX + ox, -1609.7, 2.6, 0.45));
  });

  // Ceremonial torn Wisteria banners behind the treasure shrine
  const bannerGeo = trackGeo(new THREE.PlaneGeometry(2.3, 5.2));
  [-7.2, 0, 7.2].forEach((ox) => {
    const b = new THREE.Mesh(bannerGeo, wisteriaBannerMat);
    b.position.set(CX + ox, 3.25, CHAMBER_MIN_Z + 0.75);
    staticArchitecture.add(b);
  });

  // Carved stone plinths directly beneath each chest spot
  const chestPlinthGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.24, 1.65));
  RAIKO_RUIN_CHEST_SPOTS.forEach((spot) => {
    const plinth = new THREE.Mesh(chestPlinthGeo, basaltMat);
    plinth.position.set(spot.x, -0.45, spot.z);
    staticArchitecture.add(plinth);
  });

  // Batch all static cave geometry by material for blazing FPS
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

  const earthNX = 74;
  const earthNZ = 96;
  const earthMinX = RAIKO_EARTH_MIN_X;
  const earthMaxX = RAIKO_EARTH_MAX_X;
  const earthMinZ = RAIKO_EARTH_MIN_Z;
  const earthMaxZ = RAIKO_EARTH_MAX_Z;
  const cols = earthNX + 1;
  const rows = earthNZ + 1;
  const vCount = cols * rows;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const colors = new Float32Array(vCount * 3);
  const worldOffsetX = isNarukami ? NARUKAMI_RUIN_CENTER.x - RAIKO_RUIN_CENTER.x : 0;
  const worldOffsetZ = isNarukami ? NARUKAMI_RUIN_CENTER.z - RAIKO_RUIN_CENTER.z : 0;

  for (let iz = 0; iz <= earthNZ; iz++) {
    const vz = iz / earthNZ;
    const wz = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, vz);
    for (let ix = 0; ix <= earthNX; ix++) {
      const ux = ix / earthNX;
      const wx = THREE.MathUtils.lerp(earthMinX, earthMaxX, ux);
      const idx = iz * cols + ix;
      const rawY = computeRaikoEarthCoverRawY(wx, wz);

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

      const worldWX = wx + worldOffsetX;
      const worldWZ = wz + worldOffsetZ;

      // Exact world ground UV tiling (identical to OpenWorld3D terrainMesh)
      uvs[idx * 2] = worldWX / 11.5;
      uvs[idx * 2 + 1] = -worldWZ / 11.5;

      // Exact world ground biome vertex shading (identical to OpenWorld3D terrainMesh)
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

  // Emit triangles everywhere EXCEPT the open South cave entrance portal
  const indices: number[] = [];
  for (let iz = 0; iz < earthNZ; iz++) {
    const z0 = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, iz / earthNZ);
    const z1 = THREE.MathUtils.lerp(earthMinZ, earthMaxZ, (iz + 1) / earthNZ);
    const cz = (z0 + z1) * 0.5;
    for (let ix = 0; ix < earthNX; ix++) {
      const x0 = THREE.MathUtils.lerp(earthMinX, earthMaxX, ix / earthNX);
      const x1 = THREE.MathUtils.lerp(earthMinX, earthMaxX, (ix + 1) / earthNX);
      const cx = (x0 + x1) * 0.5;

      // Keep ONLY the South entrance corridor mouth open & unobstructed
      if (cz > ENTRANCE_Z - 1.6 && Math.abs(cx - CX) < TUNNEL_HALF_W + 0.55) {
        continue;
      }

      const a = iz * cols + ix;
      const b = a + 1;
      const c = (iz + 1) * cols + ix;
      const d = c + 1;
      // Counter-clockwise winding facing upward (+Y)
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
  // 4. GLOWING DEMONIC BRAZIERS + CAVERN POINT LIGHTS
  // -------------------------------------------------------------------------
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.34, 0.56, 8));
  const brazierPedestalGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.4, 0.92, 8));
  const flameOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 1));
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const violetFlameMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  disposableMats.push(flameMat, violetFlameMat);

  const flameMeshes: THREE.Mesh[] = [];
  const brazierCoords: [number, number, boolean][] = [
    [CX - 4.6, ENTRANCE_Z + 2.4, false],
    [CX + 4.6, ENTRANCE_Z + 2.4, false],
    [CX - 4.8, -1527, true],
    [CX + 4.8, -1527, true],
    [CX - 8.8, -1558, true],
    [CX + 8.8, -1558, true],
    [CX - 8.8, -1586, true],
    [CX + 8.8, -1586, true],
    [CX - 9.2, -1608.5, false],
    [CX + 9.2, -1608.5, false],
  ];

  brazierCoords.forEach(([bx, bz, isViolet], idx) => {
    const floorY = getRaikoRuinElevation(bx, bz);
    const ped = new THREE.Mesh(brazierPedestalGeo, carvedStoneMat);
    ped.position.set(bx, floorY + 0.46, bz);
    group.add(ped);
    const bowl = new THREE.Mesh(brazierBowlGeo, darkSlateMat);
    bowl.position.set(bx, floorY + 1.02, bz);
    group.add(bowl);

    const flame = new THREE.Mesh(flameOrbGeo, isViolet ? violetFlameMat : flameMat);
    flame.position.set(bx, floorY + 1.44, bz);
    flame.userData.phase = idx * 1.17;
    group.add(flame);
    flameMeshes.push(flame);
    circleColliders.push({ x: bx, z: bz, r: 0.62 });
  });

  // Two efficient PointLights lighting the cavern hall & treasure dais
  const hallLight = new THREE.PointLight(0x9333ea, 0, 56, 1.3);
  hallLight.position.set(CX, 5.4, CHAMBER_Z + 6);
  const shrineLight = new THREE.PointLight(0xf59e0b, 0, 44, 1.3);
  shrineLight.position.set(CX, 4.9, -1610);
  group.add(hallLight, shrineLight);
  const cavernLights = [hallLight, shrineLight];

  // -------------------------------------------------------------------------
  // 5. THREE INTERACTIVE 3D TREASURE CHESTS AT END OF RUÍNA RAIKO
  // -------------------------------------------------------------------------
  const chestBodyGeo = trackGeo(new THREE.BoxGeometry(1.56, 0.72, 0.96));
  const chestLidGeo = trackGeo(new THREE.BoxGeometry(1.62, 0.34, 1.0));
  const chestBandGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.76, 1.02));
  const chestLockGeo = trackGeo(new THREE.OctahedronGeometry(0.17, 0));
  const chestReadyRingGeo = trackGeo(new THREE.RingGeometry(0.95, 1.28, 24));
  chestReadyRingGeo.rotateX(-Math.PI / 2);

  const chests: RuinChestRig[] = RAIKO_RUIN_CHEST_SPOTS.map((spot) => {
    const chestY = -0.34;
    const cGroup = new THREE.Group();
    cGroup.position.set(spot.x, chestY, spot.z);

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
    obbColliders.push(makeObb(spot.x, spot.z, 1.18, 0.85));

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
    ruinTitle: isNarukami ? 'Ruína Narukami' : 'Ruína Raikō',
    accentHex: isNarukami ? '#FACC15' : '#A855F7',
  });
  entranceTimerSign.group.position.set(CX + 8.2, 0, ENTRANCE_Z + 5.8);
  entranceTimerSign.group.rotation.y = -0.18;
  group.add(entranceTimerSign.group);
  obbColliders.push(makeObb(CX + 8.2, ENTRANCE_Z + 5.8, 1.65, 0.35, -0.18));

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

    // Flicker demonic braziers
    for (let i = 0; i < flameMeshes.length; i++) {
      const f = flameMeshes[i];
      const ph = Number(f.userData.phase) || 0;
      const pulse = 0.86 + Math.sin(elapsed * 8.5 + ph) * 0.18;
      f.scale.set(pulse, 0.95 + Math.cos(elapsed * 10.2 + ph) * 0.22, pulse);
      f.rotation.y += dt * 1.9;
    }

    // Subterranean illumination ramps cleanly as player walks inside
    const targetHallInt = playerInside ? 4.6 : 1.7;
    const targetShrineInt = playerInside ? (bossDefeated ? 5.5 : 3.6) : 1.25;
    hallLight.intensity = THREE.MathUtils.damp(hallLight.intensity, targetHallInt, 4.5, dt);
    shrineLight.intensity = THREE.MathUtils.damp(shrineLight.intensity, targetShrineInt, 4.5, dt);
    shrineLight.color.setHex(bossDefeated ? 0xfacc15 : 0xe11d48);

    // Chest state visuals: locked (crimson lock), unlocked (golden glow), opened (lid open)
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

const NARUKAMI_DX = NARUKAMI_RUIN_CENTER.x - RAIKO_RUIN_CENTER.x; // -566
const NARUKAMI_DZ = NARUKAMI_RUIN_CENTER.z - RAIKO_RUIN_CENTER.z; // +434

export function isInsideNarukamiRuinCavern(x: number, z: number): boolean {
  return isInsideRaikoRuinCavern(x - NARUKAMI_DX, z - NARUKAMI_DZ);
}

export function isInsideNarukamiRuinFootprint(x: number, z: number): boolean {
  return isInsideRaikoRuinFootprint(x - NARUKAMI_DX, z - NARUKAMI_DZ);
}

export function getNarukamiRuinElevation(x: number, z: number): number {
  return getRaikoRuinElevation(x - NARUKAMI_DX, z - NARUKAMI_DZ);
}

export function buildNarukamiRuinCavern(
  maxAniso = 2,
  sharedGroundMaterial?: THREE.Material
): RaikoRuinCavernBuildResult {
  const built = buildRaikoRuinCavern(maxAniso, sharedGroundMaterial, 'narukami');
  built.group.position.set(NARUKAMI_DX, 0, NARUKAMI_DZ);
  for (let i = 0; i < built.obbColliders.length; i++) {
    built.obbColliders[i].cx += NARUKAMI_DX;
    built.obbColliders[i].cz += NARUKAMI_DZ;
  }
  for (let i = 0; i < built.circleColliders.length; i++) {
    built.circleColliders[i].x += NARUKAMI_DX;
    built.circleColliders[i].z += NARUKAMI_DZ;
  }
  for (let i = 0; i < built.chests.length; i++) {
    const spot = NARUKAMI_RUIN_CHEST_SPOTS[i];
    if (spot) {
      built.chests[i].x = spot.x;
      built.chests[i].z = spot.z;
      built.chests[i].label = spot.label;
    } else {
      built.chests[i].x += NARUKAMI_DX;
      built.chests[i].z += NARUKAMI_DZ;
    }
  }
  return built;
}

